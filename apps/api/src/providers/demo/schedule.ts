/**
 * Calendrier de DÉMONSTRATION : championnats aller-retour (méthode du cercle), coupes à
 * élimination directe (tableau réel : les vainqueurs avancent), match vitrine toutes les
 * 40 minutes et matchs amicaux de charge. Entièrement déterministe.
 */
import { Rng } from '../../lib/prng';
import { generateScript, type DemoFixture, type MatchScript } from './simulation';
import type { DemoCompetitionDef, DemoUniverse } from './universe';

const DAY = 86_400_000;
const WEEK = 7 * DAY;

/** Début de saison : premier vendredi à partir du 7 août (UTC). */
export function seasonStart(year: number): Date {
  const d = new Date(Date.UTC(year, 7, 7));
  const dow = d.getUTCDay(); // 5 = vendredi
  return new Date(d.getTime() + ((5 - dow + 7) % 7) * DAY);
}

export function seasonOf(date: Date): number {
  const y = date.getUTCFullYear();
  return date.getTime() >= seasonStart(y).getTime() ? y : y - 1;
}

export function seasonLabel(year: number): string {
  return `${year}/${year + 1}`;
}

function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function slotToUtc(day: Date, slot: string, utcOffset: number): Date {
  const [h, m] = slot.split(':').map(Number) as [number, number];
  return new Date(day.getTime() + (h - utcOffset) * 3_600_000 + m * 60_000);
}

/** Appariements d'une journée (méthode du cercle), aller puis retour. */
export function roundRobinPairs(teamIds: readonly string[], round: number): [string, string][] {
  const n = teamIds.length;
  const rounds = n - 1;
  const r = round % rounds;
  const second = round >= rounds;
  const arr = [...teamIds];
  const fixed = arr.shift()!;
  for (let i = 0; i < r; i++) arr.unshift(arr.pop()!);
  const all = [fixed, ...arr];
  const pairs: [string, string][] = [];
  for (let i = 0; i < n / 2; i++) {
    let home = all[i]!;
    let away = all[n - 1 - i]!;
    if ((i === 0 && r % 2 === 1) || (i > 0 && i % 2 === 1)) [home, away] = [away, home];
    pairs.push(second ? [away, home] : [home, away]);
  }
  return pairs;
}

export class DemoSchedule {
  private readonly weekCache = new Map<string, DemoFixture[]>();
  private readonly scriptCache = new Map<string, MatchScript>();
  private readonly comps: Map<string, DemoCompetitionDef>;

  constructor(
    private readonly universe: DemoUniverse,
    private readonly seed: string,
    private readonly stressMatches: number,
  ) {
    this.comps = new Map(universe.competitions.map((c) => [c.id, c]));
  }

  competition(id: string): DemoCompetitionDef | undefined {
    return this.comps.get(id);
  }

  script(f: DemoFixture, now: Date): MatchScript {
    let s = this.scriptCache.get(f.id);
    if (!s) {
      // Le destin « heure à définir » dépend de l'éloignement : on fige le script à la 1re génération.
      s = generateScript(
        f,
        this.universe.teams.get(f.homeId)!,
        this.universe.teams.get(f.awayId)!,
        now,
      );
      if (this.scriptCache.size > 50_000) this.scriptCache.clear();
      this.scriptCache.set(f.id, s);
    }
    return s;
  }

  /** Vainqueur final d'un match (tirs au but inclus) — utilisé pour faire avancer les coupes. */
  private winnerOf(f: DemoFixture, now: Date): string {
    const s = this.script(f, now);
    const tally = { home: 0, away: 0 };
    for (const e of s.events) {
      if (e.type === 'goal' && e.cancelAt === null) tally[e.side]++;
    }
    if (tally.home === tally.away) {
      const pens = { home: 0, away: 0 };
      for (const e of s.events) if (e.type === 'shootout_kick' && e.scored) pens[e.side]++;
      return pens.home >= pens.away ? f.homeId : f.awayId;
    }
    return tally.home > tally.away ? f.homeId : f.awayId;
  }

