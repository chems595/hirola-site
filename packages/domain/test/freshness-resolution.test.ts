import { describe, expect, it } from 'vitest';
import {
  displayedMinute,
  isLive,
  isStatusRegression,
  isTerminal,
  makeProvenance,
  matchFreshness,
  resolveField,
  statusCategory,
  MATCH_STATUSES,
} from '../src';

const now = new Date('2026-11-29T20:30:00Z');

describe('freshness', () => {
  it('match en direct : frais / retardé / périmé', () => {
    const m = { status: 'first_half' as const, kickoff: '2026-11-29T20:00:00Z' };
    expect(matchFreshness(m, '2026-11-29T20:29:30Z', now)).toBe('fresh');
    expect(matchFreshness(m, '2026-11-29T20:28:00Z', now)).toBe('delayed');
    expect(matchFreshness(m, '2026-11-29T20:20:00Z', now)).toBe('stale');
  });

  it('match terminé toujours frais ; match censé avoir commencé mais non confirmé = retardé', () => {
    expect(
      matchFreshness(
        { status: 'finished', kickoff: '2026-11-28T20:00:00Z' },
        '2026-11-28T22:00:00Z',
        now,
      ),
    ).toBe('fresh');
    expect(
      matchFreshness(
        { status: 'scheduled', kickoff: '2026-11-29T20:15:00Z' },
        '2026-11-29T20:10:00Z',
        now,
      ),
    ).toBe('delayed');
  });

  it('extrapolation de minute plafonnée à la fin de période', () => {
    expect(displayedMinute(40, '2026-11-29T20:27:00Z', now, 45)).toEqual({
      minute: 43,
      overflow: false,
    });
    expect(displayedMinute(44, '2026-11-29T20:20:00Z', now, 45)).toEqual({
      minute: 45,
      overflow: true,
    });
  });
});

describe('status', () => {
  it('chaque statut a une catégorie', () => {
    for (const s of MATCH_STATUSES) expect(statusCategory(s)).toBeTruthy();
  });
  it('terminal / live / régression', () => {
    expect(isTerminal('finished_after_penalties')).toBe(true);
    expect(isTerminal('postponed')).toBe(false);
    expect(isLive('halftime')).toBe(true);
    expect(isStatusRegression('finished', 'second_half')).toBe(true);
    expect(isStatusRegression('halftime', 'second_half')).toBe(false);
  });
});

describe('resolveField', () => {
  const p = (source: Parameters<typeof makeProvenance>[0], at: string) =>
    makeProvenance(source, 'e', at);

  it('priorité configurée et corroboration', () => {
    const r = resolveField(
      [
        { value: 2, provenance: p('sportmonks', '2026-11-29T20:00:05Z') },
        { value: 2, provenance: p('api-football', '2026-11-29T20:00:00Z') },
      ],
      ['api-football', 'sportmonks'],
    )!;
    expect(r.chosen.provenance.source).toBe('api-football');
    expect(r.verification).toBe('corroborated');
    expect(r.reason).toBe('priority');
  });

  it('conflit tracé', () => {
    const r = resolveField(
      [
        { value: 1, provenance: p('api-football', '2026-11-29T20:00:00Z') },
        { value: 2, provenance: p('sportmonks', '2026-11-29T20:00:00Z') },
      ],
      ['api-football', 'sportmonks'],
    )!;
    expect(r.verification).toBe('conflict');
    expect(r.chosen.provenance.verification).toBe('conflict');
    expect(r.alternatives).toHaveLength(1);
  });

  it('saisie manuelle prioritaire, démo exclue face au réel', () => {
    const r = resolveField(
      [
        { value: 9, provenance: p('demo', '2026-11-29T21:00:00Z') },
        { value: 1, provenance: p('api-football', '2026-11-29T20:00:00Z') },
        { value: 0, provenance: p('manual', '2026-11-29T19:00:00Z') },
      ],
      ['api-football'],
    )!;
    expect(r.chosen.value).toBe(0);
    expect(r.reason).toBe('manual');
    expect(r.alternatives.some((a) => a.provenance.source === 'demo')).toBe(false);
  });

  it('aucun candidat', () => {
    expect(resolveField([], ['api-football'])).toBeNull();
  });
});
