/**
 * Ports de persistance. Deux implémentations : mémoire (dev/tests) et PostgreSQL (prod).
 * Les tests d'intégration exécutent la même suite contre les deux.
 */
import type {
  Competition,
  CoverageFlags,
  Match,
  MatchChange,
  MatchEvent,
  MatchLineups,
  MatchStatistics,
  NotificationCategory,
  SubscriptionPreferences,
  FollowTarget,
} from '@pf/domain';

export interface StoredMatch {
  match: Match;
  events: MatchEvent[];
  statistics: MatchStatistics | null;
  lineups: MatchLineups | null;
  /** Dernière confirmation de l'état par le fournisseur (même sans changement). */
  lastSyncedAt: string;
  /** Dernière récupération des détails (événements / stats / compositions). */
  detailSyncedAt: string | null;
  /** Fin de la réconciliation post-match : plus aucune synchronisation. */
  finalizedAt: string | null;
}

export interface MatchUpdate {
  match: Match;
  /** `undefined` = détails inchangés (on ne les écrase pas). */
  detail?: {
    events: MatchEvent[];
    statistics: MatchStatistics | null;
    lineups: MatchLineups | null;
  };
  syncedAt: string;
}

export interface MatchRepository {
  getMatch(id: string): Promise<StoredMatch | null>;
  getMatches(ids: readonly string[]): Promise<StoredMatch[]>;
  listByKickoffRange(start: Date, end: Date): Promise<StoredMatch[]>;
  /** Matchs non finalisés dont le coup d'envoi est dans [from, to]. */
  listUnfinalized(from: Date, to: Date): Promise<StoredMatch[]>;
  /**
   * Écrit les mises à jour ET les changements (outbox) dans une même transaction.
   * Retourne uniquement les changements réellement nouveaux (clé de déduplication inédite).
   */
  commit(updates: readonly MatchUpdate[], changes: readonly MatchChange[]): Promise<MatchChange[]>;
  markFinalized(ids: readonly string[], at: string): Promise<void>;
  /** Réserve des changements non encore distribués (outbox) — un seul consommateur par ligne. */
  claimPendingChanges(limit: number): Promise<MatchChange[]>;

  upsertCompetitions(
    list: readonly { competition: Competition; coverage: CoverageFlags | null }[],
  ): Promise<void>;
  listCompetitions(): Promise<{ competition: Competition; coverage: CoverageFlags | null }[]>;
  getCompetition(
    id: string,
  ): Promise<{ competition: Competition; coverage: CoverageFlags | null } | null>;
}

export interface Installation {
  id: string;
  secretHash: string;
  platform: 'ios' | 'android' | 'web';
  locale: string;
  timeZone: string;
  pushToken: string | null;
  createdAt: string;
  lastSeenAt: string;
  preferences: SubscriptionPreferences;
}

export interface Recipient {
  installationId: string;
  pushToken: string;
  locale: string;
  timeZone: string;
  quietHours: SubscriptionPreferences['quietHours'];
}

export type DeliveryStatus = 'pending' | 'sent' | 'failed' | 'skipped_quiet_hours';

export interface InstallationRepository {
  create(
    input: Omit<Installation, 'createdAt' | 'lastSeenAt' | 'preferences'>,
  ): Promise<Installation>;
  get(id: string): Promise<Installation | null>;
  touch(
    id: string,
    patch: Partial<Pick<Installation, 'locale' | 'timeZone' | 'pushToken'>>,
  ): Promise<void>;
  setPreferences(id: string, prefs: SubscriptionPreferences): Promise<void>;
  /** Suppression complète (droit à l'effacement) : installation, abonnements, historique d'envoi. */
  delete(id: string): Promise<boolean>;
  /** Installations abonnées au résumé du matin (pagination par identifiant). */
  listDigestSubscribers(afterId: string | null, limit: number): Promise<Installation[]>;
  findRecipients(
    targets: readonly FollowTarget[],
    category: NotificationCategory,
  ): Promise<Recipient[]>;
  /** Réserve l'envoi (installation, clé) ; `false` si déjà réservé ⇒ jamais de doublon. */
  reserveDelivery(installationId: string, dedupeKey: string): Promise<boolean>;
  updateDelivery(
    installationId: string,
    dedupeKey: string,
    status: DeliveryStatus,
    detail?: { ticketId?: string; error?: string },
  ): Promise<void>;
  invalidatePushToken(token: string): Promise<void>;
  /** Rétention : supprime les installations inactives depuis `before`. */
  purgeInactive(before: Date): Promise<number>;
}
