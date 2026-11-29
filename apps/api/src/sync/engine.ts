/**
 * Moteur de synchronisation : fournisseur → normalisation → diff → stockage (+ outbox) → diffusion.
 * Un tick est idempotent et tolérant aux pannes partielles : un échec sur une étape n'empêche pas
 * les autres, et l'état « fournisseur indisponible » est exposé aux clients.
 */
import {
  diffMatch,
  isLive,
  isTerminal,
  type Match,
  type MatchChange,
  type ServerMessage,
} from '@pf/domain';
import type { FootballDataProvider, MatchDetailPayload } from '../providers/types';
import type { Bus } from '../realtime/bus';
import type { MatchRepository, MatchUpdate, StoredMatch } from '../store/types';
import { planSync, type PlannerState, type SyncIntervals, DEFAULT_INTERVALS } from './planner';
import type { StatusStore, SyncStatus } from './status';

export interface Logger {
  info(obj: object, msg?: string): void;
  warn(obj: object, msg?: string): void;
  error(obj: object, msg?: string): void;
}

export interface TickReport {
  fetchedDays: string[];
  fetchedLive: boolean;
  detailCount: number;
  updated: number;
  changes: MatchChange[];
  finalized: number;
  errors: string[];
  durationMs: number;
}

/** Comparaison ignorant les champs volatils (horodatages de mesure). */
export function materiallyEqual(a: Match, b: Match): boolean {
  const strip = (m: Match) => ({
    ...m,
    updatedAt: '',
    provenance: { ...m.provenance, fetchedAt: '' },
    clock: m.clock ? { ...m.clock, measuredAt: '' } : null,
  });
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

const DETAIL_BATCH = 20;

export class SyncEngine {
  private readonly state: {
    lastLiveFetchAt: string | null;
    lastDayFetchAt: Record<string, string>;
  } = {
    lastLiveFetchAt: null,
    lastDayFetchAt: {},
  };
  private readonly terminalSince = new Map<string, string>();
  private status: SyncStatus;

  constructor(
    private readonly provider: FootballDataProvider,
    private readonly repo: MatchRepository,
    private readonly bus: Bus,
    private readonly statusStore: StatusStore,
    private readonly log: Logger,
    private readonly intervals: SyncIntervals = DEFAULT_INTERVALS,
  ) {
    this.status = {
      providerId: provider.id,
      providerHealthy: true,
      lastTickAt: null,
      lastSuccessfulSyncAt: null,
      lastLiveSyncAt: null,
      lastError: null,
      quotaRemainingToday: null,
      budgetHealth: null,
      slowdown: 1,
      liveMatches: 0,
    };
  }

  get plannerState(): PlannerState {
    return this.state;
  }

  /** Charge le référentiel des compétitions (au démarrage puis quotidiennement). */
  async syncCompetitions(): Promise<void> {
    const list = await this.provider.listCompetitions();
    await this.repo.upsertCompetitions(list);
  }

  async tick(now: Date = new Date()): Promise<TickReport> {
    const started = Date.now();
    const at = now.toISOString();
    const errors: string[] = [];
    const health = this.provider.health();

    const known = await this.repo.listUnfinalized(
      new Date(now.getTime() - 36 * 3_600_000),
      new Date(now.getTime() + 8 * 86_400_000),
    );
    const byId = new Map(known.map((s) => [s.match.id, s]));
    for (const s of known) {
      if (isTerminal(s.match.status) && !this.terminalSince.has(s.match.id))
        this.terminalSince.set(s.match.id, at);
    }

    const plan = planSync(
      now,
      known.map((s) => ({
        id: s.match.id,
        status: s.match.status,
        kickoff: s.match.kickoff,
        lastSyncedAt: s.lastSyncedAt,
        detailSyncedAt: s.detailSyncedAt,
        hasLineups: s.lineups !== null,
        terminalSince: this.terminalSince.get(s.match.id) ?? null,
      })),
      this.state,
      health.budgetHealth,
      this.intervals,
    );

    // --- 1. Résumés (journées + direct) ---------------------------------------------------------
    const summaries = new Map<string, Match>();
    let anyFetchOk = false;
    for (const day of plan.fetchDays) {
      try {
        for (const m of await this.provider.getMatchesByUtcDate(day)) summaries.set(m.id, m);
        this.state.lastDayFetchAt[day] = at;
        anyFetchOk = true;
      } catch (err) {
        errors.push(this.recordError(err, `day:${day}`, at));
      }
    }
    if (plan.fetchLive) {
      try {
        for (const m of await this.provider.getLiveMatches()) summaries.set(m.id, m); // le direct prime
        this.state.lastLiveFetchAt = at;
        this.status.lastLiveSyncAt = at;
        anyFetchOk = true;
      } catch (err) {
        errors.push(this.recordError(err, 'live', at));
      }
    }

    // --- 2. Détails : planifiés + matchs dont le score/statut/cartons ont changé -----------------
    const detailIds = new Set(plan.detailIds);
    for (const m of summaries.values()) {
      const prev = byId.get(m.id)?.match;
      if (!prev) continue;
      const changed =
        prev.status !== m.status ||
        prev.score.current.home !== m.score.current.home ||
        prev.score.current.away !== m.score.current.away ||
        prev.redCards.home !== m.redCards.home ||
        prev.redCards.away !== m.redCards.away ||
        prev.hasLineups !== m.hasLineups;
      if (changed) detailIds.add(m.id);
    }
    const details = new Map<string, MatchDetailPayload>();
    const ids = [...detailIds];
    for (let i = 0; i < ids.length; i += DETAIL_BATCH) {
      try {
        for (const d of await this.provider.getMatchDetails(ids.slice(i, i + DETAIL_BATCH)))
          details.set(d.match.id, d);
        anyFetchOk = true;
      } catch (err) {
        errors.push(this.recordError(err, 'details', at));
      }
    }

    // --- 3. Fusion, diff, persistance atomique -------------------------------------------------
    const allIds = new Set([...summaries.keys(), ...details.keys()]);
    const missingPrev = [...allIds].filter((id) => !byId.has(id));
    for (const s of await this.repo.getMatches(missingPrev)) byId.set(s.match.id, s);

    const updates: MatchUpdate[] = [];
    const changes: MatchChange[] = [];
    const toPublish: Match[] = [];
    for (const id of allIds) {
      const prev: StoredMatch | undefined = byId.get(id);
      const detail = details.get(id);
      const fetched = detail?.match ?? summaries.get(id);
      if (!fetched) continue;
      let next = fetched;
      // updatedAt n'évolue qu'en cas de changement réel : clés de déduplication stables.
      // Sans détail dans ce tick, certains fournisseurs renvoient des résumés sans compositions
      // ni événements : on conserve alors l'information déjà connue (pas d'oscillation).
      if (!detail && prev) {
        next = {
          ...next,
          hasLineups: next.hasLineups || prev.lineups !== null,
          redCards: {
            home: Math.max(next.redCards.home, prev.match.redCards.home),
            away: Math.max(next.redCards.away, prev.match.redCards.away),
          },
        };
      }
      const unchanged = prev && materiallyEqual(prev.match, next);
      next = { ...next, updatedAt: unchanged ? prev.match.updatedAt : at };
      const prevSnap = prev
        ? {
            match: prev.match,
            events: prev.events,
            hasLineups: prev.lineups !== null,
            // Détails jamais chargés : les événements à venir sont historiques, pas nouveaux.
            detailsKnown: prev.detailSyncedAt !== null,
          }
        : null;
      const nextSnap = {
        match: next,
        events: detail ? detail.events : (prev?.events ?? []),
        hasLineups: detail ? detail.lineups !== null : prev?.lineups != null,
      };
      changes.push(...diffMatch(prevSnap, nextSnap, now));
      updates.push({
        match: next,
        syncedAt: at,
        ...(detail
          ? {
              detail: {
                events: detail.events,
                statistics: detail.statistics,
                lineups: detail.lineups,
              },
            }
          : {}),
      });
      if (!unchanged || detail) toPublish.push(next);
      if (isTerminal(next.status) && !this.terminalSince.has(id)) this.terminalSince.set(id, at);
    }

    let fresh: MatchChange[] = [];
    if (updates.length) {
      try {
        fresh = await this.repo.commit(updates, changes);
      } catch (err) {
        errors.push(this.recordError(err, 'commit', at));
        toPublish.length = 0;
      }
    }

    // --- 4. Finalisation ----------------------------------------------------------------------
    const finalize = plan.finalizeIds.filter((id) => !detailIds.has(id));
    if (finalize.length) {
      await this.repo.markFinalized(finalize, at);
      for (const id of finalize) this.terminalSince.delete(id);
    }

    // --- 5. Diffusion temps réel -----------------------------------------------------------------
    for (const m of toPublish) {
      const msg: ServerMessage = { type: 'match', match: m, lastSyncedAt: at };
      await this.bus
        .publish({ topics: [`match:${m.id}`, 'live'], message: msg })
        .catch(() => undefined);
    }
    for (const c of fresh) {
      await this.bus
        .publish({ topics: [`match:${c.matchId}`, 'live'], message: { type: 'change', change: c } })
        .catch(() => undefined);
    }

    // --- 6. État ---------------------------------------------------------------------------------
    const wasHealthy = this.status.providerHealthy;
    const healthy = errors.length === 0 || anyFetchOk;
    const h = this.provider.health();
    this.status = {
      ...this.status,
      providerHealthy: healthy && h.healthy,
      lastTickAt: at,
      lastSuccessfulSyncAt: anyFetchOk ? at : this.status.lastSuccessfulSyncAt,
      quotaRemainingToday: h.quotaRemainingToday,
      budgetHealth: h.budgetHealth,
      slowdown: plan.slowdown,
      liveMatches: [...byId.values()].filter((s) =>
        isLive((summaries.get(s.match.id) ?? s.match).status),
      ).length,
    };
    if (wasHealthy !== this.status.providerHealthy) {
      await this.bus
        .publish({
          topics: ['live'],
          message: { type: 'provider_status', healthy: this.status.providerHealthy, at },
        })
        .catch(() => undefined);
    }
    await this.statusStore.write(this.status).catch(() => undefined);

    const report: TickReport = {
      fetchedDays: plan.fetchDays,
      fetchedLive: plan.fetchLive,
      detailCount: details.size,
      updated: updates.length,
      changes: fresh,
      finalized: finalize.length,
      errors,
      durationMs: Date.now() - started,
    };
    if (errors.length)
      this.log.warn({ report: { ...report, changes: fresh.length } }, 'sync tick with errors');
    return report;
  }

  private recordError(err: unknown, step: string, at: string): string {
    const message = err instanceof Error ? err.message : String(err);
    const kind = err instanceof Error ? err.name : 'unknown';
    this.status.lastError = { at, message: `${step}: ${message}`, kind };
    this.log.error({ step, err: message, kind }, 'sync step failed');
    return `${step}: ${message}`;
  }
}

/** Boucle de synchronisation avec verrou de leader. */
export function startSyncLoop(
  engine: SyncEngine,
  lock: { acquireOrRenew(): Promise<boolean> },
  log: Logger,
  everyMs = 5_000,
): () => void {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let lastCompetitionSync = 0;
  const loop = async (): Promise<void> => {
    if (stopped) return;
    try {
      if (await lock.acquireOrRenew()) {
        if (Date.now() - lastCompetitionSync > 24 * 3_600_000) {
          await engine.syncCompetitions();
          lastCompetitionSync = Date.now();
        }
        await engine.tick();
      }
    } catch (err) {
      log.error({ err: err instanceof Error ? err.message : String(err) }, 'sync loop failure');
    } finally {
      if (!stopped) timer = setTimeout(loop, everyMs);
    }
  };
  void loop();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
