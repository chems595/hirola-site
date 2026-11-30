/**
 * Schéma (partiel) de l'API football-data.org v4, limité aux champs utilisés.
 * Documentation : https://docs.football-data.org/general/v4/
 * Les champs « deep data » (buts, cartons, compositions) peuvent être absents selon l'offre.
 */
export interface FdArea {
  id: number;
  name: string;
  code: string | null;
}

export interface FdTeamRef {
  id: number | null;
  name: string | null;
  shortName?: string | null;
  tla?: string | null;
  crest?: string | null;
}

export interface FdSeason {
  id: number;
  startDate: string | null;
  endDate: string | null;
  currentMatchday: number | null;
}

export interface FdCompetition {
  id: number;
  area: FdArea;
  name: string;
  code: string;
  type: 'LEAGUE' | 'CUP' | 'PLAYOFFS' | 'LEAGUE_CUP' | string;
  emblem: string | null;
  currentSeason: FdSeason | null;
}

export interface FdScorePair {
  home: number | null;
  away: number | null;
}

export interface FdPersonRef {
  id: number | null;
  name: string | null;
}

export interface FdGoal {
  minute: number | null;
  injuryTime: number | null;
  type: 'REGULAR' | 'OWN' | 'PENALTY' | string;
  team: { id: number | null };
  scorer: FdPersonRef | null;
  assist: FdPersonRef | null;
  score: FdScorePair | null;
}

export interface FdBooking {
  minute: number | null;
  team: { id: number | null };
  player: FdPersonRef | null;
  card: 'YELLOW' | 'YELLOW_RED' | 'RED' | string;
}

export interface FdSubstitution {
  minute: number | null;
  team: { id: number | null };
  playerOut: FdPersonRef | null;
  playerIn: FdPersonRef | null;
}

export interface FdLineupPlayer {
  id: number | null;
  name: string | null;
  position: string | null;
  shirtNumber: number | null;
}

export interface FdMatchTeam extends FdTeamRef {
  formation?: string | null;
  coach?: FdPersonRef | null;
  lineup?: FdLineupPlayer[] | null;
  bench?: FdLineupPlayer[] | null;
}

export interface FdMatch {
  id: number;
  utcDate: string;
  status: string;
  minute?: number | string | null;
  injuryTime?: number | null;
  venue?: string | null;
  matchday: number | null;
  stage: string | null;
  group: string | null;
  lastUpdated?: string;
  competition: { id: number; name: string; code: string; type: string; emblem: string | null };
  area?: FdArea;
  season: FdSeason;
  homeTeam: FdMatchTeam;
  awayTeam: FdMatchTeam;
  score: {
    winner: 'HOME_TEAM' | 'AWAY_TEAM' | 'DRAW' | null;
    duration: 'REGULAR' | 'EXTRA_TIME' | 'PENALTY_SHOOTOUT' | string;
    fullTime: FdScorePair;
    halfTime: FdScorePair;
    regularTime?: FdScorePair | null;
    extraTime?: FdScorePair | null;
    penalties?: FdScorePair | null;
  };
  referees?: { id: number; name: string; type: string }[];
  goals?: FdGoal[] | null;
  bookings?: FdBooking[] | null;
  substitutions?: FdSubstitution[] | null;
}

export interface FdStandingRow {
  position: number;
  team: FdTeamRef;
  playedGames: number;
  form: string | null;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
}

export interface FdStandings {
  competition: { id: number; name: string; code: string };
  season: FdSeason;
  standings: {
    stage: string;
    type: 'TOTAL' | 'HOME' | 'AWAY' | string;
    group: string | null;
    table: FdStandingRow[];
  }[];
}

export interface FdPerson {
  id: number;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  dateOfBirth?: string | null;
  nationality?: string | null;
  position?: string | null;
  section?: string | null;
  shirtNumber?: number | null;
  currentTeam?: (FdTeamRef & { clubColors?: string | null; area?: FdArea }) | null;
}

export interface FdScorer {
  player: FdPerson;
  team: FdTeamRef;
  playedMatches: number | null;
  goals: number | null;
  assists: number | null;
  penalties: number | null;
}

export interface FdTeam extends FdTeamRef {
  area?: FdArea;
  founded?: number | null;
  clubColors?: string | null;
  venue?: string | null;
  coach?: { id: number | null; name: string | null } | null;
  squad?: FdPerson[];
}
