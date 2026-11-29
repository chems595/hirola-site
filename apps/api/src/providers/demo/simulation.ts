/**
 * Simulation déterministe d'un match de DÉMONSTRATION.
 *
 * Un « script » complet est généré à partir de la graine du match (buts, VAR, cartons,
 * remplacements, prolongations, tirs au but, suspension, abandon, report…). L'état à l'instant t
 * est ensuite une projection pure du script : deux appels au même instant renvoient exactement
 * la même chose, ce qui rend la chaîne synchronisation → diff → notifications testable.
 *
 * Les données produites sont cohérentes entre elles (tirs cadrés ≥ buts, arrêts = tirs cadrés
 * adverses − buts, cartons des statistiques = cartons de la chronologie, etc.).
 */
import type { MatchStatus } from '@pf/domain';
import { Rng } from '../../lib/prng';
import type { DemoPlayer, DemoTeam } from './universe';

export interface DemoFixture {
  id: string;
  competitionId: string;
  seasonYear: number;
  round: string;
  kickoff: Date;
  homeId: string;
  awayId: string;
  knockout: boolean;
  seed: string;
}

type Side = 'home' | 'away';

export interface LineupSlot {
  playerId: string;
  position: 'G' | 'D' | 'M' | 'F';
  row: number;
  col: number;
  captain: boolean;
}

export interface ScriptLineup {
  formation: string;
  starters: LineupSlot[];
  bench: string[];
}

interface ScriptBase {
  id: string;
  side: Side;
  minute: number;
  extra: number | null;
  /** Position de jeu (minutes réelles depuis le coup d'envoi, hors suspension). */
  at: number;
}

export type ScriptEvent =
  | (ScriptBase & {
      type: 'goal';
      kind: 'normal' | 'own_goal' | 'penalty';
      playerId: string;
      assistId: string | null;
      cancelAt: number | null;
      scoreAfter: { home: number; away: number };
    })
  | (ScriptBase & { type: 'var_goal_cancelled'; goalId: string; playerId: string })
  | (ScriptBase & { type: 'missed_penalty'; playerId: string })
  | (ScriptBase & { type: 'card'; kind: 'yellow' | 'second_yellow' | 'red'; playerId: string })
  | (ScriptBase & { type: 'sub'; inId: string; outId: string })
  | (ScriptBase & { type: 'shootout_kick'; order: number; scored: boolean; playerId: string });

export interface FinalStats {
  shots: Record<Side, number>;
  onTarget: Record<Side, number>;
  blocked: Record<Side, number>;
  corners: Record<Side, number>;
  fouls: Record<Side, number>;
  offsides: Record<Side, number>;
  passes: Record<Side, number>;
  passAccuracy: Record<Side, number>;
  possessionHome: number;
  xgPerShot: Record<Side, number>;
}

export interface MatchScript {
  fixture: DemoFixture;
  fate: 'normal' | 'postponed' | 'cancelled' | 'abandoned' | 'time_tbd';
  e1: number;
  e2: number;
  extraTime: boolean;
  shootout: boolean;
  /** Position de jeu de l'abandon. */
  abandonAt: number | null;
  suspension: { at: number; duration: number } | null;
  events: ScriptEvent[];
  lineups: Record<Side, ScriptLineup>;
  stats: FinalStats;
  phases: Phases;
}

interface Phases {
  h1End: number;
  h2Start: number;
  h2End: number;
  etStart: number | null;
  etEnd: number | null;
  penStart: number | null;
  end: number;
}

const FORMATIONS: Record<string, number[]> = {
  '4-3-3': [4, 3, 3],
  '4-2-3-1': [4, 2, 3, 1],
  '4-4-2': [4, 4, 2],
  '3-5-2': [3, 5, 2],
  '3-4-3': [3, 4, 3],
  '5-3-2': [5, 3, 2],
  '4-1-4-1': [4, 1, 4, 1],
};

