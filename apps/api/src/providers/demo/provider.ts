/**
 * Fournisseur de DÉMONSTRATION (développement uniquement — refusé en production par la config).
 * Implémente exactement le même contrat qu'un fournisseur réel ; ses données traversent la même
 * chaîne (synchronisation → diff → stockage → temps réel → notifications).
 */
import {
  makeProvenance,
  normalizeText,
  type CardEvent,
  type Competition,
  type CompetitionRef,
  type CoverageFlags,
  type Match,
  type MatchEvent,
  type MatchLineups,
  type MatchStatistics,
  type PersonRef,
  type Player,
  type PlayerSeasonStats,
  type Standings,
  type StandingRow,
  type Team,
  type TeamLineup,
  type TeamRef,
  type TopScorerRow,
  type Transfer,
  resolveAwayKit,
} from '@pf/domain';
import type {
  CompetitionWithCoverage,
  FootballDataProvider,
  MatchDetailPayload,
  ProviderHealth,
} from '../types';
import { DemoSchedule, seasonLabel, seasonOf, seasonStart } from './schedule';
import { stateAt, type DemoFixture, type MatchScript } from './simulation';
import {
  buildUniverse,
  type DemoCompetitionDef,
  type DemoPlayer,
  type DemoTeam,
  type DemoUniverse,
} from './universe';

const FULL_COVERAGE: CoverageFlags = {
  liveScores: true,
  events: true,
  lineups: true,
  matchStatistics: true,
  playerStatistics: true,
  standings: true,
  topScorers: true,
  topAssists: true,
  injuries: false,
  transfers: true,
};

export interface DemoProviderOptions {
  seed: string;
  timeScale: number;
  stressMatches: number;
  now?: () => Date;
}

export class DemoProvider implements FootballDataProvider {
  readonly id = 'demo' as const;
  readonly environment = 'demo' as const;
  readonly universe: DemoUniverse;
  readonly schedule: DemoSchedule;
  private readonly now: () => Date;

  constructor(private readonly opts: DemoProviderOptions) {
    this.universe = buildUniverse(opts.seed);
    this.schedule = new DemoSchedule(this.universe, opts.seed, opts.stressMatches);
    this.now = opts.now ?? (() => new Date());
  }

  // ---------------------------------------------------------------------------------------------
  // Construction des objets du domaine
  // ---------------------------------------------------------------------------------------------

  private prov(externalId: string, at: Date) {
    return makeProvenance('demo', externalId, at);
  }

  private teamRef(t: DemoTeam): TeamRef {
    return {
      id: t.id,
      name: t.name,
      shortName: t.shortName,
      code: t.code,
      logoUrl: null,
      color: t.color,
      kit: t.kit,
    };
  }

  private personRef(p: DemoPlayer | undefined): PersonRef | null {
    return p ? { id: p.id, name: p.name, photoUrl: null, illustration: p.illustration } : null;
  }

  private compRef(c: DemoCompetitionDef): CompetitionRef {
    return {
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      type: c.type,
      gender: c.gender,
      country: c.country,
      logoUrl: null,
      tier: c.tier,
    };
  }

  private competition(c: DemoCompetitionDef, now: Date): Competition {
    const season = seasonOf(now);
    return {
      ...this.compRef(c),
      externalIds: { demo: c.id },
      currentSeason: {
        id: `${c.id}_${season}`,
        label:
          c.format === 'league' || c.format === 'knockout'
            ? seasonLabel(season)
            : String(now.getUTCFullYear()),
        startDate: seasonStart(season).toISOString().slice(0, 10),
        endDate: null,
      },
    };
  }

  private player(id: string): DemoPlayer | undefined {
    return this.universe.players.get(id);
  }

