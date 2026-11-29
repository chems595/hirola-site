/**
 * Regroupement et tri des matchs d'une journée (écran d'accueil).
 * Conçu pour rester rapide avec plusieurs centaines de rencontres (O(n log n)).
 */
import type { CompetitionRef, Match } from './model';
import { statusCategory, type MatchStatusCategory } from './status';

export interface MatchFilter {
  /** `all` ou une catégorie de statut. */
  status?: 'all' | MatchStatusCategory;
  competitionIds?: readonly string[];
  /** Texte libre : équipe ou compétition (insensible à la casse et aux accents). */
  query?: string;
  /** Ne garder que les matchs impliquant un favori (équipe, compétition ou match suivi). */
  favoritesOnly?: boolean;
}

export interface Favorites {
  teamIds: ReadonlySet<string>;
  competitionIds: ReadonlySet<string>;
  matchIds: ReadonlySet<string>;
}

export const EMPTY_FAVORITES: Favorites = {
  teamIds: new Set(),
  competitionIds: new Set(),
  matchIds: new Set(),
};

export interface CompetitionGroup {
  competition: CompetitionRef;
  matches: Match[];
  liveCount: number;
  isFavorite: boolean;
}

/** Normalisation pour la recherche : minuscules, sans diacritiques. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function involvesFavorite(m: Match, fav: Favorites): boolean {
  return (
    fav.matchIds.has(m.id) ||
    fav.teamIds.has(m.home.id) ||
    fav.teamIds.has(m.away.id) ||
    fav.competitionIds.has(m.competition.id)
  );
}

export function filterMatches(
  matches: readonly Match[],
  filter: MatchFilter,
  fav: Favorites = EMPTY_FAVORITES,
): Match[] {
  const q = filter.query ? normalizeText(filter.query) : '';
  const comps = filter.competitionIds?.length ? new Set(filter.competitionIds) : null;
  return matches.filter((m) => {
    if (filter.status && filter.status !== 'all' && statusCategory(m.status) !== filter.status)
      return false;
    if (comps && !comps.has(m.competition.id)) return false;
    if (filter.favoritesOnly && !involvesFavorite(m, fav)) return false;
    if (q) {
      const hay = normalizeText(
        `${m.home.name} ${m.away.name} ${m.home.shortName} ${m.away.shortName} ${m.competition.name} ${m.competition.country.name}`,
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

const CATEGORY_ORDER: Record<MatchStatusCategory, number> = {
  live: 0,
  upcoming: 1,
  finished: 2,
  off: 3,
};

/**
 * Ordre des groupes : compétitions favorites, puis groupes contenant un favori, puis
 * groupes avec du direct, puis rang éditorial (tier), puis pays et nom.
 * Ordre des matchs dans un groupe : coup d'envoi, puis nom de l'équipe à domicile.
 */
export function groupByCompetition(
  matches: readonly Match[],
  fav: Favorites = EMPTY_FAVORITES,
): CompetitionGroup[] {
  const groups = new Map<string, CompetitionGroup & { hasFavMatch: boolean }>();
  for (const m of matches) {
    let g = groups.get(m.competition.id);
    if (!g) {
      g = {
        competition: m.competition,
        matches: [],
        liveCount: 0,
        isFavorite: fav.competitionIds.has(m.competition.id),
        hasFavMatch: false,
      };
      groups.set(m.competition.id, g);
    }
    g.matches.push(m);
    if (statusCategory(m.status) === 'live') g.liveCount++;
    if (involvesFavorite(m, fav)) g.hasFavMatch = true;
  }
  const list = [...groups.values()];
  for (const g of list) {
    g.matches.sort(
      (a, b) =>
        a.kickoff.localeCompare(b.kickoff) ||
        a.home.name.localeCompare(b.home.name) ||
        a.id.localeCompare(b.id),
    );
  }
  list.sort(
    (a, b) =>
      Number(b.isFavorite) - Number(a.isFavorite) ||
      Number(b.hasFavMatch) - Number(a.hasFavMatch) ||
      Number(b.liveCount > 0) - Number(a.liveCount > 0) ||
      a.competition.tier - b.competition.tier ||
      a.competition.country.name.localeCompare(b.competition.country.name) ||
      a.competition.name.localeCompare(b.competition.name),
  );
  return list.map(({ hasFavMatch: _ignored, ...g }) => g);
}

/** Compteurs pour les onglets de filtre. */
export function countByCategory(matches: readonly Match[]): Record<MatchStatusCategory | 'all', number> {
  const counts = { all: matches.length, live: 0, upcoming: 0, finished: 0, off: 0 };
  for (const m of matches) counts[statusCategory(m.status)]++;
  return counts;
}

/** Tri « à suivre » : direct d'abord, puis prochains coups d'envoi, puis terminés récents. */
export function compareForAgenda(a: Match, b: Match): number {
  const ca = CATEGORY_ORDER[statusCategory(a.status)];
  const cb = CATEGORY_ORDER[statusCategory(b.status)];
  if (ca !== cb) return ca - cb;
  return ca === 2 ? b.kickoff.localeCompare(a.kickoff) : a.kickoff.localeCompare(b.kickoff);
}