  /** Matchs d'une compétition pour une semaine de saison. */
  fixturesForWeek(
    comp: DemoCompetitionDef,
    season: number,
    week: number,
    now: Date,
  ): DemoFixture[] {
    const key = `${comp.id}:${season}:${week}`;
    const hit = this.weekCache.get(key);
    if (hit) return hit;
    let out: DemoFixture[] = [];
    const start = seasonStart(season);
    const weekStart = new Date(start.getTime() + week * WEEK);

    if (comp.format === 'league') {
      const rounds = 2 * (comp.teamIds.length - 1);
      if (week >= 0 && week < rounds) {
        const order = new Rng(`${this.seed}:${comp.id}:${season}:order`).shuffle([...comp.teamIds]);
        const pairs = roundRobinPairs(order, week);
        const rng = new Rng(`${this.seed}:${comp.id}:${season}:${week}:days`);
        rng.shuffle(pairs);
        const weights = comp.dayWeights ?? [0, 1, 1, 0];
        const total = weights.reduce((a, b) => a + b, 0);
        let idx = 0;
        weights.forEach((w, day) => {
          const count =
            day === weights.length - 1
              ? pairs.length - idx
              : Math.round((w / total) * pairs.length);
          for (let k = 0; k < count && idx < pairs.length; k++, idx++) {
            const [homeId, awayId] = pairs[idx]!;
            const slots = comp.slots ?? ['15:00'];
            const slot = slots[(k + day) % slots.length]!;
            out.push({
              id: `m_demo_${comp.id.replace('c_demo_', '')}_${season}_${week}_${idx}`,
              competitionId: comp.id,
              seasonYear: season,
              round: `Journée ${week + 1}`,
              kickoff: slotToUtc(new Date(weekStart.getTime() + day * DAY), slot, comp.utcOffset),
              homeId,
              awayId,
              knockout: false,
              seed: `${this.seed}:${comp.id}:${season}:${week}:${idx}`,
            });
          }
        });
      }
    } else if (comp.format === 'knockout') {
      const roundIndex = comp.roundWeeks?.indexOf(week) ?? -1;
      if (roundIndex >= 0) out = this.knockoutRound(comp, season, roundIndex, now);
    }
    this.weekCache.set(key, out);
    if (this.weekCache.size > 20_000) this.weekCache.clear();
    return out;
  }

  private knockoutRound(
    comp: DemoCompetitionDef,
    season: number,
    roundIndex: number,
    now: Date,
  ): DemoFixture[] {
    let teams = new Rng(`${this.seed}:${comp.id}:${season}:draw`)
      .shuffle([...comp.teamIds])
      .slice(0, 16);
    let fixtures: DemoFixture[] = [];
    const labels = ['Huitièmes de finale', 'Quarts de finale', 'Demi-finales', 'Finale'];
    for (let r = 0; r <= roundIndex; r++) {
      if (r > 0) teams = fixtures.map((f) => this.winnerOf(f, now));
      const week = comp.roundWeeks![r]!;
      const day = new Date(
        seasonStart(season).getTime() + week * WEEK + (comp.roundWeekday ?? 5) * DAY,
      );
      const slots = comp.slots ?? ['20:00'];
      fixtures = [];
      for (let i = 0; i + 1 < teams.length; i += 2) {
        const idx = i / 2;
        fixtures.push({
          id: `m_demo_${comp.id.replace('c_demo_', '')}_${season}_${week}_${idx}`,
          competitionId: comp.id,
          seasonYear: season,
          round: labels[labels.length - Math.log2(teams.length)] ?? `Tour ${r + 1}`,
          kickoff: slotToUtc(day, slots[idx % slots.length]!, comp.utcOffset),
          homeId: teams[i]!,
          awayId: teams[i + 1]!,
          knockout: true,
          seed: `${this.seed}:${comp.id}:${season}:${week}:${idx}`,
        });
      }
    }
    return fixtures;
  }

  private dailyFixtures(comp: DemoCompetitionDef, dateKey: string): DemoFixture[] {
    const key = `${comp.id}:${dateKey}`;
    const hit = this.weekCache.get(key);
    if (hit) return hit;
    const day = new Date(`${dateKey}T00:00:00.000Z`);
    const rng = new Rng(`${this.seed}:${comp.id}:${dateKey}`);
    const out: DemoFixture[] = [];
    const compact = dateKey.replaceAll('-', '');
    const count = comp.format === 'showcase' ? 36 : this.stressMatches;
    for (let i = 0; i < count; i++) {
      const offsetMin =
        comp.format === 'showcase'
          ? 10 + i * 40
          : 8 * 60 + Math.floor((i * (16 * 60)) / Math.max(count, 1));
      const a = rng.pick(comp.teamIds);
      let b = rng.pick(comp.teamIds);
      while (b === a) b = rng.pick(comp.teamIds);
      out.push({
        id: `m_demo_${comp.format === 'showcase' ? 'show' : 'fr'}_${compact}_${i}`,
        competitionId: comp.id,
        seasonYear: seasonOf(day),
        round: comp.format === 'showcase' ? `Match ${i + 1}` : 'Amical',
        kickoff: new Date(day.getTime() + offsetMin * 60_000),
        homeId: a,
        awayId: b,
        knockout: comp.format === 'showcase',
        seed: `${this.seed}:${comp.id}:${dateKey}:${i}`,
      });
    }
    this.weekCache.set(key, out);
    return out;
  }