  private visibleEvents(script: MatchScript, play: number): MatchEvent[] {
    const out: MatchEvent[] = [];
    const at = this.now();
    for (const e of script.events) {
      if (e.at > play) continue;
      const base = {
        id: e.id,
        minute: e.minute,
        extraMinute: e.extra,
        side: e.side,
        provenance: this.prov(e.id, at),
      };
      switch (e.type) {
        case 'goal':
          out.push({
            ...base,
            type: 'goal',
            kind: e.kind,
            player: this.personRef(this.player(e.playerId)),
            assist: e.assistId ? this.personRef(this.player(e.assistId)) : null,
            scoreAfter: e.scoreAfter,
            cancelled: e.cancelAt !== null && e.cancelAt <= play,
          });
          break;
        case 'var_goal_cancelled':
          out.push({
            ...base,
            type: 'var',
            decision: 'goal_cancelled',
            player: this.personRef(this.player(e.playerId)),
            detail: null,
          });
          break;
        case 'missed_penalty':
          out.push({
            ...base,
            type: 'missed_penalty',
            player: this.personRef(this.player(e.playerId)),
          });
          break;
        case 'card':
          out.push({
            ...base,
            type: 'card',
            kind: e.kind,
            player: this.personRef(this.player(e.playerId)),
            reason: null,
          } satisfies CardEvent);
          break;
        case 'sub':
          out.push({
            ...base,
            type: 'substitution',
            playerIn: this.personRef(this.player(e.inId)),
            playerOut: this.personRef(this.player(e.outId)),
          });
          break;
        case 'shootout_kick':
          out.push({
            ...base,
            type: 'shootout_kick',
            order: e.order,
            scored: e.scored,
            player: this.personRef(this.player(e.playerId)),
          });
          break;
      }
    }
    return out;
  }

  private buildMatch(
    f: DemoFixture,
    now: Date,
  ): { match: Match; events: MatchEvent[]; script: MatchScript; progress: number } {
    const script = this.schedule.script(f, now);
    const st = stateAt(script, now, this.opts.timeScale);
    const comp = this.schedule.competition(f.competitionId)!;
    const home = this.universe.teams.get(f.homeId)!;
    const away = this.universe.teams.get(f.awayId)!;
    const events = st.play >= 0 ? this.visibleEvents(script, st.play) : [];
    const started = st.play >= 0;

    const goals = (filter: (e: MatchEvent) => boolean) => {
      if (!started) return { home: null, away: null };
      const s = { home: 0, away: 0 };
      for (const e of events) if (e.type === 'goal' && !e.cancelled && filter(e)) s[e.side]++;
      return s;
    };
    const ph = script.phases;
    const current = goals(() => true);
    const halftime = started && st.play >= ph.h1End ? goals((e) => e.minute <= 45) : null;
    const fulltime = started && st.play >= ph.h2End ? goals((e) => e.minute <= 90) : null;
    const extraTime =
      script.extraTime && ph.etEnd !== null && st.play >= ph.etEnd
        ? goals((e) => e.minute > 90)
        : null;
    let penalties = null as { home: number; away: number } | null;
    if (script.shootout && ph.penStart !== null && st.play >= ph.penStart) {
      penalties = { home: 0, away: 0 };
      for (const e of events) if (e.type === 'shootout_kick' && e.scored) penalties[e.side]++;
    }
    const red = { home: 0, away: 0 };
    for (const e of events) if (e.type === 'card' && e.kind !== 'yellow') red[e.side]++;

    let winner: Match['winner'] = null;
    if (st.status.startsWith('finished') && current.home !== null && current.away !== null) {
      if (penalties && current.home === current.away)
        winner = penalties.home > penalties.away ? 'home' : 'away';
      else
        winner =
          current.home > current.away ? 'home' : current.home < current.away ? 'away' : 'draw';
    }

    const lineupsPublished =
      now.getTime() >= f.kickoff.getTime() - 60 * 60_000 &&
      script.fate !== 'postponed' &&
      script.fate !== 'cancelled';
    const match: Match = {
      id: f.id,
      competition: this.compRef(comp),
      season: {
        id: `${comp.id}_${f.seasonYear}`,
        label: seasonLabel(f.seasonYear),
        startDate: null,
        endDate: null,
      },
      round: f.round,
      kickoff: f.kickoff.toISOString(),
      status: st.status,
      clock: st.clock ? { ...st.clock, measuredAt: now.toISOString() } : null,
      home: this.teamRef(home),
      away: this.teamRef(away),
      score: { current, halftime, fulltime, extraTime, penalties },
      winner,
      venue: {
        id: null,
        name: home.venue.name,
        city: home.venue.city,
        capacity: home.venue.capacity,
      },
      referee: null,
      redCards: red,
      hasLineups: lineupsPublished,
      externalIds: { demo: f.id },
      provenance: this.prov(f.id, now),
      updatedAt: now.toISOString(),
    };
    return { match, events, script, progress: st.progress };
  }