function buildLineup(rng: Rng, team: DemoTeam): ScriptLineup {
  const formation = rng.pick(Object.keys(FORMATIONS));
  const rows = FORMATIONS[formation]!;
  const pool = {
    G: rng.shuffle(team.players.filter((p) => p.position === 'G')),
    D: rng.shuffle(team.players.filter((p) => p.position === 'D')),
    M: rng.shuffle(team.players.filter((p) => p.position === 'M')),
    F: rng.shuffle(team.players.filter((p) => p.position === 'F')),
  };
  const take = (pos: 'G' | 'D' | 'M' | 'F'): DemoPlayer =>
    pool[pos].shift() ?? pool.M.shift() ?? pool.D.shift() ?? pool.F.shift()!;
  const starters: LineupSlot[] = [
    { playerId: take('G').id, position: 'G', row: 1, col: 1, captain: false },
  ];
  rows.forEach((count, i) => {
    const pos: 'D' | 'M' | 'F' = i === 0 ? 'D' : i === rows.length - 1 ? 'F' : 'M';
    for (let c = 1; c <= count; c++) {
      starters.push({ playerId: take(pos).id, position: pos, row: i + 2, col: c, captain: false });
    }
  });
  starters[rng.int(1, starters.length - 1)]!.captain = true;
  const used = new Set(starters.map((s) => s.playerId));
  const bench = team.players
    .filter((p) => !used.has(p.id))
    .map((p) => p.id)
    .slice(0, 11);
  return { formation, starters, bench };
}

/** Position de jeu (minutes réelles) d'une minute de match. */
function playAt(minute: number, extra: number | null, ph: Phases): number {
  const x = extra ?? 0;
  if (minute <= 45) return minute - 0.5 + x;
  if (minute <= 90) return ph.h2Start + (minute - 46) + 0.5 + x;
  if (ph.etStart === null) return ph.h2End;
  return ph.etStart + (minute - 91) + 0.5 + x;
}

