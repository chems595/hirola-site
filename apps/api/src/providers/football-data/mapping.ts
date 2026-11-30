/**
 * Traduction football-data.org v4 → modèle unifié. Fonctions pures.
 *
 * Principe identique aux autres adaptateurs : une valeur absente ou ambiguë devient `null`,
 * jamais une supposition. Les cotes (`odds`) renvoyées par l'API ne sont JAMAIS reprises (aucun pari).
 */
import {
  compareEvents,
  makeProvenance,
  type Competition,
  type CompetitionRef,
  type CoverageFlags,
  type Kit,
  type LineupPlayer,
  type Match,
  type MatchEvent,
  type MatchLineups,
  type MatchStatus,
  type PersonRef,
  type Player,
  type Standings,
  type TeamLineup,
  type TeamRef,
  type TopScorerRow,
} from '@pf/domain';
import type {
  FdCompetition,
  FdLineupPlayer,
  FdMatch,
  FdMatchTeam,
  FdPerson,
  FdPersonRef,
  FdScorePair,
  FdScorer,
  FdStandings,
  FdTeamRef,
} from './types';

const P = 'football-data' as const;

/** Écussons du fournisseur : usage privé uniquement (même règle que pour API-Football). */
let providerImages = false;
export function configureFootballDataImages(enabled: boolean): void {
  providerImages = enabled;
}
const img = (url: string | null | undefined): string | null => (providerImages && url ? url : null);

export const fdIds = {
  match: (n: number | string) => `m_fd_${n}`,
  team: (n: number | string) => `t_fd_${n}`,
  player: (n: number | string) => `p_fd_${n}`,
  competition: (n: number | string) => `c_fd_${n}`,
  external: (internal: string): string | null => /^[mtpc]_fd_(\d+)$/.exec(internal)?.[1] ?? null,
};

// ---------------------------------------------------------------------------------------------
// Couleurs de club (« Red / White ») → maillots
// ---------------------------------------------------------------------------------------------

const COLORS: Record<string, string> = {
  red: '#D2122E',
  white: '#F4F5F7',
  black: '#14161A',
  blue: '#1F4E9E',
  'royal blue': '#1D4FB8',
  'navy blue': '#14244A',
  navy: '#14244A',
  'dark blue': '#14305E',
  'sky blue': '#6CABDD',
  'light blue': '#7EB6E6',
  claret: '#7A1E3A',
  burgundy: '#7A1E3A',
  maroon: '#6E1423',
  'wine red': '#7A1E3A',
  granate: '#7A1E3A',
  yellow: '#F7D417',
  gold: '#C9A227',
  amber: '#F2A900',
  green: '#1E8C45',
  'dark green': '#145A32',
  'light green': '#6CC24A',
  orange: '#F26B1D',
  purple: '#5B2C83',
  violet: '#5B2C83',
  grey: '#8A9099',
  gray: '#8A9099',
  silver: '#B8BDC4',
  brown: '#6B4226',
  pink: '#E85A9B',
  turquoise: '#1FB5AD',
  cream: '#EFE6CF',
};