  private statistics(
    matchId: string,
    script: MatchScript,
    events: MatchEvent[],
    progress: number,
    now: Date,
  ): MatchStatistics | null {
    if (progress <= 0) return null;
    const s = script.stats;
    const p = progress;
    const scale = (v: number): number => Math.floor(v * p);
    const goalsNonOg = { home: 0, away: 0 };
    const cards = { yellow: { home: 0, away: 0 }, red: { home: 0, away: 0 } };
    for (const e of events) {
      if (e.type === 'goal' && e.kind !== 'own_goal') goalsNonOg[e.side]++;
      if (e.type === 'card') (e.kind === 'yellow' ? cards.yellow : cards.red)[e.side]++;
    }
    const on = {
      home: Math.max(goalsNonOg.home, scale(s.onTarget.home)),
      away: Math.max(goalsNonOg.away, scale(s.onTarget.away)),
    };
    const blocked = { home: scale(s.blocked.home), away: scale(s.blocked.away) };
    const total = {
      home: Math.max(on.home + blocked.home, scale(s.shots.home)),
      away: Math.max(on.away + blocked.away, scale(s.shots.away)),
    };
    const goalsAgainst = (side: 'home' | 'away'): number =>
      events.filter(
        (e) => e.type === 'goal' && !e.cancelled && e.side !== side && e.kind !== 'own_goal',
      ).length;
    const passes = { home: scale(s.passes.home), away: scale(s.passes.away) };
    const line = (
      key: MatchStatistics['lines'][number]['key'],
      unit: MatchStatistics['lines'][number]['unit'],
      home: number,
      away: number,
    ) => ({ key, unit, home, away });
    return {
      matchId,
      provenance: this.prov(`${matchId}:stats`, now),
      lines: [
        line('possession', 'percent', s.possessionHome, 100 - s.possessionHome),
        line(
          'expected_goals',
          'decimal',
          Math.round(total.home * s.xgPerShot.home * 100) / 100,
          Math.round(total.away * s.xgPerShot.away * 100) / 100,
        ),
        line('total_shots', 'count', total.home, total.away),
        line('shots_on_target', 'count', on.home, on.away),
        line(
          'shots_off_target',
          'count',
          total.home - on.home - blocked.home,
          total.away - on.away - blocked.away,
        ),
        line('blocked_shots', 'count', blocked.home, blocked.away),
        line('corners', 'count', scale(s.corners.home), scale(s.corners.away)),
        line('fouls', 'count', scale(s.fouls.home), scale(s.fouls.away)),
        line('offsides', 'count', scale(s.offsides.home), scale(s.offsides.away)),
        line('yellow_cards', 'count', cards.yellow.home, cards.yellow.away),
        line('red_cards', 'count', cards.red.home, cards.red.away),
        line(
          'goalkeeper_saves',
          'count',
          Math.max(0, on.away - goalsAgainst('home')),
          Math.max(0, on.home - goalsAgainst('away')),
        ),
        line('total_passes', 'count', passes.home, passes.away),
        line(
          'accurate_passes',
          'count',
          Math.round((passes.home * s.passAccuracy.home) / 100),
          Math.round((passes.away * s.passAccuracy.away) / 100),
        ),
        line('pass_accuracy', 'percent', s.passAccuracy.home, s.passAccuracy.away),
      ],
    };
  }

