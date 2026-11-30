import { describe, expect, it } from 'vitest';
import {
  FREE_PLAN_INTERVALS,
  planSync,
  slowdownFor,
  type PlannerMatch,
} from '../../src/sync/planner';

const now = new Date('2026-11-29T20:30:00Z');
const m = (o: Partial<PlannerMatch>): PlannerMatch => ({
  id: 'm',
  status: 'scheduled',
  kickoff: '2026-11-29T22:00:00Z',
  lastSyncedAt: '2026-11-29T20:29:00Z',
  detailSyncedAt: null,
  hasLineups: false,
  terminalSince: null,
  ...o,
});
const fresh = {
  lastLiveFetchAt: '2026-11-29T20:29:59Z',
  lastDayFetchAt: {
    '2026-11-29': '2026-11-29T20:29:00Z',
    '2026-11-28': '2026-11-29T20:29:00Z',
    '2026-11-30': '2026-11-29T20:29:00Z',
    '2026-12-01': '2026-11-29T20:00:00Z',
    '2026-12-02': '2026-11-29T20:00:00Z',
    '2026-12-03': '2026-11-29T20:00:00Z',
    '2026-12-04': '2026-11-29T20:00:00Z',
    '2026-12-05': '2026-11-29T20:00:00Z',
  },
};

describe('planSync', () => {
  it('offre gratuite : uniquement la veille, le jour même et le lendemain', () => {
    const empty = { lastLiveFetchAt: null, lastDayFetchAt: {} };
    expect(planSync(now, [], empty, 1, FREE_PLAN_INTERVALS).fetchDays.sort()).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
    ]);
    expect(planSync(now, [], empty, 1).fetchDays).toHaveLength(8); // veille → J+6
  });

  it('aucun match en direct ni imminent ⇒ pas d’appel live', () => {
    expect(planSync(now, [m({})], fresh, 1).fetchLive).toBe(false);
  });

  it('match en direct ⇒ appel live dès que l’intervalle est écoulé', () => {
    const p = planSync(
      now,
      [m({ status: 'first_half', kickoff: '2026-11-29T20:00:00Z' })],
      { ...fresh, lastLiveFetchAt: '2026-11-29T20:29:40Z' },
      1,
    );
    expect(p.fetchLive).toBe(true);
    expect(p.detailIds).toEqual(['m']);
  });

  it('coup d’envoi dépassé mais statut toujours « programmé » ⇒ surveillance live', () => {
    const p = planSync(
      now,
      [m({ kickoff: '2026-11-29T20:20:00Z' })],
      { ...fresh, lastLiveFetchAt: null },
      1,
    );
    expect(p.fetchLive).toBe(true);
  });

  it('compositions recherchées dans l’heure précédant le match', () => {
    expect(planSync(now, [m({ kickoff: '2026-11-29T21:15:00Z' })], fresh, 1).detailIds).toEqual([
      'm',
    ]);
    expect(
      planSync(now, [m({ kickoff: '2026-11-29T21:15:00Z', hasLineups: true })], fresh, 1).detailIds,
    ).toEqual([]);
  });

  it('réconciliation après la fin puis finalisation', () => {
    const ended = m({
      status: 'finished',
      kickoff: '2026-11-29T18:00:00Z',
      terminalSince: '2026-11-29T19:55:00Z',
      detailSyncedAt: '2026-11-29T20:00:00Z',
    });
    expect(planSync(now, [ended], fresh, 1).detailIds).toEqual(['m']);
    const later = new Date('2026-11-29T21:40:00Z');
    const p = planSync(later, [{ ...ended, detailSyncedAt: '2026-11-29T21:00:00Z' }], fresh, 1);
    expect(p.finalizeIds).toEqual(['m']);
  });

  it('jamais finalisé sans détail postérieur à la fin', () => {
    const p = planSync(
      new Date('2026-11-30T03:00:00Z'),
      [
        m({
          status: 'finished',
          kickoff: '2026-11-29T18:00:00Z',
          terminalSince: '2026-11-29T23:00:00Z',
          detailSyncedAt: '2026-11-29T19:00:00Z',
        }),
      ],
      fresh,
      1,
    );
    expect(p.finalizeIds).toEqual([]);
    expect(p.detailIds).toEqual(['m']);
  });

  it('budget en tension ⇒ intervalles allongés', () => {
    expect(slowdownFor(1.2)).toBe(1);
    expect(slowdownFor(0.6)).toBe(2);
    expect(slowdownFor(0.1)).toBe(8);
    const live = [m({ status: 'second_half', kickoff: '2026-11-29T19:30:00Z' })];
    const st = { ...fresh, lastLiveFetchAt: '2026-11-29T20:29:40Z' };
    expect(planSync(now, live, st, 1).fetchLive).toBe(true);
    expect(planSync(now, live, st, 0.6).fetchLive).toBe(false);
  });

  it('planifie les journées dues uniquement', () => {
    const p = planSync(now, [], { lastLiveFetchAt: null, lastDayFetchAt: {} }, 1);
    expect(p.fetchDays).toHaveLength(8);
    expect(planSync(now, [], fresh, 1).fetchDays).toEqual([]);
  });

  it('match reporté : pas de surveillance live', () => {
    expect(
      planSync(
        now,
        [m({ status: 'postponed', kickoff: '2026-11-29T20:25:00Z' })],
        { ...fresh, lastLiveFetchAt: null },
        1,
      ).fetchLive,
    ).toBe(false);
  });
});
