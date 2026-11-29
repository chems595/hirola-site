/**
 * Traduction API-Football v3 → modèle unifié. Fonctions pures, testées sur des charges utiles
 * synthétiques conformes au schéma documenté.
 *
 * Principe : en cas de valeur inconnue ou ambiguë, on préfère `null`/`unknown` (affiché
 * « non renseigné ») plutôt qu'une interprétation risquée.
 */
import {
  compareEvents,
  makeProvenance,
  type CompetitionRef,
  type CoverageFlags,
  type Kit,
  type LineupPlayer,
  type Match,
  type MatchEvent,
  type MatchLineups,
  type MatchStatistics,
  type MatchStatus,
  type StatKey,
  type StatUnit,
  type Standings,
  type TeamRef,
  type TeamStatLine,
  type VarDecision,
} from '@pf/domain';
import type {
  AfCoverage,
  AfEvent,
  AfKitColors,
  AfFixture,
  AfLeague,
  AfLineup,
  AfLineupPlayer,
  AfStanding,
  AfTeamRef,
  AfTeamStatistics,
} from './types';

const P = 'api-football' as const;

/**
 * Images du fournisseur (logos, photos). DÉSACTIVÉES par défaut : elles ne sont pas sous licence
 * (fournies « à des fins d'identification »). L'option n'existe que pour un usage privé de test
 * et la configuration de production la refuse sans confirmation écrite des droits (gates G2/G3).
 */
let providerImages = false;
export function configureProviderImages(enabled: boolean): void {
  providerImages = enabled;
}
const MEDIA = 'https://media.api-sports.io/football';
export const media = {
  team: (id: number | string): string | null =>
    providerImages ? `${MEDIA}/teams/${id}.png` : null,
  player: (id: number | string): string | null =>
    providerImages ? `${MEDIA}/players/${id}.png` : null,
  league: (id: number | string): string | null =>
    providerImages ? `${MEDIA}/leagues/${id}.png` : null,
};

export const ids = {
  match: (n: number | string) => `m_af_${n}`,
  team: (n: number | string) => `t_af_${n}`,
  player: (n: number | string) => `p_af_${n}`,
  competition: (n: number | string) => `c_af_${n}`,
  external: (internal: string): string | null => /^[mtpc]_af_(\d+)$/.exec(internal)?.[1] ?? null,
};

