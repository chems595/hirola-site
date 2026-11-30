/**
 * Modèle de lecture servi par l'API. Les données « chaudes » (J-1 à J+6, direct) sont alimentées
 * par le worker de synchronisation ; les données « froides » (archives, fiches, classements) sont
 * chargées à la demande via un cache TTL + single-flight, pour ne jamais faire supporter aux
 * fournisseurs une requête par utilisateur.
 */
import {
  addDays,
  dayRangeUtc,
  isLive,
  isTerminal,
  matchFreshness,
  type CompetitionPage,
  type DataEnvironment,
  type Freshness,
  type Match,
  type MatchDetail,
  type ResponseMeta,
  type SearchResults,
  type TeamPage,
  type Player,
  type Transfer,
  type Standings,
  type HeadToHead,
  type CompetitionSummary,
  type CoverageFlags,
} from '@pf/domain';
import { TtlCache } from '../lib/cache';
import type { FootballDataProvider } from '../providers/types';
import type { MatchRepository, StoredMatch } from '../store/types';
import type { StatusStore } from '../sync/status';

const MIN = 60_000;
const HOUR = 60 * MIN;
const FRESHNESS_RANK: Record<Freshness, number> = { fresh: 0, delayed: 1, stale: 2 };

const NO_COVERAGE: CoverageFlags = {
  liveScores: false,
  events: false,
  lineups: false,
  matchStatistics: false,
  playerStatistics: false,
  standings: false,
  topScorers: false,
  topAssists: false,
  injuries: false,
  transfers: false,
};

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} introuvable`);
    this.name = 'NotFoundError';
  }
}

export interface Result<T> {
  data: T;
  meta: ResponseMeta;
}

export class ReadModel {
  private readonly loaded = new TtlCache<boolean>(2_000);
  private readonly cold = new TtlCache<unknown>(5_000);
  private readonly dayCache = new TtlCache<
    Result<{ date: string; timeZone: string; matches: Match[] }>
  >(500);

  constructor(
    private readonly provider: FootballDataProvider,
    private readonly repo: MatchRepository,
    private readonly status: StatusStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  get environment(): DataEnvironment {
    return this.provider.environment;
  }

  private async meta(lastSyncedAt: string | null, freshness: Freshness): Promise<ResponseMeta> {
    const st = await this.status.read();
    return {
      environment: this.provider.environment,
      generatedAt: this.now().toISOString(),
      sources: [this.provider.id],
      lastSyncedAt,
      freshness,
      // Pas d'état de synchro : le worker est arrêté ⇒ on le signale plutôt que de se taire.
      providerHealthy: st ? st.providerHealthy : false,
    };
  }

  private freshnessOf(list: readonly StoredMatch[]): {
    freshness: Freshness;
    lastSyncedAt: string | null;
  } {
    const now = this.now();
    let worst: Freshness = 'fresh';
    let liveMin: string | null = null;
    let max: string | null = null;
    for (const s of list) {
      const f = matchFreshness(s.match, s.lastSyncedAt, now);
      if (FRESHNESS_RANK[f] > FRESHNESS_RANK[worst]) worst = f;
      if (isLive(s.match.status) && (liveMin === null || s.lastSyncedAt < liveMin))
        liveMin = s.lastSyncedAt;
      if (max === null || s.lastSyncedAt > max) max = s.lastSyncedAt;
    }
    return { freshness: worst, lastSyncedAt: liveMin ?? max };
  }

  private cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    return this.cold.getOrLoad(key, ttlMs, load as () => Promise<unknown>) as Promise<T>;
  }

  /** Charge à la demande une journée UTC hors fenêtre de synchronisation (ou base vide). */
  /** Retourne `true` si un chargement a effectivement eu lieu. */
  private async ensureUtcDay(dateKey: string, alreadyHave: boolean): Promise<boolean> {
    const today = this.now().toISOString().slice(0, 10);
    const inSyncWindow = dateKey >= addDays(today, -1) && dateKey <= addDays(today, 6);
    if (inSyncWindow && alreadyHave) return false;
    if (this.loaded.get(`day:${dateKey}`) !== undefined) return false;
    const ttl = dateKey < addDays(today, -1) ? 6 * HOUR : inSyncWindow ? MIN : 15 * MIN;
    return this.loaded.getOrLoad(`day:${dateKey}`, ttl, async () => {
      const matches = await this.provider.getMatchesByUtcDate(dateKey);
      const at = this.now().toISOString();
      if (matches.length) {
        await this.repo.commit(
          matches.map((match) => ({ match, syncedAt: at })),
          [],
        );
        const old = matches
          .filter((m) => isTerminal(m.status) && dateKey < addDays(today, -1))
          .map((m) => m.id);
        // Archives : déjà définitives, jamais re-synchronisées par le worker.
        await this.repo.markFinalized(old, at);
      }
      return true;
    });
  }

  async day(
    date: string,
    timeZone: string,
  ): Promise<Result<{ date: string; timeZone: string; matches: Match[] }>> {
    // Micro-cache (1 s) : sous forte affluence, N requêtes identiques partagent un seul calcul.
    // Le temps réel passe par WebSocket ; la fraîcheur perdue est d'au plus une seconde.
    return this.dayCache.getOrLoad(`${date}|${timeZone}`, 1_000, async () => {
      const range = dayRangeUtc(date, timeZone);
      let stored = await this.repo.listByKickoffRange(range.start, range.end);
      const keys = new Set([
        range.start.toISOString().slice(0, 10),
        new Date(range.end.getTime() - 1).toISOString().slice(0, 10),
      ]);
      let loadedSomething = false;
      for (const k of keys) {
        const have = stored.some((s) => s.match.kickoff.slice(0, 10) === k);
        loadedSomething = (await this.ensureUtcDay(k, have)) || loadedSomething;
      }
      if (loadedSomething) stored = await this.repo.listByKickoffRange(range.start, range.end);
      const { freshness, lastSyncedAt } = this.freshnessOf(stored);
      return {
        data: { date, timeZone, matches: stored.map((s) => s.match) },
        meta: await this.meta(lastSyncedAt, freshness),
      };
    });
  }

  async live(): Promise<Result<Match[]>> {
    const now = this.now();
    const stored = await this.repo.listUnfinalized(new Date(now.getTime() - 6 * HOUR), now);
    const live = stored.filter((s) => isLive(s.match.status));
    const { freshness, lastSyncedAt } = this.freshnessOf(live);
    return { data: live.map((s) => s.match), meta: await this.meta(lastSyncedAt, freshness) };
  }

  async match(id: string): Promise<Result<MatchDetail>> {
    let s = await this.repo.getMatch(id);
    if (!s || s.detailSyncedAt === null) {
      await this.loaded.getOrLoad(`detail:${id}`, MIN, async () => {
        const [d] = await this.provider.getMatchDetails([id]);
        if (!d) return false;
        await this.repo.commit(
          [
            {
              match: d.match,
              syncedAt: this.now().toISOString(),
              detail: { events: d.events, statistics: d.statistics, lineups: d.lineups },
            },
          ],
          [],
        );
        return true;
      });
      s = await this.repo.getMatch(id);
    }
    if (!s) throw new NotFoundError('Match');
    const comp = await this.repo.getCompetition(s.match.competition.id);
    const { freshness } = this.freshnessOf([s]);
    return {
      data: {
        match: s.match,
        events: s.events,
        statistics: s.statistics,
        lineups: s.lineups,
        coverage: comp?.coverage ?? NO_COVERAGE,
      },
      meta: await this.meta(s.lastSyncedAt, freshness),
    };
  }

  async headToHead(matchId: string): Promise<Result<HeadToHead>> {
    const s = await this.repo.getMatch(matchId);
    if (!s) throw new NotFoundError('Match');
    const list = await this.cached(`h2h:${s.match.home.id}:${s.match.away.id}`, 6 * HOUR, () =>
      this.provider.getHeadToHead(s.match.home.id, s.match.away.id, 10),
    );
    return {
      data: { matchId, matches: list.filter((m) => m.id !== matchId) },
      meta: await this.meta(this.now().toISOString(), 'fresh'),
    };
  }

  async competitions(): Promise<Result<CompetitionSummary[]>> {
    let list = await this.repo.listCompetitions();
    if (!list.length) {
      list = await this.cached('competitions', 10 * MIN, () => this.provider.listCompetitions());
      await this.repo.upsertCompetitions(list);
    }
    list.sort(
      (a, b) =>
        a.competition.tier - b.competition.tier ||
        a.competition.name.localeCompare(b.competition.name),
    );
    return { data: list, meta: await this.meta(this.now().toISOString(), 'fresh') };
  }

  async standings(id: string): Promise<Standings | null> {
    return this.cached(`standings:${id}`, 5 * MIN, () => this.provider.getStandings(id));
  }

  async competitionPage(id: string): Promise<Result<CompetitionPage>> {
    const c =
      (await this.repo.getCompetition(id)) ??
      (await this.competitions()).data.find((x) => x.competition.id === id) ??
      null;
    if (!c) throw new NotFoundError('Compétition');
    const now = this.now();
    const [standings, topScorers, matches] = await Promise.all([
      c.coverage?.standings === false ? Promise.resolve(null) : this.standings(id),
      c.coverage?.topScorers === false
        ? Promise.resolve(null)
        : this.cached(`scorers:${id}`, 10 * MIN, () => this.provider.getTopScorers(id)),
      this.cached(`compMatches:${id}:${now.toISOString().slice(0, 13)}`, 5 * MIN, () =>
        this.provider.getCompetitionMatches(id, {
          from: new Date(now.getTime() - 21 * 86_400_000).toISOString(),
          to: new Date(now.getTime() + 21 * 86_400_000).toISOString(),
        }),
      ),
    ]);
    const recent = matches
      .filter((m) => isTerminal(m.status))
      .slice(-10)
      .reverse();
    const upcoming = matches.filter((m) => !isTerminal(m.status)).slice(0, 10);
    return {
      data: {
        competition: c.competition,
        coverage: c.coverage,
        standings,
        recent,
        upcoming,
        topScorers,
      },
      meta: await this.meta(now.toISOString(), 'fresh'),
    };
  }

  async team(id: string): Promise<Result<TeamPage>> {
    const now = this.now();
    const team = await this.cached(`team:${id}`, HOUR, () => this.provider.getTeam(id));
    if (!team) throw new NotFoundError('Équipe');
    const [matches, squad, transfers, comps] = await Promise.all([
      this.cached(`teamMatches:${id}:${now.toISOString().slice(0, 13)}`, 5 * MIN, () =>
        this.provider.getTeamMatches(id, {
          from: new Date(now.getTime() - 60 * 86_400_000).toISOString(),
          to: new Date(now.getTime() + 45 * 86_400_000).toISOString(),
        }),
      ),
      this.cached(`squad:${id}`, 6 * HOUR, () => this.provider.getTeamSquad(id)),
      this.cached(`transfers:${id}`, 6 * HOUR, () => this.provider.getTeamTransfers(id)),
      this.competitions(),
    ]);
    const compIds = new Set(matches.map((m) => m.competition.id));
    return {
      data: {
        team,
        recent: matches
          .filter((m) => isTerminal(m.status))
          .slice(-8)
          .reverse(),
        upcoming: matches.filter((m) => !isTerminal(m.status)).slice(0, 8),
        squad,
        competitions: comps.data
          .filter((c) => compIds.has(c.competition.id))
          .map((c) => c.competition),
        transfers,
      },
      meta: await this.meta(now.toISOString(), 'fresh'),
    };
  }

  /** Transferts confirmés de plusieurs équipes (mercato de mes équipes), du plus récent au plus ancien. */
  async transfersFor(teamIds: string[]): Promise<Result<Transfer[]>> {
    const lists = await Promise.all(
      teamIds.map((id) =>
        this.cached(`transfers:${id}`, 6 * HOUR, () => this.provider.getTeamTransfers(id)).catch(
          () => null,
        ),
      ),
    );
    const seen = new Set<string>();
    const all = lists
      .flatMap((l) => l ?? [])
      .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 100);
    return { data: all, meta: await this.meta(this.now().toISOString(), 'fresh') };
  }

  async player(id: string): Promise<Result<Player>> {
    const p = await this.cached(`player:${id}`, 30 * MIN, () => this.provider.getPlayer(id));
    if (!p) throw new NotFoundError('Joueur');
    return { data: p, meta: await this.meta(p.provenance.fetchedAt, 'fresh') };
  }

  async search(q: string): Promise<Result<SearchResults>> {
    const r = await this.cached(`search:${q.toLowerCase()}`, 10 * MIN, () =>
      this.provider.search(q),
    );
    return { data: { query: q, ...r }, meta: await this.meta(this.now().toISOString(), 'fresh') };
  }
}
