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
      | 'not_in_plan'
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
// Actualités
// ---------------------------------------------------------------------------------------------

/**
 * Actualité « données » : générée UNIQUEMENT à partir de faits sourcés (résultat, buteurs) ;
 * la phrase est composée côté client dans la langue de l'utilisateur à partir de `template`.
 */
export type DataNewsTemplate = 'match_result' | 'comeback' | 'late_winner' | 'big_win' | 'draw';

export interface NewsItem {
  id: string;
  kind: 'external' | 'data';
  /** Externe : titre fourni par l'éditeur (jamais réécrit). Données : vide (composé côté client). */
  title: string | null;
  /** Externe : chapô fourni par le flux (tronqué, sans HTML). */
  summary: string | null;
  /** Lien vers l'article d'origine (externe) ; null pour les actualités « données ». */
  url: string | null;
  publishedAt: string;
  source: { name: string; url: string | null };
  /** Langue de l'éditeur (code ISO) si connue. */
  language: string | null;
  template: DataNewsTemplate | null;
  params: {
    matchId?: string;
    home?: string;
    away?: string;
    homeScore?: number;
    awayScore?: number;
    winner?: string | null;
    scorers?: string[];
    competition?: string;
    minute?: number;
  } | null;
  teamIds: string[];
  competitionIds: string[];
}

// ---------------------------------------------------------------------------------------------
// Monétisation (configuration distante : activable/désactivable sans nouvelle version)
// ---------------------------------------------------------------------------------------------

export const AD_PLACEMENTS = [
  'home_feed',
  'news_feed',
  'competition_page',
  'match_page',
  'team_page',
  'player_page',
  'interstitial_exit',
  'rewarded_advanced',
] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number];

export interface MonetizationConfig {
  ads: {
    enabled: boolean;
    /** Toujours false au lancement : annonces contextuelles, sans profilage (mineurs protégés). */
    personalized: false;
    placements: Record<AdPlacement, boolean>;
    homeFeed: { firstAfterGroups: number; everyGroups: number; maxPerList: number };
    interstitial: { minDaysSinceInstall: number; minIntervalMs: number; maxPerDay: number };
    /** Raison de désactivation (ex. conformité non confirmée) — affichée en mode démo uniquement. */
    disabledReason: string | null;
  };
  premium: {
    enabled: boolean;
    products: { monthly: string; yearly: string; lifetimeAdFree: string };
    /** Prix indicatifs TTC si le store ne fournit pas encore ses prix localisés. */
    referencePrices: { monthly: string; yearly: string; lifetimeAdFree: string };
    disabledReason: string | null;
  };
  /** Opération sponsorisée en cours (toujours marquée « Sponsorisé »), ou null. */
  sponsor: { label: string; text: string; url: string | null } | null;
}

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
