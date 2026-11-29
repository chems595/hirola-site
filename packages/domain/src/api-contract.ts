/**
 * Contrat HTTP / WebSocket partagé entre le backend et les clients.
 * Toute évolution incompatible ⇒ nouvelle version d'API (/v2).
 */
import type { MatchChange, NotificationCategory } from './events';
import type { Freshness } from './freshness';
import type {
  Competition,
  CoverageFlags,
  Match,
  MatchDetail,
  Player,
  Standings,
  Team,
  TopScorerRow,
  Transfer,
} from './model';
import type { ProviderId } from './provenance';

/**
 * Environnement de données. `demo` : données FICTIVES de développement. Le client DOIT afficher
 * un bandeau permanent « Données de démonstration » lorsque cette valeur est reçue.
 */
export type DataEnvironment = 'demo' | 'live';

export interface ResponseMeta {
  environment: DataEnvironment;
  generatedAt: string;
  /** Fournisseurs ayant contribué à la réponse (attribution). */
  sources: ProviderId[];
  /** Dernière synchronisation réussie avec le fournisseur pour ces données. */
  lastSyncedAt: string | null;
  freshness: Freshness;
  /** Le fournisseur est-il joignable en ce moment ? (distinguer panne fournisseur / backend). */
  providerHealthy: boolean;
}

export interface ApiEnvelope<T> {
  data: T;
  meta: ResponseMeta;
}

export interface ApiErrorBody {
  error: {
    code:
      | 'bad_request'
      | 'not_found'
      | 'unauthorized'
      | 'rate_limited'
      | 'provider_unavailable'
      | 'internal';
    message: string;
    requestId: string;
  };
}

export interface DayMatches {
  date: string;
  timeZone: string;
  matches: Match[];
}

export interface CompetitionSummary {
  competition: Competition;
  coverage: CoverageFlags | null;
}

export interface CompetitionPage {
  competition: Competition;
  coverage: CoverageFlags | null;
  standings: Standings | null;
  recent: Match[];
  upcoming: Match[];
  topScorers: TopScorerRow[] | null;
}

export interface TeamPage {
  team: Team;
  recent: Match[];
  upcoming: Match[];
  squad: Player[] | null;
  competitions: Competition[];
  transfers: Transfer[] | null;
}

export interface SearchResults {
  query: string;
  teams: Team[];
  competitions: Competition[];
  players: Player[];
}

export interface HeadToHead {
  matchId: string;
  matches: Match[];
}

export type { MatchDetail, Player, Standings, Transfer };

// ---------------------------------------------------------------------------------------------
// Installations & notifications (aucun compte requis : identifiant d'installation aléatoire).
// ---------------------------------------------------------------------------------------------

export interface RegisterInstallationRequest {
  platform: 'ios' | 'android' | 'web';
  locale: string;
  timeZone: string;
  pushToken: string | null;
}

export interface RegisterInstallationResponse {
  installationId: string;
  /** Secret à stocker dans le stockage sécurisé de l'appareil ; jamais réaffiché. */
  installationSecret: string;
}

export interface FollowTarget {
  kind: 'team' | 'competition' | 'match' | 'player';
  id: string;
}

export interface SubscriptionPreferences {
  follows: FollowTarget[];
  categories: NotificationCategory[];
  /** Heures calmes locales, ex. { start: '23:00', end: '07:30' }. */
  quietHours: { start: string; end: string } | null;
}

// ---------------------------------------------------------------------------------------------
// WebSocket /v1/live
// ---------------------------------------------------------------------------------------------

export type LiveTopic = `match:${string}` | `date:${string}` | 'live';

export type ClientMessage =
  | { type: 'subscribe'; topics: LiveTopic[] }
  | { type: 'unsubscribe'; topics: LiveTopic[] }
  | { type: 'ping'; at: number };

export type ServerMessage =
  | { type: 'hello'; environment: DataEnvironment; serverTime: string; heartbeatMs: number }
  | { type: 'match'; match: Match; lastSyncedAt: string }
  | { type: 'change'; change: MatchChange }
  | { type: 'provider_status'; healthy: boolean; at: string }
  | { type: 'pong'; at: number }
  | { type: 'error'; message: string };
