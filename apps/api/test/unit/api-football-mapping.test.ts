import { describe, expect, it } from 'vitest';
import {
  configureProviderImages,
  mapKit,
  ids,
  mapCoverage,
  mapEvents,
  mapFixture,
  mapLineups,
  mapStatistics,
  mapStatus,
} from '../../src/providers/api-football/mapping';
import { afFixture } from '../fixtures/api-football';

const at = new Date('2026-11-29T21:10:00Z');

describe('API-Football mapping', () => {
  it('traduit les 19 statuts documentés, inconnu ⇒ unknown', () => {
    const expected: Record<string, string> = {
      TBD: 'time_tbd',
      NS: 'scheduled',
      '1H': 'first_half',
      HT: 'halftime',
      '2H': 'second_half',
      ET: 'extra_time',
      BT: 'extra_time_break',
      P: 'penalty_shootout',
      SUSP: 'suspended',
      INT: 'interrupted',
      FT: 'finished',
      AET: 'finished_after_extra_time',
      PEN: 'finished_after_penalties',
      PST: 'postponed',
      CANC: 'cancelled',
      ABD: 'abandoned',
      AWD: 'awarded',
      WO: 'walkover',
      LIVE: 'live_unknown_phase',
    };
    for (const [k, v] of Object.entries(expected)) expect(mapStatus(k)).toBe(v);
    expect(mapStatus('XYZ')).toBe('unknown');
  });

  it('mappe un match en cours avec provenance et identifiants', () => {
    const m = mapFixture(afFixture(), at);
    expect(m.id).toBe('m_af_1001');
    expect(m.status).toBe('second_half');
    expect(m.clock).toEqual({ elapsed: 67, extra: null, measuredAt: at.toISOString() });
    expect(m.score.current).toEqual({ home: 2, away: 1 });
    expect(m.redCards).toEqual({ home: 0, away: 1 });
    expect(m.provenance).toMatchObject({
      source: 'api-football',
      externalId: '1001',
      reliability: 'provider',
    });
    expect(m.competition.logoUrl).toBeNull(); // logos non licenciés
    expect(ids.external(m.id)).toBe('1001');
  });

  it('match non commencé : score null (jamais 0-0 inventé)', () => {
    const f = afFixture({ goals: { home: null, away: null } });
    f.fixture.status = { long: 'Not Started', short: 'NS', elapsed: null };
    const m = mapFixture(f, at);
    expect(m.score.current).toEqual({ home: null, away: null });
    expect(m.clock).toBeNull();
  });

  it('événements : buts, VAR, cartons, remplacements, penalty manqué', () => {
    const ev = mapEvents(afFixture(), at);
    const goals = ev.filter((e) => e.type === 'goal');
    expect(goals).toHaveLength(4);
    const cancelled = goals.find((g) => g.type === 'goal' && g.cancelled);
    expect(cancelled?.minute).toBe(55);
    const pen = goals.find((g) => g.type === 'goal' && g.kind === 'penalty');
    expect(pen?.side).toBe('away');
    // Score reconstruit cohérent avec le score officiel 2-1
    const last = goals.filter((g) => g.type === 'goal' && !g.cancelled).at(-1);
    expect(last?.type === 'goal' && last.scoreAfter).toEqual({ home: 2, away: 1 });
    const red = ev.find((e) => e.type === 'card' && e.kind === 'red');
    expect(red?.side).toBe('away');
    const sub = ev.find((e) => e.type === 'substitution');
    expect(sub?.type === 'substitution' && [sub.playerOut?.name, sub.playerIn?.name]).toEqual([
      'F. Sortant',
      'G. Entrant',
    ]);
    expect(ev.some((e) => e.type === 'missed_penalty')).toBe(true);
    expect(
      ev.find((e) => e.type === 'var')?.type === 'var' &&
        (ev.find((e) => e.type === 'var') as { decision: string }).decision,
    ).toBe('goal_cancelled');
  });

  it('identifiants d’événements stables entre deux appels', () => {
    expect(mapEvents(afFixture(), at).map((e) => e.id)).toEqual(
      mapEvents(afFixture(), new Date()).map((e) => e.id),
    );
  });

  it('score incohérent ⇒ scoreAfter null (pas de reconstruction hasardeuse)', () => {
    const ev = mapEvents(afFixture({ goals: { home: 3, away: 1 } }), at);
    expect(
      ev.filter((e) => e.type === 'goal').every((g) => g.type === 'goal' && g.scoreAfter === null),
    ).toBe(true);
  });

  it('statistiques : seules les valeurs fournies, pourcentages et décimaux parsés', () => {
    const s = mapStatistics(afFixture(), afFixture().statistics, at)!;
    const keys = s.lines.map((l) => l.key);
    expect(keys).toEqual(['possession', 'shots_on_target', 'expected_goals', 'pass_accuracy']);
    expect(s.lines.find((l) => l.key === 'possession')).toMatchObject({
      home: 58,
      away: 42,
      unit: 'percent',
    });
    expect(s.lines.find((l) => l.key === 'expected_goals')).toMatchObject({
      home: 1.84,
      away: 0.91,
    });
    expect(mapStatistics(afFixture(), [], at)).toBeNull();
  });

  it('compositions : grille seulement si fournie, entraîneur absent ⇒ null', () => {
    const l = mapLineups(afFixture(), afFixture().lineups, at)!;
    expect(l.home.formation).toBe('4-3-3');
    expect(l.home.starters[0]!.grid).toEqual({ row: 4, col: 2 });
    expect(l.away.starters[0]!.grid).toBeNull();
    expect(l.away.coach).toBeNull();
    expect(l.home.substitutes[0]!.grid).toBeNull();
    expect(mapLineups(afFixture(), [], at)).toBeNull();
  });

  it('couverture : flags par saison', () => {
    const c = mapCoverage({
      fixtures: {
        events: true,
        lineups: false,
        statistics_fixtures: true,
        statistics_players: false,
      },
      standings: true,
      players: true,
      top_scorers: false,
      top_assists: false,
      top_cards: false,
      injuries: false,
      predictions: true,
      odds: true,
    });
    expect(c).toMatchObject({
      events: true,
      liveScores: true,
      lineups: false,
      standings: true,
      topScorers: false,
      transfers: false,
    });
    expect(mapCoverage(null)).toBeNull();
  });
});

