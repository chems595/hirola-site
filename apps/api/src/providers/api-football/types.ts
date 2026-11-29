/**
 * Sous-ensemble typé des réponses API-Football v3 utilisées par l'adaptateur.
 * Référence : documentation officielle v3 (statuts et types d'événements vérifiés — voir
 * docs/DATA_PROVIDER_COMPARISON.md §4). Champs optionnels/nullable traités défensivement.
 */
export interface AfEnvelope<T> {
  get: string;
  parameters: Record<string, string>;
  errors: unknown[] | Record<string, string>;
  results: number;
  paging?: { current: number; total: number };
  response: T[];
}

export interface AfTeamRef {
  id: number;
  name: string;
  logo?: string | null;
  winner?: boolean | null;
}

export interface AfFixture {
  fixture: {
    id: number;
    referee: string | null;
    timezone: string;
    date: string;
    timestamp: number;
    venue: { id: number | null; name: string | null; city: string | null };
    status: { long: string; short: string; elapsed: number | null; extra?: number | null };
  };
  league: {
    id: number;
    name: string;
    country: string;
    logo?: string | null;
    flag?: string | null;
    season: number;
    round: string | null;
  };
  teams: { home: AfTeamRef; away: AfTeamRef };
  goals: { home: number | null; away: number | null };
  score: {
    halftime: { home: number | null; away: number | null };
    fulltime: { home: number | null; away: number | null };
    extratime: { home: number | null; away: number | null };
    penalty: { home: number | null; away: number | null };
  };
  events?: AfEvent[];
  lineups?: AfLineup[];
  statistics?: AfTeamStatistics[];
}

export interface AfEvent {
  time: { elapsed: number; extra: number | null };
  team: { id: number; name: string };
  player: { id: number | null; name: string | null };
  assist: { id: number | null; name: string | null };
  type: string;
  detail: string;
  comments: string | null;
}

export interface AfLineupPlayer {
  player: {
    id: number;
    name: string;
    number: number | null;
    pos: string | null;
    grid: string | null;
  };
}

export interface AfKitColors {
  primary: string | null;
  number: string | null;
  border: string | null;
}

export interface AfLineup {
  team: {
    id: number;
    name: string;
    logo?: string | null;
    /** Couleurs de maillot du match (hex sans « # »), si fournies. */
    colors?: { player?: AfKitColors | null; goalkeeper?: AfKitColors | null } | null;
  };
  coach: { id: number | null; name: string | null; photo?: string | null };
  formation: string | null;
  startXI: AfLineupPlayer[];
  substitutes: AfLineupPlayer[];
}

export interface AfTeamStatistics {
  team: { id: number; name: string };
  statistics: { type: string; value: number | string | null }[];
}

export interface AfCoverage {
  fixtures: {
    events: boolean;
    lineups: boolean;
    statistics_fixtures: boolean;
    statistics_players: boolean;
  };
  standings: boolean;
  players: boolean;
  top_scorers: boolean;
  top_assists: boolean;
  top_cards: boolean;
  injuries: boolean;
  predictions: boolean;
  odds: boolean;
}

export interface AfLeague {
  league: { id: number; name: string; type: 'League' | 'Cup'; logo?: string | null };
  country: { name: string; code: string | null; flag?: string | null };
  seasons: { year: number; start: string; end: string; current: boolean; coverage: AfCoverage }[];
}

export interface AfStanding {
  league: {
    id: number;
    season: number;
    standings: {
      rank: number;
      team: AfTeamRef;
      points: number;
      goalsDiff: number;
      group: string | null;
      form: string | null;
      description: string | null;
      all: {
        played: number;
        win: number;
        draw: number;
        lose: number;
        goals: { for: number; against: number };
      };
    }[][];
  };
}
