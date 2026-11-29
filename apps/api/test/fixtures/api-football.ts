/**
 * Charges utiles SYNTHÉTIQUES conformes au schéma documenté d'API-Football v3.
 * Elles ne proviennent pas de l'API réelle (aucune clé disponible) : elles servent à tester le
 * mapping de manière déterministe. Les équipes et joueurs sont fictifs.
 */
import type { AfFixture } from '../../src/providers/api-football/types';

export function afFixture(overrides: Partial<AfFixture> = {}): AfFixture {
  return {
    fixture: {
      id: 1001,
      referee: 'R. Arbitre',
      timezone: 'UTC',
      date: '2026-11-29T20:00:00+00:00',
      timestamp: 1795982400,
      venue: { id: 55, name: 'Stade Fictif', city: 'Villefictive' },
      status: { long: 'Second Half', short: '2H', elapsed: 67, extra: null },
    },
    league: {
      id: 61,
      name: 'Ligue Test',
      country: 'France',
      season: 2026,
      round: 'Regular Season - 14',
    },
    teams: {
      home: { id: 10, name: 'Alpha FC', winner: null },
      away: { id: 20, name: 'Beta SC', winner: null },
    },
    goals: { home: 2, away: 1 },
    score: {
      halftime: { home: 1, away: 0 },
      fulltime: { home: null, away: null },
      extratime: { home: null, away: null },
      penalty: { home: null, away: null },
    },
    events: [
      {
        time: { elapsed: 12, extra: null },
        team: { id: 10, name: 'Alpha FC' },
        player: { id: 1, name: 'A. Buteur' },
        assist: { id: 2, name: 'B. Passeur' },
        type: 'Goal',
        detail: 'Normal Goal',
        comments: null,
      },
      {
        time: { elapsed: 30, extra: null },
        team: { id: 20, name: 'Beta SC' },
        player: { id: 21, name: 'C. Joueur' },
        assist: { id: null, name: null },
        type: 'Card',
        detail: 'Yellow Card',
        comments: 'Foul',
      },
      {
        time: { elapsed: 50, extra: null },
        team: { id: 20, name: 'Beta SC' },
        player: { id: 22, name: 'D. Avant' },
        assist: { id: null, name: null },
        type: 'Goal',
        detail: 'Penalty',
        comments: null,
      },
      {
        time: { elapsed: 55, extra: null },
        team: { id: 10, name: 'Alpha FC' },
        player: { id: 3, name: 'E. Milieu' },
        assist: { id: null, name: null },
        type: 'Goal',
        detail: 'Normal Goal',
        comments: null,
      },
      {
        time: { elapsed: 57, extra: null },
        team: { id: 10, name: 'Alpha FC' },
        player: { id: 3, name: 'E. Milieu' },
        assist: { id: null, name: null },
        type: 'Var',
        detail: 'Goal cancelled',
        comments: null,
      },
      {
        time: { elapsed: 60, extra: null },
        team: { id: 10, name: 'Alpha FC' },
        player: { id: 4, name: 'F. Sortant' },
        assist: { id: 5, name: 'G. Entrant' },
        type: 'subst',
        detail: 'Substitution 1',
        comments: null,
      },
      {
        time: { elapsed: 63, extra: null },
        team: { id: 20, name: 'Beta SC' },
        player: { id: 23, name: 'H. Défenseur' },
        assist: { id: null, name: null },
        type: 'Card',
        detail: 'Red card',
        comments: null,
      },
      {
        time: { elapsed: 65, extra: null },
        team: { id: 10, name: 'Alpha FC' },
        player: { id: 1, name: 'A. Buteur' },
        assist: { id: null, name: null },
        type: 'Goal',
        detail: 'Normal Goal',
        comments: null,
      },
      {
        time: { elapsed: 66, extra: null },
        team: { id: 20, name: 'Beta SC' },
        player: { id: 24, name: 'I. Tireur' },
        assist: { id: null, name: null },
        type: 'Goal',
        detail: 'Missed Penalty',
        comments: null,
      },
    ],
    lineups: [
      {
        team: { id: 10, name: 'Alpha FC' },
        coach: { id: 900, name: 'Coach Alpha' },
        formation: '4-3-3',
        startXI: [
          { player: { id: 1, name: 'A. Buteur', number: 9, pos: 'F', grid: '4:2' } },
          { player: { id: 6, name: 'J. Gardien', number: 1, pos: 'G', grid: '1:1' } },
        ],
        substitutes: [{ player: { id: 5, name: 'G. Entrant', number: 14, pos: 'M', grid: null } }],
      },
      {
        team: { id: 20, name: 'Beta SC' },
        coach: { id: null, name: null },
        formation: null,
        startXI: [{ player: { id: 22, name: 'D. Avant', number: 10, pos: 'F', grid: null } }],
        substitutes: [],
      },
    ],
    statistics: [
      {
        team: { id: 10, name: 'Alpha FC' },
        statistics: [
          { type: 'Ball Possession', value: '58%' },
          { type: 'Shots on Goal', value: 6 },
          { type: 'expected_goals', value: '1.84' },
          { type: 'Passes %', value: '86%' },
          { type: 'Offsides', value: null },
          { type: 'Unknown Stat', value: 3 },
        ],
      },
      {
        team: { id: 20, name: 'Beta SC' },
        statistics: [
          { type: 'Ball Possession', value: '42%' },
          { type: 'Shots on Goal', value: 2 },
          { type: 'expected_goals', value: '0.91' },
          { type: 'Passes %', value: '79%' },
          { type: 'Offsides', value: null },
          { type: 'Unknown Stat', value: 1 },
        ],
      },
    ],
    ...overrides,
  };
}