  /** Tous les matchs dont le coup d'envoi tombe dans la journée UTC. */
  fixturesOnUtcDate(dateKey: string, now: Date): DemoFixture[] {
    const dayStart = new Date(`${dateKey}T00:00:00.000Z`).getTime();
    const dayEnd = dayStart + DAY;
    const out: DemoFixture[] = [];
    for (const comp of this.universe.competitions) {
      if (comp.format === 'showcase' || comp.format === 'friendlies') {
        if (comp.format === 'friendlies' && this.stressMatches === 0) continue;
        out.push(...this.dailyFixtures(comp, dateKey));
        continue;
      }
      // Les semaines qui peuvent contenir ce jour (décalages horaires inclus).
      const weeks = new Set<string>();
      for (const probe of [dayStart - 2 * DAY, dayStart, dayStart + DAY]) {
        const d = new Date(probe);
        const season = seasonOf(d);
        weeks.add(`${season}:${Math.floor((probe - seasonStart(season).getTime()) / WEEK)}`);
      }
      for (const w of weeks) {
        const [season, week] = w.split(':').map(Number) as [number, number];
        for (const f of this.fixturesForWeek(comp, season, week, now)) {
          const t = f.kickoff.getTime();
          if (t >= dayStart && t < dayEnd) out.push(f);
        }
      }
    }
    return out;
  }

  /** Retrouve un match à partir de son identifiant (toutes les informations y sont encodées). */
  fixtureById(id: string, now: Date): DemoFixture | null {
    const daily = /^m_demo_(show|fr)_(\d{4})(\d{2})(\d{2})_(\d+)$/.exec(id);
    if (daily) {
      const comp = this.comps.get(daily[1] === 'show' ? 'c_demo_showcase' : 'c_demo_friendlies');
      if (!comp) return null;
      return (
        this.dailyFixtures(comp, `${daily[2]}-${daily[3]}-${daily[4]}`)[Number(daily[5])] ?? null
      );
    }
    const m = /^m_demo_(.+)_(\d{4})_(-?\d+)_(\d+)$/.exec(id);
    if (!m) return null;
    const comp = this.comps.get(`c_demo_${m[1]}`);
    if (!comp) return null;
    return (
      this.fixturesForWeek(comp, Number(m[2]), Number(m[3]), now).find((f) => f.id === id) ?? null
    );
  }

  /** Tous les matchs d'une compétition sur une saison (championnats et coupes). */
  seasonFixtures(comp: DemoCompetitionDef, season: number, now: Date): DemoFixture[] {
    const out: DemoFixture[] = [];
    if (comp.format === 'league') {
      const rounds = 2 * (comp.teamIds.length - 1);
      for (let w = 0; w < rounds; w++) out.push(...this.fixturesForWeek(comp, season, w, now));
    } else if (comp.format === 'knockout') {
      for (const w of comp.roundWeeks ?? [])
        out.push(...this.fixturesForWeek(comp, season, w, now));
    }
    return out;
  }

  /** Matchs d'une équipe dans un intervalle UTC (toutes compétitions à calendrier). */
  teamFixtures(teamId: string, from: Date, to: Date, now: Date): DemoFixture[] {
    const out: DemoFixture[] = [];
    const seasons = new Set([seasonOf(from), seasonOf(to)]);
    for (const comp of this.universe.competitions) {
      if (comp.format !== 'league' && comp.format !== 'knockout') continue;
      if (!comp.teamIds.includes(teamId)) continue;
      for (const s of seasons) {
        for (const f of this.seasonFixtures(comp, s, now)) {
          if ((f.homeId === teamId || f.awayId === teamId) && f.kickoff >= from && f.kickoff < to)
            out.push(f);
        }
      }
    }
    return out.sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime());
  }

  utcDateKey = utcDateKey;
}