function colorName(raw: string): string | null {
  const key = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return COLORS[key] ?? null;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** « Sky Blue / White » → maillot ciel, détails blancs. Couleur inconnue ⇒ pas de maillot inventé. */
export function kitFromClubColors(clubColors: string | null | undefined): Kit | null {
  if (!clubColors) return null;
  const parts = clubColors
    .split(/\s*[/,&]\s*|\s+and\s+/i)
    .map(colorName)
    .filter((c): c is string => c !== null);
  const primary = parts[0];
  if (!primary) return null;
  const secondary =
    parts.find((c) => c !== primary) ?? (luminance(primary) > 0.6 ? '#14161A' : '#F4F5F7');
  return {
    primary,
    secondary,
    number: luminance(primary) > 0.6 ? '#14161A' : '#FFFFFF',
    pattern: 'plain',
  };
}

// ---------------------------------------------------------------------------------------------
// Références
// ---------------------------------------------------------------------------------------------

/** Couleurs connues par équipe (remplies au fil des réponses `/teams`). */
export type ColorBook = ReadonlyMap<number, Kit>;

export function teamRef(t: FdTeamRef, colors?: ColorBook): TeamRef {
  const kit = t.id !== null ? (colors?.get(t.id) ?? null) : null;
  return {
    id: fdIds.team(t.id ?? 0),
    name: t.name ?? '—',
    shortName: t.shortName ?? t.name ?? '—',
    code: t.tla ?? null,
    logoUrl: img(t.crest),
    color: kit?.primary ?? null,
    ...(kit ? { kit } : {}),
  };
}

const person = (p: FdPersonRef | null | undefined): PersonRef | null =>
  p?.id ? { id: fdIds.player(p.id), name: p.name ?? '—', photoUrl: null } : null;

/** Rang éditorial par code de compétition (offre gratuite : 12 compétitions). */
const TIERS: Record<string, number> = {
  CL: 1,
  WC: 1,
  EC: 1,
  PL: 1,
  PD: 1,
  SA: 1,
  BL1: 1,
  FL1: 1,
  DED: 2,
  PPL: 2,
  BSA: 2,
  ELC: 3,
};

function competitionType(type: string): 'league' | 'cup' {
  return type === 'LEAGUE' ? 'league' : 'cup';
}

export function competitionRef(
  c: { id: number; name: string; code: string; type: string; emblem: string | null },
  area?: { name: string; code: string | null } | null,
): CompetitionRef {
  return {
    id: fdIds.competition(c.id),
    name: c.name,
    shortName: c.name,
    type: competitionType(c.type),
    gender: 'men',
    country: { code: area?.code ?? area?.name ?? 'WORLD', name: area?.name ?? '—' },
    logoUrl: img(c.emblem),
    tier: TIERS[c.code] ?? 10,
  };
}

/** Ce que l'offre gratuite fournit réellement (pas d'événements ni de compositions garantis). */
export function coverageFor(c: FdCompetition): CoverageFlags {
  return {
    liveScores: true,
    events: false,
    lineups: false,
    matchStatistics: false,
    playerStatistics: false,
    standings: c.type === 'LEAGUE' || c.code === 'CL',
    topScorers: true,
    topAssists: false,
    injuries: false,
    transfers: false,
  };
}

export function mapCompetition(c: FdCompetition): Competition {
  const s = c.currentSeason;
  const label = s?.startDate
    ? s.endDate && s.endDate.slice(0, 4) !== s.startDate.slice(0, 4)
      ? `${s.startDate.slice(0, 4)}-${s.endDate.slice(2, 4)}`
      : s.startDate.slice(0, 4)
    : '—';
  return {
    ...competitionRef(c, c.area),
    externalIds: { [P]: String(c.id) },
    currentSeason: s
      ? {
          id: `${fdIds.competition(c.id)}_${s.id}`,
          label,
          startDate: s.startDate,
          endDate: s.endDate,
        }
      : null,
  } as Competition;
}

// ---------------------------------------------------------------------------------------------
// Matchs
// ---------------------------------------------------------------------------------------------

const STAGES: Record<string, string> = {
  LEAGUE_STAGE: 'Phase de ligue',
  GROUP_STAGE: 'Phase de groupes',
  PLAYOFFS: 'Barrages',
  LAST_32: 'Seizièmes de finale',
  LAST_16: 'Huitièmes de finale',
  QUARTER_FINALS: 'Quarts de finale',
  SEMI_FINALS: 'Demi-finales',
  THIRD_PLACE: 'Match pour la 3e place',
  FINAL: 'Finale',
};

function roundLabel(m: FdMatch): string | null {
  const stage = m.stage ?? '';
  if (
    (stage === 'REGULAR_SEASON' || stage === 'LEAGUE_STAGE' || stage === 'GROUP_STAGE') &&
    m.matchday
  )
    return stage === 'REGULAR_SEASON'
      ? `Journée ${m.matchday}`
      : `${STAGES[stage]} · Journée ${m.matchday}`;
  return STAGES[stage] ?? (m.matchday ? `Journée ${m.matchday}` : null);
}

const minuteOf = (m: FdMatch): number | null => {
  const v = typeof m.minute === 'string' ? Number.parseInt(m.minute, 10) : m.minute;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
};

export function mapStatus(m: FdMatch): MatchStatus {
  switch (m.status) {
    case 'SCHEDULED':
    case 'TIMED':
      return 'scheduled';
    case 'IN_PLAY': {
      const min = minuteOf(m);
      return min === null ? 'live_unknown_phase' : min <= 45 ? 'first_half' : 'second_half';
    }
    case 'LIVE':
      return 'live_unknown_phase';
    case 'PAUSED':
      return 'halftime';
    case 'EXTRA_TIME':
      return 'extra_time';
    case 'PENALTY_SHOOTOUT':
      return 'penalty_shootout';
    case 'FINISHED':
      return m.score.duration === 'PENALTY_SHOOTOUT'
        ? 'finished_after_penalties'
        : m.score.duration === 'EXTRA_TIME'
          ? 'finished_after_extra_time'
          : 'finished';
    case 'AWARDED':
      return 'awarded';
    case 'SUSPENDED':
      return 'suspended';
    case 'POSTPONED':
      return 'postponed';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'unknown';
  }
}

const pair = (x: FdScorePair | null | undefined) =>
  !x || (x.home === null && x.away === null) ? null : { home: x.home, away: x.away };

const add = (a: FdScorePair | null | undefined, b: FdScorePair | null | undefined) =>
  a && b && a.home !== null && a.away !== null && b.home !== null && b.away !== null
    ? { home: a.home + b.home, away: a.away + b.away }
    : null;

export function mapMatch(m: FdMatch, fetchedAt: Date, colors?: ColorBook): Match {
  const status = mapStatus(m);
  const started = !['scheduled', 'time_tbd', 'postponed', 'cancelled', 'unknown'].includes(status);
  const sc = m.score;
  // Avec prolongation, `fullTime` peut inclure les tirs au but : on reconstruit le score du jeu
  // (temps réglementaire + prolongation) quand le détail existe.
  const played =
    sc.duration === 'REGULAR'
      ? pair(sc.fullTime)
      : (add(sc.regularTime, sc.extraTime) ?? pair(sc.regularTime) ?? pair(sc.fullTime));
  const redCards = { home: 0, away: 0 };
  for (const b of m.bookings ?? []) {
    if (b.card === 'RED' || b.card === 'YELLOW_RED') {
      if (b.team.id === m.homeTeam.id) redCards.home++;
      else if (b.team.id === m.awayTeam.id) redCards.away++;
    }
  }
  const at = fetchedAt.toISOString();
  const minute = minuteOf(m);
  const referee = m.referees?.find((r) => r.type === 'REFEREE')?.name ?? null;
  return {
    id: fdIds.match(m.id),
    competition: competitionRef(m.competition, m.area ?? null),
    season: {
      id: `${fdIds.competition(m.competition.id)}_${m.season.id}`,
      label: m.season.startDate?.slice(0, 4) ?? '—',
      startDate: m.season.startDate,
      endDate: m.season.endDate,
    },
    round: roundLabel(m),
    kickoff: new Date(m.utcDate).toISOString(),
    status,
    clock:
      minute !== null &&
      ['first_half', 'second_half', 'extra_time', 'live_unknown_phase'].includes(status)
        ? { elapsed: minute, extra: m.injuryTime ?? null, measuredAt: at }
        : null,
    home: teamRef(m.homeTeam, colors),
    away: teamRef(m.awayTeam, colors),
    score: {
      current: started ? (played ?? { home: null, away: null }) : { home: null, away: null },
      halftime: pair(sc.halfTime),
      fulltime: status.startsWith('finished') ? (pair(sc.regularTime) ?? played) : null,
      extraTime: pair(sc.extraTime),
      penalties: pair(sc.penalties),
    },
    winner:
      sc.winner === 'HOME_TEAM'
        ? 'home'
        : sc.winner === 'AWAY_TEAM'
          ? 'away'
          : sc.winner === 'DRAW'
            ? 'draw'
            : null,
    venue: m.venue ? { id: null, name: m.venue, city: null, capacity: null } : null,
    referee,
    redCards,
    hasLineups: (m.homeTeam.lineup?.length ?? 0) >= 11 && (m.awayTeam.lineup?.length ?? 0) >= 11,
    externalIds: { [P]: String(m.id) },
    provenance: makeProvenance(P, String(m.id), fetchedAt, {
      ...(m.lastUpdated ? { sourceUpdatedAt: m.lastUpdated } : {}),
    }),
    updatedAt: at,
  };
}

/** Événements, uniquement s'ils sont fournis (selon l'offre). */
export function mapEvents(m: FdMatch, fetchedAt: Date): MatchEvent[] {
  const prov = (k: string) => makeProvenance(P, `${m.id}:${k}`, fetchedAt);
  const side = (teamId: number | null) =>
    teamId === m.homeTeam.id ? 'home' : teamId === m.awayTeam.id ? 'away' : null;
  const out: MatchEvent[] = [];
  for (const [i, g] of (m.goals ?? []).entries()) {
    const s = side(g.team.id);
    if (!s || g.minute === null) continue;
    out.push({
      id: `fd_${m.id}_g${i}`,
      type: 'goal',
      kind: g.type === 'OWN' ? 'own_goal' : g.type === 'PENALTY' ? 'penalty' : 'normal',
      minute: g.minute,
      extraMinute: g.injuryTime ?? null,
      side: s,
      player: person(g.scorer),
      assist: person(g.assist),
      scoreAfter:
        g.score && g.score.home !== null && g.score.away !== null
          ? { home: g.score.home, away: g.score.away }
          : null,
      cancelled: false,
      provenance: prov(`g${i}`),
    });
  }
  for (const [i, b] of (m.bookings ?? []).entries()) {
    const s = side(b.team.id);
    if (!s || b.minute === null) continue;
    out.push({
      id: `fd_${m.id}_c${i}`,
      type: 'card',
      kind: b.card === 'RED' ? 'red' : b.card === 'YELLOW_RED' ? 'second_yellow' : 'yellow',
      minute: b.minute,
      extraMinute: null,
      side: s,
      player: person(b.player),
      reason: null,
      provenance: prov(`c${i}`),
    });
  }
  for (const [i, x] of (m.substitutions ?? []).entries()) {
    const s = side(x.team.id);
    if (!s || x.minute === null) continue;
    out.push({
      id: `fd_${m.id}_s${i}`,
      type: 'substitution',
      minute: x.minute,
      extraMinute: null,
      side: s,
      playerIn: person(x.playerIn),
      playerOut: person(x.playerOut),
      provenance: prov(`s${i}`),
    });
  }
  return out.sort(compareEvents);
}

const position = (p: string | null | undefined): 'G' | 'D' | 'M' | 'F' | null => {
  if (!p) return null;
  if (/goal/i.test(p)) return 'G';
  if (/back|defen[cs]e|defender/i.test(p)) return 'D';
  if (/midfield/i.test(p)) return 'M';
  if (/forward|offence|attack|wing|striker/i.test(p)) return 'F';
  return null;
};

function lineupPlayer(p: FdLineupPlayer): LineupPlayer | null {
  if (!p.id) return null;
  return {
    player: { id: fdIds.player(p.id), name: p.name ?? '—', photoUrl: null },
    number: p.shirtNumber,
    position: position(p.position),
    // Pas de grille fournie : le terrain graphique n'est pas dessiné (aucun placement inventé).
    grid: null,
    captain: false,
  };
}

function teamLineup(t: FdMatchTeam, colors?: ColorBook): TeamLineup {
  return {
    team: teamRef(t, colors),
    formation: t.formation ?? null,
    coach: person(t.coach),
    starters: (t.lineup ?? []).map(lineupPlayer).filter((x): x is LineupPlayer => x !== null),
    substitutes: (t.bench ?? []).map(lineupPlayer).filter((x): x is LineupPlayer => x !== null),
  };
}

export function mapLineups(m: FdMatch, fetchedAt: Date, colors?: ColorBook): MatchLineups | null {
  if ((m.homeTeam.lineup?.length ?? 0) < 11 || (m.awayTeam.lineup?.length ?? 0) < 11) return null;
  return {
    matchId: fdIds.match(m.id),
    kind: 'confirmed',
    home: teamLineup(m.homeTeam, colors),
    away: teamLineup(m.awayTeam, colors),
    provenance: makeProvenance(P, `${m.id}:lineups`, fetchedAt),
  };
}

// ---------------------------------------------------------------------------------------------
// Classements, buteurs, joueurs
// ---------------------------------------------------------------------------------------------

export function mapStandings(s: FdStandings, fetchedAt: Date, colors?: ColorBook): Standings {
  const totals = s.standings.filter((g) => g.type === 'TOTAL');
  return {
    competitionId: fdIds.competition(s.competition.id),
    seasonId: `${fdIds.competition(s.competition.id)}_${s.season.id}`,
    groups: totals.map((g) => ({
      name: g.group ? g.group.replace(/_/g, ' ').replace(/^GROUP /, 'Groupe ') : null,
      rows: g.table.map((r) => ({
        rank: r.position,
        team: teamRef(r.team, colors),
        played: r.playedGames,
        won: r.won,
        drawn: r.draw,
        lost: r.lost,
        goalsFor: r.goalsFor,
        goalsAgainst: r.goalsAgainst,
        goalDifference: r.goalDifference,
        points: r.points,
        form: r.form
          ? (r.form.split(/[,\s]*/).filter((c) => c === 'W' || c === 'D' || c === 'L') as (
              'W' | 'D' | 'L'
            )[])
          : null,
        // La source n'indique pas les zones (Europe, relégation) : rien n'est supposé.
        zone: null,
      })),
    })),
    provenance: makeProvenance(P, `${s.competition.id}:${s.season.id}:standings`, fetchedAt),
  };
}

export function mapScorers(rows: FdScorer[], colors?: ColorBook): TopScorerRow[] {
  return rows.map((r, i) => ({
    rank: i + 1,
    player: { id: fdIds.player(r.player.id), name: r.player.name, photoUrl: null },
    team: teamRef(r.team, colors),
    goals: r.goals ?? 0,
    assists: r.assists ?? null,
    penalties: r.penalties ?? null,
    appearances: r.playedMatches ?? null,
  }));
}

export function mapPerson(p: FdPerson, team: TeamRef | null, fetchedAt: Date): Player {
  return {
    id: fdIds.player(p.id),
    name: p.name,
    firstName: p.firstName ?? null,
    lastName: p.lastName ?? null,
    photoUrl: null,
    nationality: p.nationality ? { code: p.nationality, name: p.nationality } : null,
    birthDate: p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : null,
    heightCm: null,
    preferredFoot: null,
    position: position(p.position ?? p.section),
    currentTeam: team,
    shirtNumber: p.shirtNumber ?? null,
    career: [],
    seasonStats: [],
    marketValue: null,
    marketValueHistory: [],
    externalIds: { [P]: String(p.id) },
    provenance: makeProvenance(P, String(p.id), fetchedAt),
  };
}