  private lineups(f: DemoFixture, script: MatchScript, now: Date): MatchLineups {
    const side = (key: 'home' | 'away'): TeamLineup => {
      const team = this.universe.teams.get(key === 'home' ? f.homeId : f.awayId)!;
      const lu = script.lineups[key];
      const toLp = (id: string, slot?: (typeof lu.starters)[number]) => {
        const p = this.player(id)!;
        return {
          player: this.personRef(p)!,
          number: p.number,
          position: slot?.position ?? p.position,
          grid: slot ? { row: slot.row, col: slot.col } : null,
          captain: slot?.captain ?? false,
        };
      };
      // Gardien : maillot inversé, comme sur un vrai terrain.
      const gk = {
        ...team.kit,
        primary: team.kit.secondary === '#FFFFFF' ? '#2B2F36' : team.kit.secondary,
        secondary: team.kit.primary,
        number: '#FFFFFF',
        pattern: 'plain' as const,
      };
      // Visiteurs : tenue alternative si les couleurs se confondent avec celles des locaux.
      const kit =
        key === 'away'
          ? resolveAwayKit(this.universe.teams.get(f.homeId)!.kit, team.kit)
          : team.kit;
      return {
        team: this.teamRef(team),
        kit,
        goalkeeperKit: gk,
        formation: lu.formation,
        coach: { id: `${team.id}_coach`, name: team.coach, photoUrl: null },
        starters: lu.starters.map((s) => toLp(s.playerId, s)),
        substitutes: lu.bench.map((id) => toLp(id)),
      };
    };
    return {
      matchId: f.id,
      kind: 'confirmed',
      home: side('home'),
      away: side('away'),
      provenance: this.prov(`${f.id}:lineups`, now),
    };
  }

  // ---------------------------------------------------------------------------------------------
  // Contrat fournisseur
  // ---------------------------------------------------------------------------------------------

  async listCompetitions(): Promise<CompetitionWithCoverage[]> {
    const now = this.now();
    return this.universe.competitions
      .filter((c) => c.format !== 'friendlies' || this.opts.stressMatches > 0)
      .map((c) => ({
        competition: this.competition(c, now),
        coverage: c.format === 'league' ? FULL_COVERAGE : { ...FULL_COVERAGE, standings: false },
      }));
  }

  async getMatchesByUtcDate(date: string): Promise<Match[]> {
    const now = this.now();
    return this.schedule.fixturesOnUtcDate(date, now).map((f) => this.buildMatch(f, now).match);
  }

