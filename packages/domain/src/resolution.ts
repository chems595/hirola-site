/**
 * Résolution des conflits entre fournisseurs, avec traçabilité du choix.
 *
 * Stratégie (documentée dans TECHNICAL_ARCHITECTURE.md) :
 * 1. Les saisies manuelles vérifiées (`manual`) l'emportent toujours.
 * 2. Sinon, priorité configurée par champ (ex. score : fournisseur principal ; xG : spécialiste).
 * 3. À priorité égale, la donnée la plus récente l'emporte.
 * 4. Si les valeurs divergent, le résultat est marqué `conflict` (badge dans l'UI d'admin,
 *    alerte de monitoring) ; si elles concordent, `corroborated`.
 * Les données `demo` ne participent jamais à une résolution avec des données réelles.
 */
import type { Provenance, ProviderId, Sourced, VerificationStatus } from './provenance';

export interface ResolutionTrace<T> {
  chosen: Sourced<T>;
  verification: VerificationStatus;
  alternatives: Sourced<T>[];
  reason: 'manual' | 'priority' | 'most_recent' | 'only_candidate';
}

export function resolveField<T>(
  candidates: readonly Sourced<T>[],
  priority: readonly ProviderId[],
  equals: (a: T, b: T) => boolean = Object.is,
): ResolutionTrace<T> | null {
  const real = candidates.filter((c) => c.provenance.source !== 'demo');
  const pool = real.length > 0 ? real : candidates.slice(0, 1);
  if (pool.length === 0) return null;

  const rank = (p: Provenance): number => {
    if (p.source === 'manual') return -1;
    const i = priority.indexOf(p.source);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const time = (p: Provenance): number => new Date(p.sourceUpdatedAt ?? p.fetchedAt).getTime();

  const sorted = [...pool].sort(
    (a, b) => rank(a.provenance) - rank(b.provenance) || time(b.provenance) - time(a.provenance),
  );
  const [chosen, ...alternatives] = sorted;
  if (!chosen) return null;

  let reason: ResolutionTrace<T>['reason'] = 'only_candidate';
  if (chosen.provenance.source === 'manual') reason = 'manual';
  else if (alternatives[0]) {
    const second = alternatives[0];
    reason = rank(second.provenance) === rank(chosen.provenance) ? 'most_recent' : 'priority';
  }

  let verification: VerificationStatus = 'single-source';
  if (reason === 'manual') verification = 'manual-override';
  else if (alternatives.length > 0) {
    verification = alternatives.every((a) => equals(a.value, chosen.value))
      ? 'corroborated'
      : 'conflict';
  }

  return {
    chosen: { value: chosen.value, provenance: { ...chosen.provenance, verification } },
    verification,
    alternatives,
    reason,
  };
}
