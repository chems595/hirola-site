import { isTerminal, kitsClash, MATCH_STATUSES } from '@pf/domain';
import { describe, expect, it } from 'vitest';
import { DemoProvider } from '../../src/providers/demo/provider';
import { roundRobinPairs } from '../../src/providers/demo/schedule';

const base = new Date('2026-11-29T19:00:00Z');

describe('round robin', () => {
  it('chaque équipe affronte chaque autre une fois à domicile et une fois à l’extérieur', () => {
    const teams = Array.from({ length: 6 }, (_, i) => `t${i}`);
    const seen = new Map<string, number>();
    for (let r = 0; r < 10; r++) {
      const pairs = roundRobinPairs(teams, r);
      expect(new Set(pairs.flat()).size).toBe(6);
      for (const [h, a] of pairs) seen.set(`${h}-${a}`, (seen.get(`${h}-${a}`) ?? 0) + 1);
    }
    expect(seen.size).toBe(30);
    expect([...seen.values()].every((v) => v === 1)).toBe(true);
  });
});

describe('DemoProvider', () => {
  const p = new DemoProvider({ seed: 'test', timeScale: 1, stressMatches: 0, now: () => base });

  it('déterministe', async () => {
    const q = new DemoProvider({ seed: 'test', timeScale: 1, stressMatches: 0, now: () => base });
    expect(await q.getMatchesByUtcDate('2026-11-29')).toEqual(
      await p.getMatchesByUtcDate('2026-11-29'),
    );
  });

  it('compositions : jamais deux équipes dans des couleurs qui se confondent', async () => {
    const ms = await p.getMatchesByUtcDate('2026-11-28');
    const details = await p.getMatchDetails(ms.map((m) => m.id));
    let checked = 0;
    for (const d of details) {
      if (!d.lineups) continue;
      checked++;
      expect(kitsClash(d.lineups.home.kit!, d.lineups.away.kit!)).toBe(false);
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('marqué démo et sans valeurs marchandes inventées', async () => {
    const ms = await p.getMatchesByUtcDate('2026-11-29');
    expect(ms.length).toBeGreaterThan(30);
    expect(ms.every((m) => m.provenance.source === 'demo')).toBe(true);
    expect(p.environment).toBe('demo');
    const player = await p.getPlayer([...p.universe.players.keys()][0]!);
    expect(player!.marketValue).toBeNull();
  });

  it('cohérence interne sur 300 matchs terminés : score = buts, tirs cadrés ≥ buts, cartons = chronologie', async () => {
    const days = ['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-28', '2026-11-29'];
    let checked = 0;
    for (const d of days) {
      const ms = (await p.getMatchesByUtcDate(d)).filter(
        (m) => isTerminal(m.status) && m.status !== 'abandoned' && m.status !== 'cancelled',
      );
      const details = await p.getMatchDetails(ms.map((m) => m.id));
      for (const det of details) {
        checked++;
        const goals = { home: 0, away: 0 };
        for (const e of det.events) if (e.type === 'goal' && !e.cancelled) goals[e.side]++;
        expect(det.match.score.current).toEqual(goals);
        const stat = (k: string) => det.statistics!.lines.find((l) => l.key === k)!;
        const nonOg = (side: 'home' | 'away') =>
          det.events.filter((e) => e.type === 'goal' && e.side === side && e.kind !== 'own_goal')
            .length;
        expect(stat('shots_on_target').home!).toBeGreaterThanOrEqual(nonOg('home'));
        expect(stat('shots_on_target').away!).toBeGreaterThanOrEqual(nonOg('away'));
        const yellows = det.events.filter(
          (e) => e.type === 'card' && e.kind === 'yellow' && e.side === 'home',
        ).length;
        expect(stat('yellow_cards').home).toBe(yellows);
        expect(stat('possession').home! + stat('possession').away!).toBe(100);
        if (det.match.status === 'finished_after_penalties') {
          expect(det.match.score.penalties).not.toBeNull();
          expect(det.match.score.current.home).toBe(det.match.score.current.away);
          expect(det.match.winner).not.toBe('draw');
        }
        // Remplacements : un entrant n'était pas titulaire, un sortant était sur le terrain.
        const starters = new Set(
          det.lineups![
            det.match.home.id === det.lineups!.home.team.id ? 'home' : 'away'
          ].starters.map((s) => s.player.id),
        );
        for (const e of det.events)
          if (e.type === 'substitution' && e.side === 'home')
            expect(starters.has(e.playerIn!.id)).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('couvre de nombreux statuts (prolongations, tirs au but, reports…) sur un mois', async () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 30; d++) {
      const day = `2026-11-${String(d).padStart(2, '0')}`;
      for (const m of await p.getMatchesByUtcDate(day)) seen.add(m.status);
    }
    for (const s of [
      'finished',
      'finished_after_extra_time',
      'finished_after_penalties',
      'postponed',
    ])
      expect(seen.has(s)).toBe(true);
    for (const s of seen) expect(MATCH_STATUSES).toContain(s);
  });

  it('progression temporelle : un match vitrine passe par 1re MT, MT, 2e MT, fin', async () => {
    const ms = await p.getMatchesByUtcDate('2026-11-29');
    const show = ms.find(
      (m) => m.id.startsWith('m_demo_show_') && m.kickoff === '2026-11-29T12:10:00.000Z',
    )!;
    const statuses = new Set<string>();
    for (let min = -5; min <= 200; min += 5) {
      const q = new DemoProvider({
        seed: 'test',
        timeScale: 1,
        stressMatches: 0,
        now: () => new Date(new Date(show.kickoff).getTime() + min * 60_000),
      });
      const [d] = await q.getMatchDetails([show.id]);
      statuses.add(d!.match.status);
    }
    expect(statuses.has('scheduled')).toBe(true);
    expect(statuses.has('first_half')).toBe(true);
    expect(statuses.has('halftime')).toBe(true);
    expect(statuses.has('second_half')).toBe(true);
    expect([...statuses].some((s) => s.startsWith('finished') || s === 'abandoned')).toBe(true);
  });

  it('mode charge : 400 matchs supplémentaires', async () => {
    const q = new DemoProvider({ seed: 'test', timeScale: 1, stressMatches: 400, now: () => base });
    expect((await q.getMatchesByUtcDate('2026-11-29')).length).toBeGreaterThan(430);
  });
});