  async getLiveMatches(): Promise<Match[]> {
    const now = this.now();
    const keys = new Set([
      new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10),
      now.toISOString().slice(0, 10),
    ]);
    const out: Match[] = [];
    for (const k of keys) {
      for (const f of this.schedule.fixturesOnUtcDate(k, now)) {
        if (f.kickoff.getTime() > now.getTime()) continue;
        const m = this.buildMatch(f, now).match;
        if (
          [
            'live',
            'first_half',
            'halftime',
            'second_half',
            'extra_time_break',
            'extra_time',
            'penalty_shootout',
            'suspended',
            'interrupted',
          ].includes(m.status)
        )
          out.push(m);
      }
    }
    return out;
  }

  async getMatchDetails(ids: readonly string[]): Promise<MatchDetailPayload[]> {
    const now = this.now();
    const out: MatchDetailPayload[] = [];
    for (const id of ids) {
      const f = this.schedule.fixtureById(id, now);
      if (!f) continue;
      const { match, events, script, progress } = this.buildMatch(f, now);
      out.push({
        match,
        events,
        statistics: this.statistics(id, script, events, progress, now),
        lineups: match.hasLineups ? this.lineups(f, script, now) : null,
      });
    }
    return out;
  }

  private finishedLeagueResults(comp: DemoCompetitionDef, season: number, now: Date) {
    const results: { f: DemoFixture; home: number; away: number; script: MatchScript }[] = [];
    for (const f of this.schedule.seasonFixtures(comp, season, now)) {
      const { match, script } = this.buildMatch(f, now);
      if (
        match.status === 'finished' ||
        match.status === 'finished_after_extra_time' ||
        match.status === 'finished_after_penalties'
      ) {
        results.push({
          f,
          home: match.score.current.home ?? 0,
          away: match.score.current.away ?? 0,
          script,
        });
      }
    }
    return results.sort((a, b) => a.f.kickoff.getTime() - b.f.kickoff.getTime());
  }

  async getStandings(competitionId: string): Promise<Standings | null> {
    const comp = this.schedule.competition(competitionId);
    if (!comp || comp.format !== 'league') return null;
    const now = this.now();
    const season = seasonOf(now);
    const rows = new Map<string, StandingRow>();
    for (const id of comp.teamIds) {
      rows.set(id, {
        rank: 0,
        team: this.teamRef(this.universe.teams.get(id)!),
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
        form: [],
        zone: null,
      });
    }
    for (const r of this.finishedLeagueResults(comp, season, now)) {
      const h = rows.get(r.f.homeId)!;
      const a = rows.get(r.f.awayId)!;
      for (const [row, gf, ga] of [
        [h, r.home, r.away],
        [a, r.away, r.home],
      ] as const) {
        row.played++;
        row.goalsFor += gf;
        row.goalsAgainst += ga;
        const res = gf > ga ? 'W' : gf === ga ? 'D' : 'L';
        if (res === 'W') {
          row.won++;
          row.points += 3;
        } else if (res === 'D') {
          row.drawn++;
          row.points += 1;
        } else row.lost++;
        row.form!.push(res);
      }
    }
    const list = [...rows.values()];
    for (const r of list) {
      r.goalDifference = r.goalsFor - r.goalsAgainst;
      r.form = r.form!.slice(-5);
    }
    list.sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.team.name.localeCompare(b.team.name),
    );
    const n = list.length;
    list.forEach((r, i) => {
      r.rank = i + 1;
      if (i < 4) r.zone = { kind: 'continental', label: 'Qualification Continental Champions Cup' };
      else if (i >= n - 3) r.zone = { kind: 'relegation', label: 'Relégation' };
    });
    return {
      competitionId,
      seasonId: `${competitionId}_${season}`,
      groups: [{ name: null, rows: list }],
      provenance: this.prov(`${competitionId}:standings`, now),
    };
  }

  async getTopScorers(competitionId: string): Promise<TopScorerRow[] | null> {
    const comp = this.schedule.competition(competitionId);
    if (!comp || (comp.format !== 'league' && comp.format !== 'knockout')) return null;
    const now = this.now();
    const tally = new Map<
      string,
      { goals: number; assists: number; pens: number; apps: Set<string> }
    >();
    const bump = (id: string) => {
      let t = tally.get(id);
      if (!t) tally.set(id, (t = { goals: 0, assists: 0, pens: 0, apps: new Set() }));
      return t;
    };
    for (const r of this.finishedLeagueResults(comp, seasonOf(now), now)) {
      for (const e of r.script.events) {
        if (e.type !== 'goal' || e.cancelAt !== null || e.kind === 'own_goal') continue;
        const t = bump(e.playerId);
        t.goals++;
        if (e.kind === 'penalty') t.pens++;
        t.apps.add(r.f.id);
        if (e.assistId) bump(e.assistId).assists++;
      }
    }
    return [...tally.entries()]
      .filter(([, t]) => t.goals > 0)
      .sort((a, b) => b[1].goals - a[1].goals || b[1].assists - a[1].assists)
      .slice(0, 25)
      .map(([pid, t], i) => {
        const p = this.player(pid)!;
        return {
          rank: i + 1,
          player: this.personRef(p)!,
          team: this.teamRef(this.universe.teams.get(p.teamId)!),
          goals: t.goals,
          assists: t.assists,
          penalties: t.pens,
          appearances: null,
        };
      });
  }

  async getCompetitionMatches(
    competitionId: string,
    range: { from: string; to: string },
  ): Promise<Match[]> {
    const comp = this.schedule.competition(competitionId);
    if (!comp) return [];
    const now = this.now();
    const from = new Date(range.from);
    const to = new Date(range.to);
    const seasons = new Set([seasonOf(from), seasonOf(to)]);
    const out: Match[] = [];
    for (const s of seasons) {
      for (const f of this.schedule.seasonFixtures(comp, s, now)) {
        if (f.kickoff >= from && f.kickoff < to) out.push(this.buildMatch(f, now).match);
      }
    }
    return out.sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  }

  async getTeam(teamId: string): Promise<Team | null> {
    const t = this.universe.teams.get(teamId);
    if (!t) return null;
    const now = this.now();
    return {
      ...this.teamRef(t),
      country: { code: t.country.code, name: t.country.name },
      founded: t.founded,
      venue: { id: null, ...t.venue },
      coach: { id: `${t.id}_coach`, name: t.coach, photoUrl: null },
      isNational: false,
      gender: t.gender,
      externalIds: { demo: t.id },
      provenance: this.prov(t.id, now),
    };
  }

  async getTeamSquad(teamId: string): Promise<Player[] | null> {
    const t = this.universe.teams.get(teamId);
    if (!t) return null;
    // Vue « effectif » : identité et poste uniquement (les statistiques se chargent sur la fiche).
    const now = this.now();
    return t.players.map((p) => ({
      id: p.id,
      name: p.name,
      firstName: p.firstName,
      lastName: p.lastName,
      photoUrl: null,
      illustration: p.illustration,
      nationality: p.nationality,
      birthDate: p.birthDate,
      heightCm: p.heightCm,
      preferredFoot: p.foot,
      position: p.position,
      currentTeam: this.teamRef(t),
      shirtNumber: p.number,
      career: [],
      seasonStats: [],
      marketValue: null,
      marketValueHistory: [],
      externalIds: { demo: p.id },
      provenance: this.prov(p.id, now),
    }));
  }

  async getTeamMatches(teamId: string, range: { from: string; to: string }): Promise<Match[]> {
    const now = this.now();
    return this.schedule
      .teamFixtures(teamId, new Date(range.from), new Date(range.to), now)
      .map((f) => this.buildMatch(f, now).match);
  }

  async getTeamTransfers(teamId: string): Promise<Transfer[] | null> {
    const t = this.universe.teams.get(teamId);
    if (!t) return null;
    const now = this.now();
    const season = seasonOf(now);
    return t.players
      .filter((p) => p.previousTeamId && p.joinedYear === season)
      .map((p) => {
        const from = this.universe.teams.get(p.previousTeamId!)!;
        return {
          id: `tr_demo_${p.id}`,
          player: this.personRef(p)!,
          from: this.teamRef(from),
          to: this.teamRef(t),
          date: `${season}-07-${String(1 + (p.number % 28)).padStart(2, '0')}`,
          kind: p.number % 5 === 0 ? 'loan' : 'permanent',
          // Aucune indemnité inventée : « non communiquée ».
          fee: null,
          status: 'confirmed',
          provenance: this.prov(`tr_${p.id}`, now),
        } satisfies Transfer;
      });
  }

  async getPlayer(playerId: string): Promise<Player | null> {
    const p = this.player(playerId);
    if (!p) return null;
    const now = this.now();
    const team = this.universe.teams.get(p.teamId)!;
    const season = seasonOf(now);
    const stats = new Map<string, PlayerSeasonStats>();
    for (const comp of this.universe.competitions) {
      if (comp.format !== 'league' && comp.format !== 'knockout') continue;
      if (!comp.teamIds.includes(team.id)) continue;
      const row: PlayerSeasonStats = {
        season: {
          id: `${comp.id}_${season}`,
          label: seasonLabel(season),
          startDate: null,
          endDate: null,
        },
        competition: this.compRef(comp),
        team: this.teamRef(team),
        appearances: 0,
        starts: 0,
        minutes: 0,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        rating: null,
      };
      for (const r of this.finishedLeagueResults(comp, season, now)) {
        const side = r.f.homeId === team.id ? 'home' : r.f.awayId === team.id ? 'away' : null;
        if (!side) continue;
        const lu = r.script.lineups[side];
        const starter = lu.starters.some((s) => s.playerId === p.id);
        const subIn = r.script.events.find((e) => e.type === 'sub' && e.inId === p.id);
        if (!starter && !subIn) continue;
        const subOut = r.script.events.find(
          (e) =>
            (e.type === 'sub' && e.outId === p.id) ||
            (e.type === 'card' && e.kind !== 'yellow' && e.playerId === p.id),
        );
        row.appearances!++;
        if (starter) row.starts!++;
        const end = subOut ? subOut.minute : r.script.extraTime ? 120 : 90;
        row.minutes! += Math.max(0, end - (subIn ? subIn.minute : 0));
        for (const e of r.script.events) {
          if (
            e.type === 'goal' &&
            e.cancelAt === null &&
            e.kind !== 'own_goal' &&
            e.playerId === p.id
          )
            row.goals!++;
          if (e.type === 'goal' && e.cancelAt === null && e.assistId === p.id) row.assists!++;
          if (e.type === 'card' && e.playerId === p.id) {
            if (e.kind === 'yellow') row.yellowCards!++;
            else row.redCards!++;
          }
        }
      }
      stats.set(comp.id, row);
    }
    const career = [
      ...(p.previousTeamId
        ? [
            {
              team: this.teamRef(this.universe.teams.get(p.previousTeamId)!),
              from: `${p.joinedYear - 3}-07-01`,
              to: `${p.joinedYear}-06-30`,
              kind: 'permanent' as const,
            },
          ]
        : []),
      {
        team: this.teamRef(team),
        from: `${p.joinedYear}-07-01`,
        to: null,
        kind: 'permanent' as const,
      },
    ];
    return {
      id: p.id,
      name: p.name,
      firstName: p.firstName,
      lastName: p.lastName,
      photoUrl: null,
      illustration: p.illustration,
      nationality: p.nationality,
      birthDate: p.birthDate,
      heightCm: p.heightCm,
      preferredFoot: p.foot,
      position: p.position,
      currentTeam: this.teamRef(team),
      shirtNumber: p.number,
      career,
      seasonStats: [...stats.values()],
      // Aucune source licenciée de valeur marchande : jamais de valeur inventée, même en démo.
      marketValue: null,
      marketValueHistory: [],
      externalIds: { demo: p.id },
      provenance: this.prov(p.id, now),
    };
  }

  async getHeadToHead(teamA: string, teamB: string, limit: number): Promise<Match[]> {
    const now = this.now();
    const from = new Date(seasonStart(seasonOf(now) - 3).getTime());
    return this.schedule
      .teamFixtures(teamA, from, now, now)
      .filter((f) => (f.homeId === teamB || f.awayId === teamB) && f.kickoff < now)
      .map((f) => this.buildMatch(f, now).match)
      .filter((m) => m.status.startsWith('finished'))
      .reverse()
      .slice(0, limit);
  }

  async search(
    query: string,
  ): Promise<{ teams: Team[]; competitions: Competition[]; players: Player[] }> {
    const q = normalizeText(query);
    if (q.length < 2) return { teams: [], competitions: [], players: [] };
    const now = this.now();
    const teams = [...this.universe.teams.values()]
      .filter((t) => normalizeText(t.name).includes(q))
      .slice(0, 10);
    const comps = this.universe.competitions
      .filter(
        (c) =>
          c.format !== 'friendlies' && normalizeText(`${c.name} ${c.country.name}`).includes(q),
      )
      .slice(0, 10);
    const players = [...this.universe.players.values()]
      .filter((p) => normalizeText(p.name).includes(q))
      .slice(0, 10);
    return {
      teams: (await Promise.all(teams.map((t) => this.getTeam(t.id)))).filter(
        (t): t is Team => t !== null,
      ),
      competitions: comps.map((c) => this.competition(c, now)),
      players: (await Promise.all(players.map((p) => this.getPlayer(p.id)))).filter(
        (p): p is Player => p !== null,
      ),
    };
  }

  health(): ProviderHealth {
    return { healthy: true, quotaRemainingToday: null, budgetHealth: null };
  }
}
