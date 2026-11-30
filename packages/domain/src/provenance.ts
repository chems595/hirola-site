/**
 * Traçabilité des données.
 *
 * Règle produit n°1 : chaque information affichée doit provenir d'une source identifiée.
 * Toute entité ou valeur sensible (score, événement, statistique, valeur marchande…)
 * transporte une `Provenance`.
 */

/** Identifiant d'un fournisseur de données. `demo` n'est autorisé qu'en développement. */
export type ProviderId =
  'api-football' | 'football-data' | 'sportmonks' | 'sportradar' | 'manual' | 'demo';

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  'api-football': 'API-Football',
  'football-data': 'football-data.org',
  sportmonks: 'Sportmonks',
  sportradar: 'Sportradar',
  manual: 'Rédaction (saisie vérifiée)',
  demo: 'Données de démonstration',
};

/**
 * Niveau de fiabilité de la donnée :
 * - `official`   : confirmée par une source officielle (ligue, club) via le fournisseur.
 * - `provider`   : fournie par un fournisseur sous licence, non confirmée par ailleurs.
 * - `derived`    : calculée par nous à partir de données sourcées (ex. âge, % de passes).
 * - `estimate`   : estimation (ex. valeur marchande) — ne jamais présenter comme officielle.
 * - `unverified` : non vérifiée (ex. rumeur) — à séparer visuellement.
 */
export type Reliability = 'official' | 'provider' | 'derived' | 'estimate' | 'unverified';

/** Statut de vérification après résolution multi-fournisseurs. */
export type VerificationStatus = 'single-source' | 'corroborated' | 'conflict' | 'manual-override';

export interface Provenance {
  source: ProviderId;
  /** Identifiant chez le fournisseur (permet la ré-synchronisation et l'audit). */
  externalId: string;
  /** Moment où notre backend a reçu la donnée (ISO 8601 UTC). */
  fetchedAt: string;
  /** Horodatage de mise à jour annoncé par le fournisseur, s'il existe. */
  sourceUpdatedAt?: string;
  reliability: Reliability;
  verification: VerificationStatus;
}

/** Une valeur accompagnée de sa provenance. */
export interface Sourced<T> {
  value: T;
  provenance: Provenance;
}

/** Correspondance des identifiants externes d'une entité, par fournisseur. */
export type ExternalIds = Partial<Record<ProviderId, string>>;

export function makeProvenance(
  source: ProviderId,
  externalId: string,
  fetchedAt: Date | string,
  extra: Partial<Pick<Provenance, 'sourceUpdatedAt' | 'reliability' | 'verification'>> = {},
): Provenance {
  return {
    source,
    externalId,
    fetchedAt: typeof fetchedAt === 'string' ? fetchedAt : fetchedAt.toISOString(),
    reliability: extra.reliability ?? (source === 'demo' ? 'unverified' : 'provider'),
    verification: extra.verification ?? 'single-source',
    ...(extra.sourceUpdatedAt ? { sourceUpdatedAt: extra.sourceUpdatedAt } : {}),
  };
}

/** Une donnée de démonstration ne doit jamais être présentée comme réelle. */
export function isDemoProvenance(p: Pick<Provenance, 'source'>): boolean {
  return p.source === 'demo';
}
