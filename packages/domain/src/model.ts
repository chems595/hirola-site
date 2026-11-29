/**
 * Modèle de données unifié. Les adaptateurs fournisseurs produisent ces types ;
 * l'API et l'application ne connaissent que ces types.
 *
 * Conventions :
 * - Les identifiants internes sont des chaînes opaques stables (`<type>_<provider>_<externalId>`
 *   tant qu'il n'existe qu'un fournisseur ; la table de correspondance permet d'en ajouter).
 * - Toute date est en ISO 8601 UTC ; le fuseau d'affichage est une préoccupation client.
 * - `null` = donnée explicitement absente/non fournie (à afficher « non renseigné »).
 *   On n'utilise JAMAIS 0 ou une valeur par défaut pour masquer une absence.
 */
import type { ExternalIds, Provenance } from './provenance';
import type { MatchStatus } from './status';
import type { MatchEvent } from './events';

export type Gender = 'men' | 'women';
export type Side = 'home' | 'away';

export interface Country {
  /** ISO 3166-1 alpha-2 quand il existe ; sinon code interne (ex. `GB-ENG`, `WORLD`, `EU`). */
  code: string;
  name: string;
}

export type CompetitionType = 'league' | 'cup' | 'international' | 'friendly' | 'super_cup';

export interface Competition {
  id: string;
  name: string;
  shortName?: string;
  type: CompetitionType;
  gender: Gender;
  country: Country;
  /**
   * URL d'un logo SOUS LICENCE. Laisser `null` tant que les droits ne sont pas acquis :
   * l'application affiche alors un monogramme généré (aucun logo tiers).
   */
  logoUrl: string | null;
  /** Rang éditorial pour l'ordre d'affichage (1 = le plus important). */
  tier: number;
  externalIds: ExternalIds;
  /** Saison courante, si connue. */
  currentSeason: SeasonRef | null;
}

export interface SeasonRef {
  id: string;
  label: string; // ex. « 2026/2027 » ou « 2026 »
  startDate: string | null;
  endDate: string | null;
}

/**
 * Couverture effectivement disponible pour une compétition ET une saison.
 * Alimentée par le fournisseur (ex. flags de couverture). L'UI masque les onglets non couverts
 * au lieu d'afficher des écrans vides ou, pire, des données inventées.
 */
export interface CoverageFlags {
  liveScores: boolean;
  events: boolean;
  lineups: boolean;
  matchStatistics: boolean;
  playerStatistics: boolean;
  standings: boolean;
  topScorers: boolean;
  topAssists: boolean;
  injuries: boolean;
  transfers: boolean;
}

export interface TeamRef {
  id: string;
  name: string;
  shortName: string;
  /** Code court à 3 lettres pour les vues compactes. */
  code: string | null;
  logoUrl: string | null;
  /** Couleur principale (hex) pour les monogrammes ; purement décorative. */
  color: string | null;
  /**
   * Couleurs du maillot (illustrations « figure de joueur »). Fournies par la source quand elle
   * les expose (ex. compositions API-Football), sinon absentes ⇒ dérivées de `color`.
   */
  kit?: Kit | null;
}

export type KitPattern = 'plain' | 'stripes' | 'hoops' | 'sash' | 'halves';

export interface Kit {
  /** Couleurs hex (#RRGGBB). */
  primary: string;
  secondary: string;
  number: string;
  pattern: KitPattern;
}

/**
 * Apparence ILLUSTRÉE d'un joueur. Réservée aux joueurs FICTIFS (démo) : pour un joueur réel,
 * l'application n'invente jamais de visage (droit à l'image) et affiche une silhouette neutre.
 */
export interface PlayerIllustration {
  skinTone: string;
  hairColor: string;
  hairStyle: number;
}

export interface Team extends TeamRef {
  country: Country;
  founded: number | null;
  venue: Venue | null;
  coach: PersonRef | null;
  isNational: boolean;
  gender: Gender;
  externalIds: ExternalIds;
  provenance: Provenance;
}

export interface Venue {
  id: string | null;
  name: string;
  city: string | null;
  capacity: number | null;
}

export interface PersonRef {
  id: string;
  name: string;
  photoUrl: string | null;
  /** Joueurs fictifs uniquement. */
  illustration?: PlayerIllustration | null;
}

export interface Score {
  home: number | null;
  away: number | null;
}

export interface MatchScore {
  /** Score courant (temps réglementaire + prolongations, hors tirs au but). */
  current: Score;
  halftime: Score | null;
  fulltime: Score | null;
  extraTime: Score | null;
  penalties: Score | null;
}

export interface MatchClock {
  /** Minute écoulée annoncée par le fournisseur (ex. 45). */
  elapsed: number;
  /** Temps additionnel (ex. +3) si fourni. */
  extra: number | null;
  /** Horodatage de la mesure, pour l'extrapolation côté client (jamais au-delà de la période). */
  measuredAt: string;
}

export interface Match {
  id: string;
  competition: CompetitionRef;
  season: SeasonRef | null;
  round: string | null;
  /** Coup d'envoi prévu (ISO UTC). */
  kickoff: string;
  status: MatchStatus;
  clock: MatchClock | null;
  home: TeamRef;
  away: TeamRef;
  score: MatchScore;
  /** Vainqueur officiel quand le score ne suffit pas (tirs au but, tapis vert). */
  winner: Side | 'draw' | null;
  venue: Venue | null;
  referee: string | null;
  /** Compteurs de cartons rouges pour la vue liste (dérivés des événements). */
  redCards: { home: number; away: number };
  /** Présence de compositions officielles (affiche l'indicateur « compos »). */
  hasLineups: boolean;
  externalIds: ExternalIds;
  provenance: Provenance;
  /** Dernière modification connue côté backend (ISO UTC). */
  updatedAt: string;
}