/** Statuts courts documentés (19 valeurs vérifiées dans la documentation officielle). */
const STATUS: Record<string, MatchStatus> = {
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

export function mapStatus(short: string): MatchStatus {
  return STATUS[short] ?? 'unknown';
}

export function mapCoverage(c: AfCoverage | undefined | null): CoverageFlags | null {
  if (!c) return null;
  return {
    // Aucun drapeau « direct » n'existe : on considère le direct disponible si les événements le sont.
    liveScores: c.fixtures.events,
    events: c.fixtures.events,
    lineups: c.fixtures.lineups,
    matchStatistics: c.fixtures.statistics_fixtures,
    playerStatistics: c.fixtures.statistics_players,
    standings: c.standings,
    topScorers: c.top_scorers,
    topAssists: c.top_assists,
    injuries: c.injuries,
    transfers: false,
  };
}

/** Rang éditorial par défaut (surchargé par la configuration produit). */
const TIERS: Record<number, number> = {
  2: 1,
  39: 1,
  140: 1,
  135: 1,
  78: 1,
  61: 1,
  3: 2,
  848: 3,
  1: 1,
  4: 1,
};

function teamRef(t: AfTeamRef): TeamRef {
  return {
    id: ids.team(t.id),
    name: t.name,
    shortName: t.name,
    code: null,
    logoUrl: media.team(t.id),
    color: null,
  };
}

export function competitionRef(
  f: AfFixture['league'],
  type: 'league' | 'cup' = 'league',
): CompetitionRef {
  return {
    id: ids.competition(f.id),
    name: f.name,
    shortName: f.name,
    type,
    gender: /women|féminin|feminine|frauen|femenina|wsl/i.test(f.name) ? 'women' : 'men',
    country: { code: f.country, name: f.country },
    logoUrl: media.league(f.id),
    tier: TIERS[f.id] ?? 10,
  };
}

export function mapCompetition(l: AfLeague, fetchedAt: Date) {
  const current = l.seasons.find((s) => s.current) ?? l.seasons[l.seasons.length - 1];
  return {
    competition: {
      ...competitionRef(
        {
          id: l.league.id,
          name: l.league.name,
          country: l.country.name,
          season: current?.year ?? 0,
          round: null,
        },
        l.league.type === 'Cup' ? 'cup' : 'league',
      ),
      country: { code: l.country.code ?? l.country.name, name: l.country.name },
      externalIds: { [P]: String(l.league.id) },
      currentSeason: current
        ? {
            id: `${ids.competition(l.league.id)}_${current.year}`,
            label: String(current.year),
            startDate: current.start,
            endDate: current.end,
          }
        : null,
    },
    coverage: mapCoverage(current?.coverage),
    fetchedAt,
  };
}

function sideOf(f: AfFixture, teamId: number): 'home' | 'away' | null {
  if (teamId === f.teams.home.id) return 'home';
  if (teamId === f.teams.away.id) return 'away';
  return null;
}

export function mapFixture(f: AfFixture, fetchedAt: Date): Match {
  const status = mapStatus(f.fixture.status.short);
  const started = !['scheduled', 'time_tbd', 'postponed', 'cancelled', 'unknown'].includes(status);
  const redCards = { home: 0, away: 0 };
  for (const e of f.events ?? []) {
    if (e.type.toLowerCase() === 'card' && /red/i.test(e.detail)) {
      const side = sideOf(f, e.team.id);
      if (side) redCards[side]++;
    }
  }
  const s = f.score;
  const pair = (x: { home: number | null; away: number | null }) =>
    x.home === null && x.away === null ? null : { home: x.home, away: x.away };
  const winner =
    f.teams.home.winner === true
      ? 'home'
      : f.teams.away.winner === true
        ? 'away'
        : ['finished', 'finished_after_extra_time'].includes(status) &&
            f.goals.home !== null &&
            f.goals.home === f.goals.away
          ? 'draw'
          : null;
  const at = fetchedAt.toISOString();
  return {
    id: ids.match(f.fixture.id),
    competition: competitionRef(f.league),
    season: {
      id: `${ids.competition(f.league.id)}_${f.league.season}`,
      label: String(f.league.season),
      startDate: null,
      endDate: null,
    },
    round: f.league.round,
    kickoff: new Date(f.fixture.timestamp * 1000).toISOString(),
    status,
    clock:
      f.fixture.status.elapsed !== null &&
      ['first_half', 'second_half', 'extra_time', 'live_unknown_phase'].includes(status)
        ? {
            elapsed: f.fixture.status.elapsed,
            extra: f.fixture.status.extra ?? null,
            measuredAt: at,
          }
        : null,
    home: teamRef(f.teams.home),
    away: teamRef(f.teams.away),
    score: {
      current: started ? { home: f.goals.home, away: f.goals.away } : { home: null, away: null },
      halftime: pair(s.halftime),
      fulltime: pair(s.fulltime),
      extraTime: pair(s.extratime),
      penalties: pair(s.penalty),
    },
    winner,
    venue: f.fixture.venue.name
      ? {
          id: f.fixture.venue.id ? String(f.fixture.venue.id) : null,
          name: f.fixture.venue.name,
          city: f.fixture.venue.city,
          capacity: null,
        }
      : null,
    referee: f.fixture.referee,
    redCards,
    hasLineups: (f.lineups?.length ?? 0) > 0,
    externalIds: { [P]: String(f.fixture.id) },
    provenance: makeProvenance(P, String(f.fixture.id), fetchedAt),
    updatedAt: at,
  };
}

const person = (p: { id: number | null; name: string | null }) =>
  p.id !== null || p.name
    ? {
        id: p.id !== null ? ids.player(p.id) : `p_af_unknown_${p.name}`,
        name: p.name ?? '—',
        photoUrl: p.id !== null ? media.player(p.id) : null,
      }
    : null;

function varDecision(detail: string): VarDecision {
  const d = detail.toLowerCase();
  if (d.includes('goal cancelled') || d.includes('goal disallowed')) return 'goal_cancelled';
  if (d.includes('goal confirmed')) return 'goal_confirmed';
  if (d.includes('penalty confirmed')) return 'penalty_awarded';
  if (d.includes('penalty cancelled')) return 'penalty_cancelled';
  if (d.includes('red card')) return 'red_card_awarded';
  if (d.includes('card upgrade')) return 'card_upgraded';
  if (d.includes('card') && d.includes('cancel')) return 'card_cancelled';
  return 'other';
}

/**
 * Événements. L'identifiant est dérivé de façon déterministe (le fournisseur n'en expose pas) :
 * type + équipe + minute + joueur + rang d'occurrence.
 * Les buts annulés par la VAR sont marqués `cancelled` quand un événement VAR « Goal cancelled »
 * de la même équipe suit un but à ±3 minutes.
 */
export function mapEvents(f: AfFixture, fetchedAt: Date): MatchEvent[] {
  const out: MatchEvent[] = [];
  const seen = new Map<string, number>();
  const running = { home: 0, away: 0 };
  for (const e of f.events ?? []) {
    const side = sideOf(f, e.team.id);
    if (!side) continue;
    const type = e.type.toLowerCase();
    const base = `${type}:${e.team.id}:${e.time.elapsed}:${e.time.extra ?? 0}:${e.player.id ?? e.player.name ?? ''}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const id = `${f.fixture.id}:${base}:${n}`;
    const common = {
      id,
      minute: e.time.elapsed,
      extraMinute: e.time.extra,
      side,
      provenance: makeProvenance(P, id, fetchedAt),
    };
    const detail = e.detail.toLowerCase();
    if (type === 'goal') {
      if (detail === 'missed penalty') {
        out.push({ ...common, type: 'missed_penalty', player: person(e.player) });
        continue;
      }
      running[side]++;
      out.push({
        ...common,
        type: 'goal',
        kind: detail === 'own goal' ? 'own_goal' : detail === 'penalty' ? 'penalty' : 'normal',
        player: person(e.player),
        assist: e.assist.id !== null || e.assist.name ? person(e.assist) : null,
        scoreAfter: null, // recalculé ci-dessous
        cancelled: false,
      });
    } else if (type === 'card') {
      const kind =
        detail.includes('yellow') && detail.includes('red')
          ? 'second_yellow'
          : detail.includes('red')
            ? 'red'
            : 'yellow';
      out.push({ ...common, type: 'card', kind, player: person(e.player), reason: e.comments });
    } else if (type === 'subst') {
      // Convention API-Football : `player` = sortant, `assist` = entrant (à confirmer en test réel).
      out.push({
        ...common,
        type: 'substitution',
        playerOut: person(e.player),
        playerIn: person(e.assist),
      });
    } else if (type === 'var') {
      out.push({
        ...common,
        type: 'var',
        decision: varDecision(e.detail),
        player: person(e.player),
        detail: e.detail,
      });
    }
  }
  // Annulations VAR
  for (const v of out) {
    if (v.type !== 'var' || v.decision !== 'goal_cancelled') continue;
    const goal = [...out]
      .reverse()
      .find(
        (g) =>
          g.type === 'goal' &&
          !g.cancelled &&
          g.side === v.side &&
          v.minute - g.minute >= 0 &&
          v.minute - g.minute <= 3,
      );
    if (goal && goal.type === 'goal') goal.cancelled = true;
  }
  // Score après chaque but, uniquement si la reconstruction est cohérente avec le score officiel.
  const sorted = out.sort(compareEvents);
  const tally = { home: 0, away: 0 };
  for (const g of sorted) {
    if (g.type !== 'goal' || g.cancelled) continue;
    tally[g.side]++;
    g.scoreAfter = { ...tally };
  }
  const consistent = tally.home === (f.goals.home ?? -1) && tally.away === (f.goals.away ?? -1);
  if (!consistent) for (const g of sorted) if (g.type === 'goal') g.scoreAfter = null;
  return sorted;
}

const STAT_MAP: Record<string, { key: StatKey; unit: StatUnit }> = {
  'ball possession': { key: 'possession', unit: 'percent' },
  'total shots': { key: 'total_shots', unit: 'count' },
  'shots on goal': { key: 'shots_on_target', unit: 'count' },
  'shots off goal': { key: 'shots_off_target', unit: 'count' },
  'blocked shots': { key: 'blocked_shots', unit: 'count' },
  'shots insidebox': { key: 'shots_inside_box', unit: 'count' },
  'shots outsidebox': { key: 'shots_outside_box', unit: 'count' },
  'corner kicks': { key: 'corners', unit: 'count' },
  fouls: { key: 'fouls', unit: 'count' },
  offsides: { key: 'offsides', unit: 'count' },
  'yellow cards': { key: 'yellow_cards', unit: 'count' },
  'red cards': { key: 'red_cards', unit: 'count' },
  'goalkeeper saves': { key: 'goalkeeper_saves', unit: 'count' },
  'total passes': { key: 'total_passes', unit: 'count' },
  'passes accurate': { key: 'accurate_passes', unit: 'count' },
  'passes %': { key: 'pass_accuracy', unit: 'percent' },
  expected_goals: { key: 'expected_goals', unit: 'decimal' },
  goals_prevented: { key: 'goals_prevented', unit: 'decimal' },
};

function statValue(v: number | string | null): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number.parseFloat(v.replace('%', '').trim());
  return Number.isFinite(n) ? n : null;
}

export function mapStatistics(
  f: AfFixture,
  stats: AfTeamStatistics[] | undefined,
  fetchedAt: Date,
): MatchStatistics | null {
  if (!stats?.length) return null;
  const home = stats.find((s) => s.team.id === f.teams.home.id);
  const away = stats.find((s) => s.team.id === f.teams.away.id);
  if (!home || !away) return null;
  const lines: TeamStatLine[] = [];
  for (const h of home.statistics) {
    const def = STAT_MAP[h.type.toLowerCase()];
    if (!def) continue;
    const a = away.statistics.find((x) => x.type === h.type);
    const hv = statValue(h.value);
    const av = statValue(a?.value ?? null);
    // Une statistique entièrement absente n'est pas affichée (jamais de 0 inventé).
    if (hv === null && av === null) continue;
    lines.push({ key: def.key, unit: def.unit, home: hv, away: av });
  }
  return lines.length
    ? {
        matchId: ids.match(f.fixture.id),
        lines,
        provenance: makeProvenance(P, `${f.fixture.id}:stats`, fetchedAt),
      }
    : null;
}

function mapLineupPlayer(p: AfLineupPlayer, starter: boolean): LineupPlayer {
  const pos = p.player.pos;
  const g = starter && p.player.grid ? /^(\d+):(\d+)$/.exec(p.player.grid) : null;
  return {
    player: {
      id: ids.player(p.player.id),
      name: p.player.name,
      photoUrl: media.player(p.player.id),
    },
    number: p.player.number,
    position: pos === 'G' || pos === 'D' || pos === 'M' || pos === 'F' ? pos : null,
    grid: g ? { row: Number(g[1]), col: Number(g[2]) } : null,
    captain: false,
  };
}

const HEX = /^[0-9a-fA-F]{6}$/;

/** Couleurs de maillot fournies (hex sans « # ») ; incomplètes ou invalides ⇒ null. */
export function mapKit(c: AfKitColors | null | undefined): Kit | null {
  if (!c?.primary || !HEX.test(c.primary)) return null;
  const number = c.number && HEX.test(c.number) ? `#${c.number}` : '#FFFFFF';
  const border = c.border && HEX.test(c.border) ? `#${c.border}` : number;
  return { primary: `#${c.primary}`, secondary: border, number, pattern: 'plain' };
}

export function mapLineups(
  f: AfFixture,
  lineups: AfLineup[] | undefined,
  fetchedAt: Date,
): MatchLineups | null {
  if (!lineups || lineups.length < 2) return null;
  const find = (teamId: number) => lineups.find((l) => l.team.id === teamId);
  const h = find(f.teams.home.id);
  const a = find(f.teams.away.id);
  if (!h || !a) return null;
  const side = (l: AfLineup, t: AfTeamRef) => ({
    team: teamRef(t),
    kit: mapKit(l.team.colors?.player),
    goalkeeperKit: mapKit(l.team.colors?.goalkeeper),
    formation: l.formation,
    coach: l.coach.name
      ? { id: `coach_af_${l.coach.id ?? l.coach.name}`, name: l.coach.name, photoUrl: null }
      : null,
    starters: l.startXI.map((p) => mapLineupPlayer(p, true)),
    substitutes: l.substitutes.map((p) => mapLineupPlayer(p, false)),
  });
  return {
    matchId: ids.match(f.fixture.id),
    kind: 'confirmed',
    home: side(h, f.teams.home),
    away: side(a, f.teams.away),
    provenance: makeProvenance(P, `${f.fixture.id}:lineups`, fetchedAt),
  };
}

export function mapStandings(s: AfStanding, fetchedAt: Date): Standings {
  const zone = (d: string | null) => {
    if (!d) return null;
    const l = d.toLowerCase();
    const kind = l.includes('relegation')
      ? 'relegation'
      : l.includes('promotion')
        ? 'promotion'
        : l.includes('champions') || l.includes('europa') || l.includes('conference')
          ? 'continental'
          : l.includes('play')
            ? 'playoff'
            : 'other';
    return { kind, label: d } as const;
  };
  return {
    competitionId: ids.competition(s.league.id),
    seasonId: `${ids.competition(s.league.id)}_${s.league.season}`,
    groups: s.league.standings.map((g) => ({
      name: g[0]?.group ?? null,
      rows: g.map((r) => ({
        rank: r.rank,
        team: teamRef(r.team),
        played: r.all.played,
        won: r.all.win,
        drawn: r.all.draw,
        lost: r.all.lose,
        goalsFor: r.all.goals.for,
        goalsAgainst: r.all.goals.against,
        goalDifference: r.goalsDiff,
        points: r.points,
        form: r.form
          ? (r.form.split('').filter((c) => c === 'W' || c === 'D' || c === 'L') as (
              'W' | 'D' | 'L'
            )[])
          : null,
        zone: zone(r.description),
      })),
    })),
    provenance: makeProvenance(P, `${s.league.id}:${s.league.season}:standings`, fetchedAt),
  };
}

export function mapEventsAndDetails(f: AfFixture, fetchedAt: Date) {
  return {
    match: mapFixture(f, fetchedAt),
    events: mapEvents(f, fetchedAt),
    statistics: mapStatistics(f, f.statistics, fetchedAt),
    lineups: mapLineups(f, f.lineups, fetchedAt),
  };
}

export type { AfEvent };