export function generateScript(
  fixture: DemoFixture,
  home: DemoTeam,
  away: DemoTeam,
  now: Date,
): MatchScript {
  const rng = new Rng(fixture.seed);
  const teams = { home, away };
  const e1 = rng.int(1, 4);
  const e2 = rng.int(2, 7);

  // Destin du match
  const roll = rng.next();
  const daysAhead = (fixture.kickoff.getTime() - now.getTime()) / 86_400_000;
  let fate: MatchScript['fate'] = 'normal';
  if (!fixture.knockout && roll < 0.015) fate = 'postponed';
  else if (roll < 0.018) fate = 'cancelled';
  else if (roll < 0.025) fate = 'abandoned';
  if (fate === 'normal' && daysAhead > 10 && rng.chance(0.15)) fate = 'time_tbd';
  const suspension =
    fate === 'normal' && rng.chance(0.02) ? { at: rng.int(20, 80), duration: 12 } : null;

  const lineups = { home: buildLineup(rng, home), away: buildLineup(rng, away) };
  const events: ScriptEvent[] = [];
  let seq = 0;
  const nextId = (): string => `${fixture.id}_e${++seq}`;

  // Phases provisoires (prolongations décidées après les buts du temps réglementaire)
  const ph: Phases = {
    h1End: 45 + e1,
    h2Start: 60 + e1,
    h2End: 105 + e1 + e2,
    etStart: null,
    etEnd: null,
    penStart: null,
    end: 105 + e1 + e2,
  };

  // --- Remplacements ------------------------------------------------------------------------
  const outAt = new Map<string, number>(); // joueur → minute de sortie
  const inAt = new Map<string, number>(); // joueur → minute d'entrée
  for (const side of ['home', 'away'] as const) {
    const lu = lineups[side];
    const outfield = rng.shuffle(
      lu.starters.filter((s) => s.position !== 'G').map((s) => s.playerId),
    );
    const bench = rng.shuffle([...lu.bench]);
    const n = rng.int(3, 5);
    for (let i = 0; i < n; i++) {
      const minute = rng.int(55, 88);
      const outId = outfield[i]!;
      const inId = bench[i]!;
      outAt.set(outId, minute);
      inAt.set(inId, minute);
      events.push({ id: nextId(), type: 'sub', side, minute, extra: null, at: 0, inId, outId });
    }
  }

  const onPitch = (side: Side, minute: number): string[] =>
    [...lineups[side].starters.map((s) => s.playerId), ...lineups[side].bench].filter((id) => {
      const inM = inAt.get(id);
      const isStarter = lineups[side].starters.some((s) => s.playerId === id);
      if (!isStarter && (inM === undefined || inM > minute)) return false;
      const outM = outAt.get(id);
      return outM === undefined || outM > minute;
    });

  // --- Carton rouge direct ----------------------------------------------------------------------
  if (rng.chance(0.07)) {
    const side: Side = rng.chance(0.5) ? 'home' : 'away';
    const minute = rng.int(20, 88);
    const candidates = onPitch(side, minute);
    const playerId = rng.pick(candidates);
    outAt.set(playerId, minute);
    events.push({
      id: nextId(),
      type: 'card',
      kind: 'red',
      side,
      minute,
      extra: null,
      at: 0,
      playerId,
    });
  }

  // --- Buts ---------------------------------------------------------------------------------------
  const lambda = (a: DemoTeam, b: DemoTeam, base: number): number =>
    Math.max(0.15, base * (a.strength / b.strength) ** 0.9);
  const goalsFor = {
    home: rng.poisson(lambda(home, away, 1.5)),
    away: rng.poisson(lambda(away, home, 1.15)),
  };

  const scorerFrom = (side: Side, minute: number, kind: 'normal' | 'penalty'): string => {
    const ids = onPitch(side, minute);
    const weighted = ids.flatMap((id) => {
      const pos = teams[side].players.find((p) => p.id === id)?.position;
      const w = pos === 'F' ? 6 : pos === 'M' ? 3 : pos === 'D' ? 1 : 0;
      return Array.from({ length: kind === 'penalty' && pos === 'G' ? 0 : w }, () => id);
    });
    return rng.pick(weighted.length ? weighted : ids);
  };

  const rawGoals: { side: Side; minute: number; extra: number | null }[] = [];
  for (const side of ['home', 'away'] as const) {
    for (let i = 0; i < goalsFor[side]; i++) {
      const stoppage = rng.chance(0.08);
      const half = rng.chance(0.5) ? 1 : 2;
      const minute = stoppage
        ? half === 1
          ? 45
          : 90
        : half === 1
          ? rng.int(1, 45)
          : rng.int(46, 90);
      const extra = stoppage ? rng.int(1, half === 1 ? e1 : e2) : null;
      rawGoals.push({ side, minute, extra });
    }
  }

  const addGoals = (list: typeof rawGoals): void => {
    list.sort((a, b) => a.minute - b.minute || (a.extra ?? 0) - (b.extra ?? 0));
    for (const g of list) {
      const r = rng.next();
      const kind: 'normal' | 'own_goal' | 'penalty' =
        r < 0.06 ? 'own_goal' : r < 0.15 ? 'penalty' : 'normal';
      const opp: Side = g.side === 'home' ? 'away' : 'home';
      const playerId =
        kind === 'own_goal'
          ? rng.pick(onPitch(opp, g.minute))
          : scorerFrom(g.side, g.minute, kind === 'penalty' ? 'penalty' : 'normal');
      let assistId: string | null = null;
      if (kind === 'normal' && rng.chance(0.7)) {
        const mates = onPitch(g.side, g.minute).filter((id) => id !== playerId);
        assistId = mates.length ? rng.pick(mates) : null;
      }
      const cancelled = kind === 'normal' && rng.chance(0.06);
      events.push({
        id: nextId(),
        type: 'goal',
        kind,
        side: g.side,
        minute: g.minute,
        extra: g.extra,
        at: 0,
        playerId,
        assistId,
        cancelAt: cancelled ? -1 : null, // résolu plus bas une fois les phases connues
        scoreAfter: { home: 0, away: 0 },
      });
    }
  };
  addGoals(rawGoals);

  if (rng.chance(0.15)) {
    const side: Side = rng.chance(0.5) ? 'home' : 'away';
    const minute = rng.int(5, 88);
    events.push({
      id: nextId(),
      type: 'missed_penalty',
      side,
      minute,
      extra: null,
      at: 0,
      playerId: scorerFrom(side, minute, 'penalty'),
    });
  }

  // --- Cartons jaunes (et second jaune) --------------------------------------------------------
  const yellowCount = rng.poisson(3.6);
  const yellowed = new Map<string, number>();
  for (let i = 0; i < yellowCount; i++) {
    const side: Side = rng.chance(0.5) ? 'home' : 'away';
    const minute = rng.int(8, 90);
    const candidates = onPitch(side, minute).filter((id) => !yellowed.has(id));
    if (!candidates.length) continue;
    const playerId = rng.pick(candidates);
    yellowed.set(playerId, minute);
    events.push({
      id: nextId(),
      type: 'card',
      kind: 'yellow',
      side,
      minute,
      extra: null,
      at: 0,
      playerId,
    });
    if (rng.chance(0.05) && minute < 85) {
      const m2 = rng.int(minute + 2, 89);
      if (onPitch(side, m2).includes(playerId)) {
        outAt.set(playerId, m2);
        events.push({
          id: nextId(),
          type: 'card',
          kind: 'second_yellow',
          side,
          minute: m2,
          extra: null,
          at: 0,
          playerId,
        });
      }
    }
  }

  // --- Score réglementaire et prolongations ------------------------------------------------------
  const countGoals = (maxMinute: number): Record<Side, number> => {
    const s = { home: 0, away: 0 };
    for (const e of events)
      if (e.type === 'goal' && e.cancelAt === null && e.minute <= maxMinute) s[e.side]++;
    return s;
  };
  const reg = countGoals(90);
  const extraTime = fixture.knockout && reg.home === reg.away && fate === 'normal';
  if (extraTime) {
    ph.etStart = ph.h2End + 5;
    ph.etEnd = ph.etStart + 31;
    ph.end = ph.etEnd;
    const etGoals: typeof rawGoals = [];
    for (const side of ['home', 'away'] as const) {
      const n = rng.poisson(side === 'home' ? 0.45 : 0.35);
      for (let i = 0; i < n; i++) etGoals.push({ side, minute: rng.int(91, 120), extra: null });
    }
    addGoals(etGoals);
  }
  const afterEt = countGoals(130);
  const shootout = extraTime && afterEt.home === afterEt.away;
  if (shootout) {
    ph.penStart = ph.etEnd! + 3;
    const shooters = {
      home: onPitch('home', 120).filter(
        (id) => !lineups.home.starters.some((s) => s.playerId === id && s.position === 'G'),
      ),
      away: onPitch('away', 120).filter(
        (id) => !lineups.away.starters.some((s) => s.playerId === id && s.position === 'G'),
      ),
    };
    const tally = { home: 0, away: 0 };
    let order = 0;
    for (let i = 0; i < 60; i++) {
      const side: Side = i % 2 === 0 ? 'home' : 'away';
      const scored = rng.chance(0.76);
      if (scored) tally[side]++;
      const list = shooters[side].length
        ? shooters[side]
        : lineups[side].starters.map((s) => s.playerId);
      events.push({
        id: nextId(),
        type: 'shootout_kick',
        side,
        minute: 120,
        extra: null,
        at: ph.penStart + order * 0.8,
        order: ++order,
        scored,
        playerId: list[Math.floor(i / 2) % list.length]!,
      });
      const taken = { home: Math.ceil(order / 2), away: Math.floor(order / 2) };
      if (order <= 10) {
        // Série de 5 : arrêt dès qu'une équipe ne peut plus être rejointe.
        if (
          tally.home > tally.away + (5 - taken.away) ||
          tally.away > tally.home + (5 - taken.home)
        )
          break;
      } else if (order % 2 === 0 && tally.home !== tally.away) {
        break; // mort subite
      }
    }
    ph.end = ph.penStart + order * 0.8 + 1;
  }

  // --- Positions temporelles, annulations VAR et scores successifs -------------------------------
  for (const e of events) if (e.type !== 'shootout_kick') e.at = playAt(e.minute, e.extra, ph);
  const varEvents: ScriptEvent[] = [];
  for (const e of events) {
    if (e.type === 'goal' && e.cancelAt === -1) {
      e.cancelAt = e.at + 2;
      const minute = Math.min(e.minute + 2, e.minute <= 45 ? 45 : e.minute <= 90 ? 90 : 120);
      varEvents.push({
        id: nextId(),
        type: 'var_goal_cancelled',
        side: e.side,
        minute,
        extra: e.extra,
        at: e.cancelAt,
        goalId: e.id,
        playerId: e.playerId,
      });
    }
  }
  events.push(...varEvents);
  events.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const running = { home: 0, away: 0 };
  for (const e of events) {
    if (e.type === 'goal') {
      if (e.cancelAt === null) running[e.side]++;
      e.scoreAfter =
        e.cancelAt === null
          ? { ...running }
          : {
              home: running.home + (e.side === 'home' ? 1 : 0),
              away: running.away + (e.side === 'away' ? 1 : 0),
            };
    }
  }

  const abandonAt = fate === 'abandoned' ? playAt(rng.int(25, 85), null, ph) : null;

  // --- Statistiques finales cohérentes ------------------------------------------------------------
  const nonOgGoals = (side: Side): number =>
    events.filter((e) => e.type === 'goal' && e.side === side && e.kind !== 'own_goal').length;
  const ratio = home.strength / (home.strength + away.strength);
  const shotsH = Math.max(nonOgGoals('home') + 2, rng.poisson(9 + 8 * ratio));
  const shotsA = Math.max(nonOgGoals('away') + 2, rng.poisson(9 + 8 * (1 - ratio)));
  const onT = (shots: number, side: Side): number =>
    Math.max(nonOgGoals(side), Math.round(shots * (0.28 + rng.next() * 0.15)));
  const passesH = rng.int(320, 620);
  const passesA = rng.int(300, 600);
  const possessionHome = Math.round(
    Math.min(72, Math.max(28, 50 + (ratio - 0.5) * 60 + rng.int(-6, 6))),
  );
  const stats: FinalStats = {
    shots: { home: shotsH, away: shotsA },
    onTarget: { home: onT(shotsH, 'home'), away: onT(shotsA, 'away') },
    blocked: { home: rng.int(0, Math.floor(shotsH / 4)), away: rng.int(0, Math.floor(shotsA / 4)) },
    corners: { home: rng.poisson(5 * (0.6 + ratio)), away: rng.poisson(5 * (1.6 - ratio)) },
    fouls: { home: rng.int(7, 17), away: rng.int(7, 17) },
    offsides: { home: rng.poisson(1.8), away: rng.poisson(1.8) },
    passes: { home: passesH, away: passesA },
    passAccuracy: { home: rng.int(72, 91), away: rng.int(70, 90) },
    possessionHome,
    xgPerShot: { home: 0.07 + rng.next() * 0.06, away: 0.07 + rng.next() * 0.06 },
  };

  return {
    fixture,
    fate,
    e1,
    e2,
    extraTime,
    shootout,
    abandonAt,
    suspension,
    events,
    lineups,
    stats,
    phases: ph,
  };
}

