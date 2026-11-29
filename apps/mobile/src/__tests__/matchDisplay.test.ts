import { makeProvenance, type Match } from '@pf/domain';
import { QueryClient } from '@tanstack/react-query';
import i18n from '../i18n';
import { applyMatchUpdate } from '../realtime/LiveProvider';
import { statusDisplay } from '../lib/match';

function match(over: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    competition: {
      id: 'c',
      name: 'C',
      type: 'league',
      gender: 'men',
      country: { code: 'XA', name: 'A' },
      logoUrl: null,
      tier: 1,
    },
    season: null,
    round: null,
    kickoff: '2026-11-29T20:00:00.000Z',
    status: 'scheduled',
    clock: null,
    home: { id: 'h', name: 'H', shortName: 'H', code: null, logoUrl: null, color: null },
    away: { id: 'a', name: 'A', shortName: 'A', code: null, logoUrl: null, color: null },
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
    externalIds: {},
    provenance: makeProvenance('demo', 'm1', '2026-11-29T19:00:00Z'),
    updatedAt: '2026-11-29T19:00:00Z',
    ...over,
  };
}

describe('statusDisplay', () => {
  const t = i18n.getFixedT('fr');
  const now = new Date('2026-11-29T20:30:00Z');
  it('affiche l’heure avant le match, la minute en direct, les statuts spéciaux', () => {
    expect(statusDisplay(match(), t, now, '21:00')).toMatchObject({ label: '21:00', minute: null });
    expect(
      statusDisplay(
        match({
          status: 'first_half',
          clock: { elapsed: 28, extra: null, measuredAt: '2026-11-29T20:29:00Z' },
        }),
        t,
        now,
        '',
      ).minute,
    ).toBe("29'");
    expect(
      statusDisplay(
        match({
          status: 'first_half',
          clock: { elapsed: 45, extra: 2, measuredAt: '2026-11-29T20:29:00Z' },
        }),
        t,
        now,
        '',
      ).minute,
    ).toBe("45+2'");
    expect(statusDisplay(match({ status: 'halftime' }), t, now, '').label).toBe('MT');
    expect(statusDisplay(match({ status: 'finished_after_penalties' }), t, now, '').label).toBe(
      'Ap. t.a.b.',
    );
    expect(statusDisplay(match({ status: 'postponed' }), t, now, '').tone).toBe('warning');
  });
  it('n’extrapole jamais au-delà de la fin de période', () => {
    const d = statusDisplay(
      match({
        status: 'first_half',
        clock: { elapsed: 44, extra: null, measuredAt: '2026-11-29T20:10:00Z' },
      }),
      t,
      now,
      '',
    );
    expect(d.minute).toBe("45+'");
  });
});

describe('applyMatchUpdate', () => {
  it('met à jour la liste du jour et le centre de match sans requête réseau', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const meta = {
      environment: 'demo',
      generatedAt: '',
      sources: ['demo'],
      lastSyncedAt: null,
      freshness: 'fresh',
      providerHealthy: true,
    };
    qc.setQueryData(['day', '2026-11-29', 'Europe/Paris'], {
      data: {
        date: '2026-11-29',
        timeZone: 'Europe/Paris',
        matches: [match(), match({ id: 'm2' })],
      },
      meta,
    });
    qc.setQueryData(['match', 'm1'], {
      data: { match: match(), events: [], statistics: null, lineups: null, coverage: {} },
      meta,
    });
    const updated = match({
      status: 'first_half',
      score: {
        current: { home: 1, away: 0 },
        halftime: null,
        fulltime: null,
        extraTime: null,
        penalties: null,
      },
    });
    applyMatchUpdate(qc, updated, '2026-11-29T20:10:00Z');
    const day = qc.getQueryData<{ data: { matches: Match[] }; meta: { lastSyncedAt: string } }>([
      'day',
      '2026-11-29',
      'Europe/Paris',
    ])!;
    expect(day.data.matches[0]!.score.current).toEqual({ home: 1, away: 0 });
    expect(day.data.matches[1]!.id).toBe('m2');
    expect(day.meta.lastSyncedAt).toBe('2026-11-29T20:10:00Z');
    expect(qc.getQueryData<{ data: { match: Match } }>(['match', 'm1'])!.data.match.status).toBe(
      'first_half',
    );
  });
  it('ignore un match absent des caches', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    expect(() => applyMatchUpdate(qc, match({ id: 'zz' }), 'x')).not.toThrow();
  });
});
