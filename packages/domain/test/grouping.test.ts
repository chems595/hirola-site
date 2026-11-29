import { describe, expect, it } from 'vitest';
import { countByCategory, filterMatches, groupByCompetition, normalizeText } from '../src';
import { live, match, team } from './factories';

const comp = (id: string, tier: number, name = id) => ({
  id,
  name,
  type: 'league' as const,
  gender: 'men' as const,
  country: { code: 'XX', name: 'Pays' },
  logoUrl: null,
  tier,
});

describe('grouping', () => {
  const ms = [
    match({ id: 'a', competition: comp('low', 5), kickoff: '2026-11-29T18:00:00Z' }),
    match({ id: 'b', competition: comp('top', 1), kickoff: '2026-11-29T21:00:00Z' }),
    match({ id: 'c', competition: comp('top', 1), kickoff: '2026-11-29T15:00:00Z' }),
    live(0, 0, { id: 'd', competition: comp('mid', 3), home: team('fav', 'Équipe Favorite') }),
  ];

  it('trie par direct puis tier, et par heure dans un groupe', () => {
    const g = groupByCompetition(ms);
    expect(g.map((x) => x.competition.id)).toEqual(['mid', 'top', 'low']);
    expect(g[1]!.matches.map((m) => m.id)).toEqual(['c', 'b']);
    expect(g[0]!.liveCount).toBe(1);
  });

  it('remonte les favoris en premier', () => {
    const g = groupByCompetition(ms, {
      teamIds: new Set(),
      competitionIds: new Set(['low']),
      matchIds: new Set(),
    });
    expect(g[0]!.competition.id).toBe('low');
    expect(g[0]!.isFavorite).toBe(true);
  });

  it('filtre par statut, compétition, texte sans accents, favoris', () => {
    expect(filterMatches(ms, { status: 'live' }).map((m) => m.id)).toEqual(['d']);
    expect(filterMatches(ms, { competitionIds: ['top'] })).toHaveLength(2);
    expect(filterMatches(ms, { query: 'equipe fav' }).map((m) => m.id)).toEqual(['d']);
    expect(
      filterMatches(
        ms,
        { favoritesOnly: true },
        {
          teamIds: new Set(['fav']),
          competitionIds: new Set(),
          matchIds: new Set(),
        },
      ).map((m) => m.id),
    ).toEqual(['d']);
  });

  it('reste performant avec 1 000 matchs', () => {
    const many = Array.from({ length: 1000 }, (_, i) =>
      match({
        id: `m${i}`,
        competition: comp(`c${i % 120}`, (i % 7) + 1),
        kickoff: `2026-11-29T${String(i % 24).padStart(2, '0')}:00:00Z`,
      }),
    );
    const t = performance.now();
    const g = groupByCompetition(many);
    const elapsed = performance.now() - t;
    expect(g).toHaveLength(120);
    expect(elapsed).toBeLessThan(50);
    expect(countByCategory(many).upcoming).toBe(1000);
  });

  it('normalise le texte', () => {
    expect(normalizeText('  Atlético MÜNCHEN ')).toBe('atletico munchen');
  });
});
