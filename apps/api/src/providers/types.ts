/**
 * Contrat d'un adaptateur fournisseur. Tout fournisseur (API-Football, Sportmonks, Sportradar…)
 * implémente cette interface et ne produit QUE des types du domaine unifié.
 * Changer de fournisseur = écrire un nouvel adaptateur ; rien d'autre ne change.
 */
import type {
  Competition,
  CoverageFlags,
  DataEnvironment,
  Match,
  MatchEvent,
  MatchLineups,
  MatchStatistics,
  Player,
  ProviderId,
  Standings,
  Team,
  TopScorerRow,
  Transfer,
} from '@pf/domain';

export interface MatchDetailPayload {
  match: Match;
  events: MatchEvent[];
  statistics: MatchStatistics | null;
  lineups: MatchLineups | null;
}

export interface CompetitionWithCoverage {
  competition: Competition;
  coverage: CoverageFlags | null;
}

export interface ProviderHealth {
  healthy: boolean;
  quotaRemainingToday: number | null;
  budgetHealth: number | null;
}

export interface FootballDataProvider {
  readonly id: ProviderId;
  /** `demo` ⇒ les réponses de l'API portent `environment: "demo"` et l'app affiche un bandeau. */
  readonly environment: DataEnvironment;

  listCompetitions(): Promise<CompetitionWithCoverage[]>;
  /** Matchs dont le coup d'envoi tombe dans la journée UTC `YYYY-MM-DD`. */
  getMatchesByUtcDate(date: string): Promise<Match[]>;
  /** Tous les matchs en cours (un seul appel chez la plupart des fournisseurs). */
  getLiveMatches(): Promise<Match[]>;
  /** Détails (événements, stats, compositions) — par lots pour économiser le quota. */
  getMatchDetails(matchIds: readonly string[]): Promise<MatchDetailPayload[]>;

  getStandings(competitionId: string): Promise<Standings | null>;
  getTopScorers(competitionId: string): Promise<TopScorerRow[] | null>;
  getCompetitionMatches(
    competitionId: string,
    range: { from: string; to: string },
  ): Promise<Match[]>;
  getTeam(teamId: string): Promise<Team | null>;
  getTeamSquad(teamId: string): Promise<Player[] | null>;
  getTeamMatches(teamId: string, range: { from: string; to: string }): Promise<Match[]>;
  getTeamTransfers(teamId: string): Promise<Transfer[] | null>;
  getPlayer(playerId: string): Promise<Player | null>;
  getHeadToHead(teamA: string, teamB: string, limit: number): Promise<Match[]>;
  search(query: string): Promise<{ teams: Team[]; competitions: Competition[]; players: Player[] }>;

  health(): ProviderHealth;
}