// -------------------------------------------------------------------------------------------------
// Projection à l'instant t
// -------------------------------------------------------------------------------------------------

export interface MatchState {
  status: MatchStatus;
  /** Position de jeu courante (minutes), pour filtrer les événements visibles. */
  play: number;
  clock: { elapsed: number; extra: number | null } | null;
  /** Progression des statistiques (0..1). */
  progress: number;
}

export function stateAt(script: MatchScript, now: Date, timeScale = 1): MatchState {
  const ph = script.phases;
  const real = ((now.getTime() - script.fixture.kickoff.getTime()) / 60_000) * timeScale;

  if (script.fate === 'postponed')
    return { status: 'postponed', play: -1, clock: null, progress: 0 };
  if (script.fate === 'cancelled')
    return { status: 'cancelled', play: -1, clock: null, progress: 0 };
  if (script.fate === 'time_tbd') return { status: 'time_tbd', play: -1, clock: null, progress: 0 };
  if (real < 0) return { status: 'scheduled', play: -1, clock: null, progress: 0 };

  let play = real;
  const sus = script.suspension;
  if (sus && real >= sus.at) {
    if (real < sus.at + sus.duration) {
      return {
        status: 'suspended',
        play: sus.at,
        clock: clockFor(sus.at, script),
        progress: progressFor(sus.at, script),
      };
    }
    play = real - sus.duration;
  }

  if (script.abandonAt !== null && play >= script.abandonAt) {
    return {
      status: 'abandoned',
      play: script.abandonAt,
      clock: null,
      progress: progressFor(script.abandonAt, script),
    };
  }
  if (play >= ph.end) {
    const status: MatchStatus = script.shootout
      ? 'finished_after_penalties'
      : script.extraTime
        ? 'finished_after_extra_time'
        : 'finished';
    return { status, play: Number.POSITIVE_INFINITY, clock: null, progress: 1 };
  }
  let status: MatchStatus;
  if (play < ph.h1End) status = 'first_half';
  else if (play < ph.h2Start) status = 'halftime';
  else if (play < ph.h2End) status = 'second_half';
  else if (ph.etStart !== null && play < ph.etStart) status = 'extra_time_break';
  else if (ph.etEnd !== null && play < ph.etEnd) status = 'extra_time';
  else status = 'penalty_shootout';
  const clock =
    status === 'halftime' || status === 'extra_time_break' || status === 'penalty_shootout'
      ? null
      : clockFor(play, script);
  return { status, play, clock, progress: progressFor(play, script) };
}

