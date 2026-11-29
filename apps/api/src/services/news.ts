/**
 * Actualités.
 *
 * 1. Externes : flux RSS configurés (NEWS_FEEDS). On n'affiche QUE le titre, le chapô fourni par le
 *    flux (tronqué, sans HTML) et un lien vers l'article d'origine — jamais le contenu de l'article.
 *    ⚠️ La réutilisation commerciale de flux RSS dépend des conditions de chaque éditeur : à valider
 *    avant commercialisation (registre de conformité).
 * 2. « Données » : faits générés exclusivement à partir des matchs stockés (résultat, buteurs,
 *    remontée, but tardif). Aucune information inventée ; la phrase est localisée côté client.
 */
import { compareEvents, isTerminal, normalizeText, type NewsItem } from '@pf/domain';
import { XMLParser } from 'fast-xml-parser';
import { TtlCache } from '../lib/cache';
import type { MatchRepository, StoredMatch } from '../store/types';

const FEED_TTL_MS = 15 * 60_000;
const MAX_SUMMARY = 220;

export interface FeedFetcher {
  (url: string): Promise<string>;
}

const defaultFetcher: FeedFetcher = async (url) => {
  const res = await fetch(url, {
    headers: { accept: 'application/rss+xml, application/xml, text/xml' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > 2_000_000) throw new Error('Flux trop volumineux');
  return text;
};

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try {
    const url = new URL(u.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function text(v: unknown): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (v && typeof v === 'object' && '#text' in v)
    return String((v as { '#text': unknown })['#text']);
  return '';
}

/** Analyse un flux RSS 2.0 (ou Atom simple) de façon défensive. */
export function parseFeed(xml: string, feedUrl: string): NewsItem[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    cdataPropName: false,
    processEntities: true,
  });
  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch {
    return [];
  }
  const rss = doc.rss as { channel?: Record<string, unknown> } | undefined;
  const channel = rss?.channel;
  if (!channel) return [];
  const sourceName = stripHtml(text(channel.title)) || new URL(feedUrl).hostname;
  const sourceUrl = safeUrl(text(channel.link));
  const language = text(channel.language).slice(0, 2).toLowerCase() || null;
  const rawItems = Array.isArray(channel.item) ? channel.item : channel.item ? [channel.item] : [];
  const out: NewsItem[] = [];
  for (const raw of rawItems as Record<string, unknown>[]) {
    const title = stripHtml(text(raw.title));
    const url = safeUrl(text(raw.link));
    if (!title || !url) continue;
    const date = new Date(text(raw.pubDate) || text(raw['dc:date']));
    const summaryRaw = stripHtml(text(raw.description));
    out.push({
      id: `ext:${Buffer.from(url).toString('base64url').slice(0, 48)}`,
      kind: 'external',
      title: title.slice(0, 200),
      summary: summaryRaw
        ? summaryRaw.length > MAX_SUMMARY
          ? `${summaryRaw.slice(0, MAX_SUMMARY - 1)}…`
          : summaryRaw
        : null,
      url,
      publishedAt: Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString(),
      source: { name: sourceName, url: sourceUrl },
      language,
      template: null,
      params: null,
      teamIds: [],
      competitionIds: [],
    });
  }
  return out;
}

/** Faits marquants d'un match terminé, uniquement à partir des données stockées. */
export function dataNewsFor(s: StoredMatch): NewsItem | null {
  const m = s.match;
  if (!isTerminal(m.status) || m.status === 'cancelled' || m.status === 'abandoned') return null;
  const h = m.score.current.home;
  const a = m.score.current.away;
  if (h === null || a === null) return null;
  const goals = s.events.filter((e) => e.type === 'goal' && !e.cancelled).sort(compareEvents);
  const scorers = goals
    .map((g) => (g.type === 'goal' && g.player ? g.player.name : null))
    .filter((n): n is string => n !== null);
  const winnerSide = m.winner === 'home' || m.winner === 'away' ? m.winner : null;
  let template: NonNullable<NewsItem['template']> = winnerSide ? 'match_result' : 'draw';
  let minute: number | undefined;
  const ht = m.score.halftime;
  if (winnerSide && ht && ht.home !== null && ht.away !== null) {
    const loserAtHt = winnerSide === 'home' ? ht.home < ht.away : ht.away < ht.home;
    if (loserAtHt) template = 'comeback';
  }
  if (template === 'match_result' && winnerSide && Math.abs(h - a) === 1) {
    const last = goals.at(-1);
    if (last && last.type === 'goal' && last.side === winnerSide && last.minute >= 85) {
      template = 'late_winner';
      minute = last.minute;
    }
  }
  if (template === 'match_result' && Math.abs(h - a) >= 3) template = 'big_win';
  return {
    id: `data:${m.id}`,
    kind: 'data',
    title: null,
    summary: null,
    url: null,
    // Date du match (pas d'heure de publication inventée).
    publishedAt: m.kickoff,
    source: { name: m.provenance.source, url: null },
    language: null,
    template,
    params: {
      matchId: m.id,
      home: m.home.name,
      away: m.away.name,
      homeScore: h,
      awayScore: a,
      winner: winnerSide ? m[winnerSide].name : null,
      scorers: scorers.slice(0, 4),
      competition: m.competition.name,
      ...(minute !== undefined ? { minute } : {}),
    },
    teamIds: [m.home.id, m.away.id],
    competitionIds: [m.competition.id],
  };
}

export class NewsService {
  private readonly feeds = new TtlCache<NewsItem[]>(50);

  constructor(
    private readonly repo: MatchRepository,
    private readonly feedUrls: string[],
    private readonly fetcher: FeedFetcher = defaultFetcher,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async external(): Promise<NewsItem[]> {
    const lists = await Promise.all(
      this.feedUrls.map((u) =>
        this.feeds
          .getOrLoad(u, FEED_TTL_MS, async () => parseFeed(await this.fetcher(u), u))
          .catch(() => [] as NewsItem[]),
      ),
    );
    return lists.flat();
  }

  async list(
    filter: { teamId?: string; competitionId?: string; teamNames?: string[] } = {},
  ): Promise<NewsItem[]> {
    const now = this.now();
    const recent = await this.repo.listByKickoffRange(
      new Date(now.getTime() - 3 * 86_400_000),
      now,
    );
    const data = recent
      .filter((s) => s.match.competition.tier <= 3)
      .map(dataNewsFor)
      .filter((n): n is NewsItem => n !== null)
      .sort((x, y) => y.publishedAt.localeCompare(x.publishedAt))
      .slice(0, 30);
    let external = await this.external();
    // Rattachement prudent d'un titre externe à une équipe : nom complet présent dans le titre.
    if (filter.teamId) {
      const names = (filter.teamNames ?? []).map(normalizeText).filter((n) => n.length >= 4);
      external = external.filter((e) =>
        names.some((n) => normalizeText(`${e.title} ${e.summary ?? ''}`).includes(n)),
      );
    } else if (filter.competitionId) {
      external = [];
    }
    let items = [...data, ...external];
    const { teamId, competitionId } = filter;
    if (teamId) items = items.filter((i) => i.kind === 'external' || i.teamIds.includes(teamId));
    if (competitionId) items = items.filter((i) => i.competitionIds.includes(competitionId));
    const seen = new Set<string>();
    return items
      .filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)))
      .sort((x, y) => y.publishedAt.localeCompare(x.publishedAt))
      .slice(0, 80);
  }
}