describe('Absence de paris (gate G14)', () => {
  it('aucun champ de cote ne traverse le mapping, même si le fournisseur en renvoie', () => {
    const f = {
      ...afFixture(),
      odds: [{ bookmaker: 'X', values: [{ value: 'Home', odd: '1.80' }] }],
      predictions: { winner: 'Home' },
    } as unknown as ReturnType<typeof afFixture>;
    const json = JSON.stringify([
      mapFixture(f, at),
      mapEvents(f, at),
      mapStatistics(f, f.statistics, at),
      mapLineups(f, f.lineups, at),
    ]);
    expect(json).not.toMatch(/odd|bookmaker|prediction/i);
  });
});

describe('maillots et images', () => {
  it('couleurs de maillot fournies ⇒ kit ; invalides ⇒ null', () => {
    expect(mapKit({ primary: '1d3a8a', number: 'ffffff', border: 'ffd200' })).toEqual({
      primary: '#1d3a8a',
      secondary: '#ffd200',
      number: '#ffffff',
      pattern: 'plain',
    });
    expect(mapKit({ primary: 'not-hex', number: null, border: null })).toBeNull();
    expect(mapKit(null)).toBeNull();
  });

  it('images du fournisseur désactivées par défaut, activables pour un usage privé', () => {
    expect(mapFixture(afFixture(), at).home.logoUrl).toBeNull();
    configureProviderImages(true);
    try {
      expect(mapFixture(afFixture(), at).home.logoUrl).toBe(
        'https://media.api-sports.io/football/teams/10.png',
      );
      const goal = mapEvents(afFixture(), at).find((e) => e.type === 'goal');
      expect(goal?.type === 'goal' && goal.player?.photoUrl).toBe(
        'https://media.api-sports.io/football/players/1.png',
      );
    } finally {
      configureProviderImages(false);
    }
  });
});
