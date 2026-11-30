/**
 * Planificateur de synchronisation (fonction pure, testée).
 *
 * Objectif : données fraîches sur ce qui compte, sans gaspiller le quota du fournisseur.
 * - Un seul appel « live » couvre tous les matchs en cours (pas un appel par match).
 * - Les détails (événements, stats, compositions) ne sont demandés que pour les matchs en direct,
 *   ceux dont le score/statut vient de changer, ceux proches du coup d'envoi sans composition,
 *   et pour la réconciliation après la fin.
 * - Les intervalles s'allongent automatiquement quand le budget journalier s'épuise.
 * - Un match finalisé n'est plus jamais interrogé.
 */
import { addDays, isLive, isTerminal, type MatchStatus } from '@pf/domain';

export interface PlannerMatch {
  id: string;
  status: MatchStatus;
  kickoff: string;
  lastSyncedAt: string;
  detailSyncedAt: string | null;
  hasLineups: boolean;
  /** Premier instant où le statut terminal a été observé. */
  terminalSince: string | null;
}

export interface PlannerState {
  lastLiveFetchAt: string | null;
  lastDayFetchAt: Readonly<Record<string, string>>;
}

export interface SyncIntervals {
  liveMs: number;
  liveDetailMs: number;
  lineupsMs: number;
  todayMs: number;
  adjacentDaysMs: number;
  weekAheadMs: number;
  /** Jours synchronisés à l'avance au-delà de demain (défaut 6). */
  weekAheadDays?: number;
  /** Réconciliation post-match : détails re-téléchargés pendant cette fenêtre. */
  reconcileWindowMs: number;
  reconcileEveryMs: number;
}

/**
 * Profil « offre gratuite » (~100 requêtes/jour) : budget ≈ 70 requêtes de synchronisation par
 * jour chargé, le reste pour les fiches à la demande. Le direct est donc différé (~15 min) et
 * l'application l'affiche (bandeau de fraîcheur).
 */
export const FREE_PLAN_INTERVALS: SyncIntervals = {
  liveMs: 15 * 60_000,
  liveDetailMs: 20 * 60_000,
  lineupsMs: 45 * 60_000,
  todayMs: 90 * 60_000,
  adjacentDaysMs: 12 * 3_600_000,
  weekAheadMs: 24 * 3_600_000,
  // L'offre gratuite n'ouvre que la veille, le jour même et le lendemain.
  weekAheadDays: 1,
  reconcileWindowMs: 60 * 60_000,
  reconcileEveryMs: 30 * 60_000,
};

/**
 * football-data.org (offre gratuite : 10 requêtes/minute, scores légèrement différés) :
 * un appel « direct » par minute suffit ; détails par lots de 20 matchs en un appel.
 */
export const FOOTBALL_DATA_INTERVALS: SyncIntervals = {
  liveMs: 60_000,
  liveDetailMs: 3 * 60_000,
  lineupsMs: 15 * 60_000,
  todayMs: 10 * 60_000,
  adjacentDaysMs: 60 * 60_000,
  weekAheadMs: 6 * 3_600_000,
  reconcileWindowMs: 90 * 60_000,
  reconcileEveryMs: 20 * 60_000,
};

export const DEFAULT_INTERVALS: SyncIntervals = {
  liveMs: 15_000,
  liveDetailMs: 30_000,
  lineupsMs: 5 * 60_000,
  todayMs: 10 * 60_000,
  adjacentDaysMs: 30 * 60_000,
  weekAheadMs: 6 * 3_600_000,
  reconcileWindowMs: 90 * 60_000,
  reconcileEveryMs: 15 * 60_000,
};

export interface SyncPlan {
  fetchLive: boolean;
  fetchDays: string[];
  detailIds: string[];
  finalizeIds: string[];
  /** Facteur de ralentissement appliqué (1 = nominal). */
  slowdown: number;
}

/** Ralentissement en fonction de la santé du budget (restant / attendu au prorata du jour). */
export function slowdownFor(budgetHealth: number | null): number {
  if (budgetHealth === null || budgetHealth >= 1) return 1;
  if (budgetHealth >= 0.5) return 2;
  if (budgetHealth >= 0.2) return 4;
  return 8;
}

const ago = (now: Date, iso: string | null): number =>
  iso === null ? Number.POSITIVE_INFINITY : now.getTime() - new Date(iso).getTime();

export function planSync(
  now: Date,
  matches: readonly PlannerMatch[],
  state: PlannerState,
  budgetHealth: number | null,
  intervals: SyncIntervals = DEFAULT_INTERVALS,
): SyncPlan {
  const f = slowdownFor(budgetHealth);
  const today = now.toISOString().slice(0, 10);

  // --- Journées --------------------------------------------------------------------------------
  const fetchDays: string[] = [];
  const due = (day: string, every: number): void => {
    if (ago(now, state.lastDayFetchAt[day] ?? null) >= every * f) fetchDays.push(day);
  };
  due(today, intervals.todayMs);
  due(addDays(today, -1), intervals.adjacentDaysMs);
  due(addDays(today, 1), intervals.adjacentDaysMs);
  for (let d = 2; d <= (intervals.weekAheadDays ?? 6); d++)
    due(addDays(today, d), intervals.weekAheadMs);

  // --- Direct ------------------------------------------------------------------------------------
  const nowMs = now.getTime();
  const liveWindow = matches.some((m) => {
    if (isLive(m.status)) return true;
    if (isTerminal(m.status) || m.status === 'postponed') return false;
    const k = new Date(m.kickoff).getTime();
    // Coup d'envoi imminent ou dépassé sans confirmation de début (retard, données manquées).
    return k - nowMs <= 5 * 60_000 && nowMs - k <= 4 * 3_600_000;
  });
  const fetchLive = liveWindow && ago(now, state.lastLiveFetchAt) >= intervals.liveMs * f;

  // --- Détails et finalisation -------------------------------------------------------------------
  const detailIds: string[] = [];
  const finalizeIds: string[] = [];
  for (const m of matches) {
    const kickoffIn = new Date(m.kickoff).getTime() - nowMs;
    const sinceDetail = ago(now, m.detailSyncedAt);
    if (isLive(m.status)) {
      if (sinceDetail >= intervals.liveDetailMs * f) detailIds.push(m.id);
    } else if (isTerminal(m.status)) {
      const sinceEnd = ago(now, m.terminalSince);
      // Match ancien découvert déjà terminé (redémarrage, historique) : un seul détail suffit.
      const longOver = -kickoffIn > 6 * 3_600_000;
      if (sinceEnd > intervals.reconcileWindowMs || longOver) {
        // Finalisation seulement si un détail a été récupéré APRÈS la fin du match.
        const detailAfterEnd =
          m.detailSyncedAt !== null &&
          m.terminalSince !== null &&
          m.detailSyncedAt >= m.terminalSince;
        if (detailAfterEnd) finalizeIds.push(m.id);
        else detailIds.push(m.id);
      } else if (sinceDetail >= intervals.reconcileEveryMs * f || m.detailSyncedAt === null) {
        detailIds.push(m.id);
      }
    } else if (!m.hasLineups && kickoffIn > 0 && kickoffIn <= 75 * 60_000) {
      if (sinceDetail >= intervals.lineupsMs * f) detailIds.push(m.id);
    }
  }

  return { fetchLive, fetchDays, detailIds, finalizeIds, slowdown: f };
}