export type CompetitionRef = Pick<
  Competition,
  'id' | 'name' | 'shortName' | 'type' | 'gender' | 'country' | 'logoUrl' | 'tier'
>;

/** Clés de statistiques normalisées. Seules les clés fournies par la source sont présentes. */
export const STAT_KEYS = [
  'possession',
  'expected_goals',
  'total_shots',
  'shots_on_target',
  'shots_off_target',
  'blocked_shots',
  'shots_inside_box',
  'shots_outside_box',
  'big_chances',
  'corners',
  'fouls',
  'offsides',
  'yellow_cards',
  'red_cards',
  'goalkeeper_saves',
  'total_passes',
  'accurate_passes',
  'pass_accuracy',
  'duels_won',
  'tackles',
  'interceptions',
  'goals_prevented',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export type StatUnit = 'count' | 'percent' | 'decimal';

export interface TeamStatLine {
  key: StatKey;
  unit: StatUnit;
  home: number | null;
  away: number | null;
}

export interface MatchStatistics {
  matchId: string;
  lines: TeamStatLine[];
  provenance: Provenance;
}

export interface LineupPlayer {
  player: PersonRef;
  number: number | null;
  /** Poste générique : G, D, M, F. */
  position: 'G' | 'D' | 'M' | 'F' | null;
  /**
   * Position sur la grille de formation, si fournie : ligne (1 = gardien) et colonne.
   * Sans grille, le terrain graphique n'est PAS dessiné (on n'invente pas de placement).
   */
  grid: { row: number; col: number } | null;
  captain: boolean;
}

export interface TeamLineup {
  team: TeamRef;
  /** Maillots du match, si fournis (joueurs de champ / gardien). */
  kit?: Kit | null;
  goalkeeperKit?: Kit | null;
  formation: string | null;
  coach: PersonRef | null;
  starters: LineupPlayer[];
  substitutes: LineupPlayer[];
}

export interface MatchLineups {
  matchId: string;
  /** `confirmed` = composition officielle ; `predicted` n'est jamais produit par nos adaptateurs. */
  kind: 'confirmed';
  home: TeamLineup;
  away: TeamLineup;
  provenance: Provenance;
}

export interface StandingRow {
  rank: number;
  team: TeamRef;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  /** Forme récente du plus ancien au plus récent (W/D/L) si fournie. */
  form: ('W' | 'D' | 'L')[] | null;
  /** Libellé de zone fourni par la source (ex. qualification, relégation). */
  zone: {
    kind: 'promotion' | 'continental' | 'relegation' | 'playoff' | 'other';
    label: string;
  } | null;
}

export interface StandingGroup {
  name: string | null;
  rows: StandingRow[];
}

export interface Standings {
  competitionId: string;
  seasonId: string | null;
  groups: StandingGroup[];
  provenance: Provenance;
}

export interface MatchDetail {
  match: Match;
  events: MatchEvent[];
  statistics: MatchStatistics | null;
  lineups: MatchLineups | null;
  coverage: CoverageFlags;
}

/**
 * Montant monétaire typé par nature. Une valeur marchande estimée, une indemnité de transfert et
 * un salaire ne sont JAMAIS interchangeables, et l'UI affiche la nature, la date et la source.
 */
export interface MonetaryAmount {
  kind: 'market_value_estimate' | 'transfer_fee' | 'salary';
  amount: number;
  currency: string; // ISO 4217
  /** Date à laquelle le montant s'applique (ISO date). */
  asOf: string;
  provenance: Provenance;
}

export interface PlayerSeasonStats {
  season: SeasonRef;
  competition: CompetitionRef | null;
  team: TeamRef | null;
  appearances: number | null;
  starts: number | null;
  minutes: number | null;
  goals: number | null;
  assists: number | null;
  yellowCards: number | null;
  redCards: number | null;
  rating: number | null;
}

export interface CareerEntry {
  team: TeamRef;
  from: string | null;
  to: string | null;
  kind: 'permanent' | 'loan' | 'youth' | 'national';
}

export interface Player {
  id: string;
  name: string;
  /** Joueurs fictifs uniquement (voir PlayerIllustration). */
  illustration?: PlayerIllustration | null;
  firstName: string | null;
  lastName: string | null;
  /** Photo uniquement si licenciée ; sinon monogramme. */
  photoUrl: string | null;
  nationality: Country | null;
  birthDate: string | null;
  heightCm: number | null;
  preferredFoot: 'left' | 'right' | 'both' | null;
  position: 'G' | 'D' | 'M' | 'F' | null;
  currentTeam: TeamRef | null;
  shirtNumber: number | null;
  career: CareerEntry[];
  seasonStats: PlayerSeasonStats[];
  /** Valeur marchande : `null` tant qu'aucune source licenciée n'est intégrée. */
  marketValue: MonetaryAmount | null;
  marketValueHistory: MonetaryAmount[];
  externalIds: ExternalIds;
  provenance: Provenance;
}

export type TransferKind =
  'permanent' | 'loan' | 'loan_return' | 'free' | 'end_of_contract' | 'unknown';

export interface Transfer {
  id: string;
  player: PersonRef;
  from: TeamRef | null;
  to: TeamRef | null;
  date: string;
  kind: TransferKind;
  /** Indemnité uniquement si vérifiée et autorisée ; sinon null (« non communiquée »). */
  fee: MonetaryAmount | null;
  /** Seuls les transferts confirmés existent dans ce type. Les rumeurs auront un type distinct. */
  status: 'confirmed';
  provenance: Provenance;
}

export interface TopScorerRow {
  rank: number;
  player: PersonRef;
  team: TeamRef;
  goals: number;
  assists: number | null;
  penalties: number | null;
  appearances: number | null;
}