function clockFor(play: number, script: MatchScript): { elapsed: number; extra: number | null } {
  const ph = script.phases;
  if (play < ph.h1End) {
    const m = Math.floor(play) + 1;
    return m > 45 ? { elapsed: 45, extra: m - 45 } : { elapsed: m, extra: null };
  }
  if (play < ph.h2End || ph.etStart === null) {
    const m = 46 + Math.floor(Math.max(0, play - ph.h2Start));
    return m > 90
      ? { elapsed: 90, extra: Math.min(m - 90, script.e2) }
      : { elapsed: m, extra: null };
  }
  const m = 91 + Math.floor(Math.max(0, play - ph.etStart));
  return m > 120 ? { elapsed: 120, extra: m - 120 } : { elapsed: m, extra: null };
}

function progressFor(play: number, script: MatchScript): number {
  const ph = script.phases;
  if (play <= 0) return 0;
  const total = script.extraTime ? 120 : 90;
  let minutes: number;
  if (play < ph.h1End) minutes = Math.min(45, play);
  else if (play < ph.h2Start) minutes = 45;
  else if (play < ph.h2End) minutes = Math.min(90, 45 + (play - ph.h2Start));
  else if (ph.etStart !== null && play < ph.etStart) minutes = 90;
  else if (ph.etStart !== null) minutes = Math.min(120, 90 + (play - ph.etStart));
  else minutes = 90;
  return Math.min(1, minutes / total);
}
