import type { GoalEvent, Match, MatchEvent, MatchSnapshot } from '../src';
import { makeProvenance } from '../src';

const prov = makeProvenance('api-football', 'x', '2026-11-29T18:00:00.000Z');

export function team(id: string, name = id) {
  return { id, name, shortName: name, code: null, logoUrl: null, color: null };
}

export function match(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    competition: {
      id: 'c1',
      name: 'League',
      type: 'league',
      gender: 'men',
      country: { code: 'FR', name: 'France' },
      logoUrl: null,
      tier: 1,
    },
    season: null,
    round: null,
    kickoff: '2026-11-29T20:00:00.000Z',
    status: 'scheduled',
    clock: null,
    home: team('h', 'Home'),
    away: team('a', 'Away'),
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
    provenance: prov,
    updatedAt: '2026-11-29T18:00:00.000Z',
    ...overrides,
  };
}

export function live(home: number, away: number, overrides: Partial<Match> = {}): Match {
  return match({
    status: 'first_half',
    clock: { elapsed: 10, extra: null, measuredAt: '2026-11-29T20:10:00.000Z' },
    score: {
      current: { home, away },
      halftime: null,
      fulltime: null,
      extraTime: null,
      penalties: null,
    },
    ...overrides,
  });
}

export function goal(id: string, side: 'home' | 'away', extra: Partial<GoalEvent> = {}): GoalEvent {
  return {
    id,
    type: 'goal',
    kind: 'normal',
    minute: 10,
    extraMinute: null,
    side,
    player: { id: `p-${id}`, name: `Scorer ${id}`, photoUrl: null },
    assist: null,
    scoreAfter: null,
    cancelled: false,
    provenance: prov,
    ...extra,
  };
}

export function snap(m: Match, events: MatchEvent[] = [], hasLineups = false): MatchSnapshot {
  return { match: m, events, hasLineups };
}
