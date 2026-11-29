/**
 * Fraîcheur des données. Une donnée en direct qui n'a pas été rafraîchie récemment doit être
 * signalée à l'utilisateur : on ne présente jamais une donnée ancienne comme actuelle.
 */
import type { Match } from './model';
import { isLive, isTerminal } from './status';

export type Freshness = 'fresh' | 'delayed' | 'stale';

export interface FreshnessPolicy {
  /** Au-delà, un match en direct est « retardé » (ms). */
  liveDelayedAfterMs: number;
  /** Au-delà, un match en direct est « périmé » (ms). */
  liveStaleAfterMs: number;
  /** Au-delà, un match non commencé est « périmé » (ms). */
  scheduledStaleAfterMs: number;
}

export const DEFAULT_FRESHNESS_POLICY: FreshnessPolicy = {
  liveDelayedAfterMs: 90_000,
  liveStaleAfterMs: 5 * 60_000,
  scheduledStaleAfterMs: 6 * 3_600_000,
};

/**
 * `lastSyncedAt` = dernier instant où notre backend a CONFIRMÉ l'état auprès du fournisseur
 * (même si rien n'a changé). Ce n'est pas la date de dernière modification du match.
 */
export function matchFreshness(
  match: Pick<Match, 'status' | 'kickoff'>,
  lastSyncedAt: string,
  now: Date = new Date(),
  policy: FreshnessPolicy = DEFAULT_FRESHNESS_POLICY,
): Freshness {
  const age = now.getTime() - new Date(lastSyncedAt).getTime();
  if (isTerminal(match.status)) return 'fresh';
  if (isLive(match.status)) {
    if (age > policy.liveStaleAfterMs) return 'stale';
    if (age > policy.liveDelayedAfterMs) return 'delayed';
    return 'fresh';
  }
  // Match censé avoir commencé mais toujours « programmé » sans confirmation récente.
  const kickoffPassedBy = now.getTime() - new Date(match.kickoff).getTime();
  if (kickoffPassedBy > 0 && age > policy.liveDelayedAfterMs) return 'delayed';
  return age > policy.scheduledStaleAfterMs ? 'stale' : 'fresh';
}

/**
 * Minute affichée côté client entre deux synchronisations : on extrapole à partir de la minute
 * mesurée, sans jamais dépasser la fin théorique de la période (45/90/105/120) — au-delà, on
 * affiche la dernière valeur connue suivie de « + ».
 */
export function displayedMinute(
  elapsed: number,
  measuredAt: string,
  now: Date,
  periodEnd: number,
): { minute: number; overflow: boolean } {
  const drift = Math.max(0, Math.floor((now.getTime() - new Date(measuredAt).getTime()) / 60_000));
  const raw = elapsed + drift;
  if (elapsed >= periodEnd) return { minute: elapsed, overflow: true };
  return raw >= periodEnd
    ? { minute: periodEnd, overflow: true }
    : { minute: raw, overflow: false };
}

export function periodEndFor(status: Match['status'], elapsed: number): number {
  if (status === 'first_half') return 45;
  if (status === 'second_half') return 90;
  if (status === 'extra_time') return elapsed <= 105 ? 105 : 120;
  return elapsed;
}
