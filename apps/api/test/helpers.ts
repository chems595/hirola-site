import { makeProvenance, type Match, type MatchEvent } from '@pf/domain';
import type { FootballDataProvider, MatchDetailPayload } from '../src/providers/types';

/** Fournisseur scriptable pour les tests du moteur (état modifiable entre deux ticks). */
export class ScriptedProvider implements FootballDataProvider {
  readonly id = 'api-football' as const;
  readonly environment = 'live' as const;
  matches = new Map<string, MatchDetailPayload>();
  failing = false;
  calls: string[] = [];

  set(match: Match, events: MatchEvent[] = [], lineups = false): void {
    this.matches.set(match.id, {
      match,
      events,
      statistics: null,
      lineups: lineups
        ? {
            matchId: match.id,
            kind: 'confirmed',
            home: {
              team: match.home,
              formation: '4-4-2',
              coach: null,
              starters: [],
              substitutes: [],
            },
            away: {
              team: match.away,
              formation: '4-4-2',
              coach: null,
              starters: [],
              substitutes: [],
            },
            provenance: match.provenance,
          }
        : null,
    });
  }

  private guard(name: string): void {
    this.calls.push(name);
    if (this.failing) throw new Error('provider down');
  }

  async listCompetitions() {
    this.guard('competitions');
    return [];
  }
  async getMatchesByUtcDate(date: string) {
    this.guard(`day:${date}`);
    return [...this.matches.values()].map((d) => d.match).filter((m) => m.kickoff.startsWith(date));
  }
  async getLiveMatches() {
    this.guard('live');
    return [...this.matches.values()]
      .map((d) => d.match)
      .filter((m) => ['first_half', 'second_half', 'halftime'].includes(m.status));
  }
  async getMatchDetails(ids: readonly string[]) {
    this.guard(`details:${ids.length}`);
    return ids.flatMap((id) =>
      this.matches.get(id) ? [structuredClone(this.matches.get(id)!)] : [],
    );
  }
  async getStandings() {
    return null;
  }
  async getTopScorers() {
    return null;
  }
  async getCompetitionMatches() {
    return [];
  }
  async getTeam() {
    return null;
  }
  async getTeamSquad() {
    return null;
  }
  async getTeamMatches() {
    return [];
  }
  async getTeamTransfers() {
    return null;
  }
  async getPlayer() {
    return null;
  }
  async getHeadToHead() {
    return [];
  }
  async search() {
    return { teams: [], competitions: [], players: [] };
  }
  health() {
    return { healthy: !this.failing, quotaRemainingToday: 1000, budgetHealth: 1 };
  }
}

export function baseMatch(over: Partial<Match> = {}): Match {
  const at = '2026-11-29T19:00:00.000Z';
  return {
    id: 'm_af_1',
    competition: {
      id: 'c_af_61',
      name: 'Ligue Test',
      type: 'league',
      gender: 'men',
      country: { code: 'FR', name: 'France' },
      logoUrl: null,
      tier: 1,
    },
    season: null,
    round: 'J14',
    kickoff: '2026-11-29T20:00:00.000Z',
    status: 'scheduled',
    clock: null,
    home: {
      id: 't_af_10',
      name: 'Alpha FC',
      shortName: 'Alpha',
      code: 'ALP',
      logoUrl: null,
      color: null,
    },
    away: {
      id: 't_af_20',
      name: 'Beta SC',
      shortName: 'Beta',
      code: 'BET',
      logoUrl: null,
      color: null,
    },
    score: {
      current: { home: null, away: null },
      halftime: null,
      fulltime: null,
      extraTime: null,
      penalties: null,
    },
    winner: null,
    venue: null,
    referee: null,
    redCards: { home: 0, away: 0 },
    hasLineups: false,
    externalIds: { 'api-football': '1' },
    provenance: makeProvenance('api-football', '1', at),
    updatedAt: at,
    ...over,
  };
}

export const silentLog = { info: () => {}, warn: () => {}, error: () => {} };
