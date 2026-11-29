import { makeProvenance } from '@pf/domain';
import { describe, expect, it } from 'vitest';
import { dataNewsFor, NewsService, parseFeed } from '../../src/services/news';
import { MemoryMatchRepository } from '../../src/store/memory';
import { baseMatch } from '../helpers';

/** Flux RSS SYNTHÉTIQUE (format RSS 2.0) — aucun contenu d'éditeur réel. */
const RSS = `<?xml version="1.0"?><rss version="2.0"><channel>
<title><![CDATA[Exemple Sport]]></title><link>https://example.org/sport</link><language>fr-fr</language>
<item><title><![CDATA[Alpha FC remporte le derby]]></title><link>https://example.org/a1</link>
<description><![CDATA[<p>Un match <b>intense</b> &amp; spectaculaire.</p><script>alert(1)</script>]]></description>
<pubDate>Sun, 29 Nov 2026 20:00:00 GMT</pubDate></item>
<item><title>Lien dangereux</title><link>javascript:alert(1)</link></item>
<item><title></title><link>https://example.org/vide</link></item>
<item><title>Beta SC : nouvel entraîneur</title><link>https://example.org/a2</link><pubDate>pas une date</pubDate></item>
</channel></rss>`;

describe('parseFeed', () => {
  it('extrait titre, chapô nettoyé, lien http(s), source et langue', () => {
    const items = parseFeed(RSS, 'https://example.org/rss');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      kind: 'external',
      title: 'Alpha FC remporte le derby',
      url: 'https://example.org/a1',
      language: 'fr',
      source: { name: 'Exemple Sport' },
    });
    expect(items[0]!.summary).toBe('Un match intense & spectaculaire. alert(1)');
    expect(items[0]!.summary).not.toMatch(/<|>/);
    expect(items.some((i) => i.url?.startsWith('javascript'))).toBe(false);
    expect(items[1]!.publishedAt).toBe(new Date(0).toISOString());
  });

  it('flux invalide ⇒ aucune actualité, sans planter', () => {
    expect(parseFeed('<html>pas un flux</html>', 'https://example.org')).toEqual([]);
    expect(parseFeed('<<<', 'https://example.org')).toEqual([]);
  });
});

const goal = (id: string, side: 'home' | 'away', minute: number, name: string) => ({
  id,
  type: 'goal' as const,
  kind: 'normal' as const,
  minute,
  extraMinute: null,
  side,
  player: { id: `p-${id}`, name, photoUrl: null },
  assist: null,
  scoreAfter: null,
  cancelled: false,
  provenance: makeProvenance('api-football', id, '2026-11-29T22:00:00Z'),
});

function stored(over: Parameters<typeof baseMatch>[0], events: ReturnType<typeof goal>[]) {
  return {
    match: baseMatch(over),
    events,
    statistics: null,
    lineups: null,
    lastSyncedAt: '2026-11-29T22:00:00Z',
    detailSyncedAt: '2026-11-29T22:00:00Z',
    finalizedAt: null,
  };
}
const score = (h: number, a: number, ht: [number, number] | null = null) => ({
  current: { home: h, away: a },
  halftime: ht ? { home: ht[0], away: ht[1] } : null,
  fulltime: null,
  extraTime: null,
  penalties: null,
});

describe('actualités « données » (faits sourcés uniquement)', () => {
  it('résultat avec buteurs réels', () => {
    const n = dataNewsFor(
      stored({ status: 'finished', winner: 'home', score: score(2, 0) }, [
        goal('a', 'home', 10, 'A. Buteur'),
        goal('b', 'home', 30, 'B. Buteur'),
      ]),
    )!;
    expect(n.template).toBe('match_result');
    expect(n.params).toMatchObject({
      homeScore: 2,
      awayScore: 0,
      winner: 'Alpha FC',
      scorers: ['A. Buteur', 'B. Buteur'],
    });
    expect(n.url).toBeNull();
  });
  it('remontée, but tardif, large victoire, nul', () => {
    expect(
      dataNewsFor(stored({ status: 'finished', winner: 'away', score: score(1, 2, [1, 0]) }, []))!
        .template,
    ).toBe('comeback');
    const late = dataNewsFor(
      stored({ status: 'finished', winner: 'home', score: score(2, 1) }, [
        goal('a', 'home', 10, 'X'),
        goal('b', 'away', 50, 'Y'),
        goal('c', 'home', 89, 'Z'),
      ]),
    )!;
    expect(late.template).toBe('late_winner');
    expect(late.params!.minute).toBe(89);
    expect(
      dataNewsFor(stored({ status: 'finished', winner: 'home', score: score(4, 0) }, []))!.template,
    ).toBe('big_win');
    expect(
      dataNewsFor(stored({ status: 'finished', winner: 'draw', score: score(1, 1) }, []))!.template,
    ).toBe('draw');
  });
  it('aucune actualité pour un match non terminé, annulé ou sans score', () => {
    expect(dataNewsFor(stored({ status: 'second_half', score: score(1, 0) }, []))).toBeNull();
    expect(dataNewsFor(stored({ status: 'cancelled' }, []))).toBeNull();
    expect(dataNewsFor(stored({ status: 'finished' }, []))).toBeNull();
  });
});

describe('NewsService', () => {
  it('fusionne flux et faits, filtre par équipe, tolère un flux en panne', async () => {
    const repo = new MemoryMatchRepository();
    const now = new Date('2026-11-30T10:00:00Z');
    await repo.commit(
      [
        {
          match: baseMatch({ status: 'finished', winner: 'home', score: score(1, 0) }),
          syncedAt: '2026-11-29T22:00:00Z',
        },
      ],
      [],
    );
    const svc = new NewsService(
      repo,
      ['https://ok.example/rss', 'https://down.example/rss'],
      async (u) => {
        if (u.includes('down')) throw new Error('boom');
        return RSS;
      },
      () => now,
    );
    const all = await svc.list();
    expect(all.filter((i) => i.kind === 'data')).toHaveLength(1);
    expect(all.filter((i) => i.kind === 'external')).toHaveLength(2);
    const alpha = await svc.list({ teamId: 't_af_10', teamNames: ['Alpha FC'] });
    expect(alpha.map((i) => i.kind).sort()).toEqual(['data', 'external']);
    expect(alpha.find((i) => i.kind === 'external')!.title).toContain('Alpha FC');
  });
});
