/**
 * Adaptateur football-data.org v4 (offre gratuite : 12 compétitions, saison en cours,
 * classements, buteurs, effectifs ; scores légèrement différés ; 10 requêtes par minute).
 *
 * Particularités :
 * - aucun moteur de recherche côté fournisseur ⇒ index local alimenté par les effectifs des
 *   compétitions (chargés en tâche de fond, au rythme autorisé) ;
 * - les couleurs de club (« Red / White ») alimentent les maillots des figures de joueurs ;
 * - les champs `odds` (cotes) ne sont jamais lus.
 */
import {
  addDays,
  makeProvenance,
  type Competition,
  type Kit,
  type Match,
  type Player,
  type Team,
  type Transfer,
} from '@pf/domain';
import { CircuitBreaker } from '../../lib/circuit-breaker';
import { ProviderRateLimiter } from '../../lib/rate-limiter';
import {
  defaultSleep,
  isProviderOutage,
  isRetryableProviderError,
  ProviderError,
  withRetry,
} from '../../lib/retry';
import type {
  CompetitionWithCoverage,
  FootballDataProvider,
  MatchDetailPayload,
  ProviderHealth,
} from '../types';
import {
  coverageFor,
  fdIds,
  kitFromClubColors,
  mapCompetition,
  mapEvents,
  mapLineups,
  mapMatch,
  mapPerson,
  mapScorers,
  mapStandings,
  teamRef,
} from './mapping';
import type { FdCompetition, FdMatch, FdPerson, FdScorer, FdStandings, FdTeam } from './types';

export interface FootballDataOptions {
  apiKey: string;
  baseUrl?: string;
  perMinute?: number;
  /** Codes des compétitions suivies (ex. PL, FL1, CL). Vide = toutes celles de l'offre. */
  competitions: string[];
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  /** Chargement en tâche de fond des effectifs (couleurs, recherche). Désactivable en test. */
  warmUp?: boolean;
}

const P = 'football-data' as const;
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export class FootballDataOrgProvider implements FootballDataProvider {
  readonly id = P;
  readonly environment = 'live' as const;
  private readonly limiter: ProviderRateLimiter;
  private readonly breaker = new CircuitBreaker(5, 30_000, Date.now, isProviderOutage);
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => Date;
  private readonly baseUrl: string;
  private readonly allowed: Set<string> | null;

  /** Index local (recherche, couleurs) alimenté par les réponses. */
  private readonly colors = new Map<number, Kit>();
  private readonly teams = new Map<number, FdTeam>();
  private readonly players = new Map<number, { person: FdPerson; teamId: number }>();
  private competitions: FdCompetition[] = [];
  private warmedAt = 0;
  private warming = false;

  constructor(private readonly opts: FootballDataOptions) {
    // Pas de plafond journalier sur l'offre gratuite : seule la limite par minute compte.
    this.limiter = new ProviderRateLimiter(opts.perMinute ?? 10, 1_000_000);
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.sleep = opts.sleep ?? defaultSleep;
    this.now = opts.now ?? (() => new Date());
    this.baseUrl = (opts.baseUrl ?? 'https://api.football-data.org/v4').replace(/\/$/, '');
    this.allowed = opts.competitions.length ? new Set(opts.competitions) : null;
  }

  // ---------------------------------------------------------------------------------------------
  // Transport
  // ---------------------------------------------------------------------------------------------

  /** `null` si la ressource n'existe pas (404). */
  async request<T>(path: string, params: Record<string, string | number> = {}): Promise<T | null> {
    return this.breaker.exec(() =>
      withRetry(
        async () => {
          const wait = this.limiter.tryAcquire();
          if (wait > 0) {
            if (wait > 8_000)
              throw new ProviderError('Limite par minute atteinte', 'quota', 429, wait);
            await this.sleep(wait);
            if (this.limiter.tryAcquire() !== 0)
              throw new ProviderError('Limite par minute atteinte', 'quota', 429, wait);
          }
          const url = new URL(`${this.baseUrl}${path}`);
          for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
          let res: Response;
          try {
            res = await this.fetchImpl(url, {
              headers: { 'X-Auth-Token': this.opts.apiKey, accept: 'application/json' },
              signal: AbortSignal.timeout(this.opts.timeoutMs ?? 10_000),
            });
          } catch (err) {
            const timeout =
              err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
            throw new ProviderError(
              timeout ? 'Délai dépassé' : 'Erreur réseau',
              timeout ? 'timeout' : 'network',
            );
          }
          if (res.status === 404) return null;
          if (res.status === 429) {
            const reset = Number(res.headers.get('x-requestcounter-reset') ?? '60');
            throw new ProviderError(
              'HTTP 429',
              'quota',
              429,
              (Number.isFinite(reset) ? reset : 60) * 1000,
            );
          }
          let body: unknown = null;
          try {
            body = await res.json();
          } catch {
            if (res.ok) throw new ProviderError('Réponse illisible', 'invalid_payload', res.status);
          }
          if (!res.ok) {
            const msg = (body as { message?: string } | null)?.message ?? `HTTP ${res.status}`;
            const kind =
              res.status === 403
                ? /token/i.test(msg)
                  ? 'auth'
                  : 'plan'
                : res.status === 400 && /token/i.test(msg)
                  ? 'auth'
                  : 'http';
            throw new ProviderError(`Erreur fournisseur : ${msg}`, kind, res.status);
          }
          return body as T;
        },
        {
          retries: 2,
          baseDelayMs: 500,
          maxDelayMs: 4_000,
          isRetryable: isRetryableProviderError,
          sleep: this.sleep,
        },
      ),
    );
  }

  private ext(internal: string): string {
    const e = fdIds.external(internal);
    if (!e)
      throw new ProviderError(
        `Identifiant étranger à football-data.org : ${internal}`,
        'invalid_payload',
      );
    return e;
  }

  private keep(m: FdMatch): boolean {
    return this.allowed === null || this.allowed.has(m.competition.code);
  }

  private mapMatches(list: FdMatch[] | undefined): Match[] {
    const at = this.now();
    return (list ?? [])
      .filter((m) => this.keep(m))
      .map((m) => mapMatch(m, at, this.colors))
      .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  }

  private rememberTeam(t: FdTeam): void {
    if (!t.id) return;
    this.teams.set(t.id, t);
    const kit = kitFromClubColors(t.clubColors);
    if (kit) this.colors.set(t.id, kit);
    for (const p of t.squad ?? []) this.players.set(p.id, { person: p, teamId: t.id });
  }

  /**
   * Charge en tâche de fond les équipes et effectifs de chaque compétition (couleurs de club,
   * index de recherche) au rythme autorisé, sans bloquer les demandes des utilisateurs.
   */
  private warmUpInBackground(): void {
    if (this.opts.warmUp === false || this.warming) return;
    if (Date.now() - this.warmedAt < 12 * 3_600_000) return;
    this.warming = true;
    void (async () => {
      for (const c of this.competitions) {
        try {
          const r = await this.request<{ teams: FdTeam[] }>(`/competitions/${c.id}/teams`);
          for (const t of r?.teams ?? []) this.rememberTeam(t);
        } catch {
          // ignoré : réessayé au prochain cycle
        }
        await this.sleep(15_000); // laisse de la place aux demandes des utilisateurs
      }
      this.warmedAt = Date.now();
      this.warming = false;
    })();
  }

  // ---------------------------------------------------------------------------------------------
  // Contrat
  // ---------------------------------------------------------------------------------------------

  async listCompetitions(): Promise<CompetitionWithCoverage[]> {
    const res = await this.request<{ competitions: (FdCompetition & { plan?: string })[] }>(
      '/competitions',
    );
    this.competitions = (res?.competitions ?? []).filter((c) =>
      this.allowed ? this.allowed.has(c.code) : c.plan === undefined || c.plan === 'TIER_ONE',
    );
    this.warmUpInBackground();
    return this.competitions.map((c) => ({
      competition: mapCompetition(c),
      coverage: coverageFor(c),
    }));
  }

  async getMatchesByUtcDate(date: string): Promise<Match[]> {
    // `dateTo` est exclusif chez certains clients : on prend le lendemain et on filtre.
    const res = await this.request<{ matches: FdMatch[] }>('/matches', {
      dateFrom: date,
      dateTo: addDays(date, 1),
    });
    return this.mapMatches(res?.matches).filter((m) => m.kickoff.slice(0, 10) === date);
  }

  async getLiveMatches(): Promise<Match[]> {
    const res = await this.request<{ matches: FdMatch[] }>('/matches', { status: 'LIVE' });
    return this.mapMatches(res?.matches);
  }

  async getMatchDetails(matchIds: readonly string[]): Promise<MatchDetailPayload[]> {
    const out: MatchDetailPayload[] = [];
    for (let i = 0; i < matchIds.length; i += 20) {
      const chunk = matchIds.slice(i, i + 20).map((id) => this.ext(id));
      const res = await this.request<{ matches: FdMatch[] }>('/matches', { ids: chunk.join(',') });
      const at = this.now();
      for (const m of res?.matches ?? []) {
        out.push({
          match: mapMatch(m, at, this.colors),
          events: mapEvents(m, at),
          statistics: null,
          lineups: mapLineups(m, at, this.colors),
        });
      }
    }
    return out;
  }

  async getStandings(competitionId: string) {
    const res = await this.request<FdStandings>(
      `/competitions/${this.ext(competitionId)}/standings`,
    );
    return res && res.standings.length ? mapStandings(res, this.now(), this.colors) : null;
  }

  async getTopScorers(competitionId: string) {
    const res = await this.request<{ scorers: FdScorer[] }>(
      `/competitions/${this.ext(competitionId)}/scorers`,
      { limit: 20 },
    );
    return res ? mapScorers(res.scorers, this.colors) : null;
  }

  async getCompetitionMatches(competitionId: string, range: { from: string; to: string }) {
    const res = await this.request<{ matches: FdMatch[] }>(
      `/competitions/${this.ext(competitionId)}/matches`,
      { dateFrom: range.from.slice(0, 10), dateTo: range.to.slice(0, 10) },
    );
    return this.mapMatches(res?.matches);
  }

  private async fetchTeam(teamId: string): Promise<FdTeam | null> {
    const t = await this.request<FdTeam>(`/teams/${this.ext(teamId)}`);
    if (t) this.rememberTeam(t);
    return t;
  }

  async getTeam(teamId: string): Promise<Team | null> {
    const t = await this.fetchTeam(teamId);
    if (!t?.id) return null;
    return {
      ...teamRef(t, this.colors),
      country: { code: t.area?.code ?? t.area?.name ?? '—', name: t.area?.name ?? '—' },
      founded: t.founded ?? null,
      venue: t.venue ? { id: null, name: t.venue, city: null, capacity: null } : null,
      coach: t.coach?.id
        ? { id: fdIds.player(t.coach.id), name: t.coach.name ?? '—', photoUrl: null }
        : null,
      isNational: false,
      gender: 'men',
      externalIds: { [P]: String(t.id) },
      provenance: makeProvenance(P, String(t.id), this.now()),
    };
  }

  async getTeamSquad(teamId: string): Promise<Player[] | null> {
    const id = Number(this.ext(teamId));
    const cached = this.teams.get(id);
    const t = cached?.squad ? cached : await this.fetchTeam(teamId);
    if (!t?.squad) return null;
    const ref = teamRef(t, this.colors);
    const at = this.now();
    return t.squad.map((p) => mapPerson(p, ref, at));
  }

  async getTeamMatches(teamId: string, range: { from: string; to: string }) {
    const res = await this.request<{ matches: FdMatch[] }>(`/teams/${this.ext(teamId)}/matches`, {
      dateFrom: range.from.slice(0, 10),
      dateTo: range.to.slice(0, 10),
    });
    return this.mapMatches(res?.matches);
  }

  /** Non fourni par la source : jamais inventé. */
  async getTeamTransfers(): Promise<Transfer[] | null> {
    return null;
  }

  async getPlayer(playerId: string): Promise<Player | null> {
    const p = await this.request<FdPerson>(`/persons/${this.ext(playerId)}`);
    if (!p) return null;
    const team = p.currentTeam?.id
      ? (() => {
          const kit = kitFromClubColors(p.currentTeam.clubColors);
          if (kit && p.currentTeam.id) this.colors.set(p.currentTeam.id, kit);
          return teamRef(p.currentTeam, this.colors);
        })()
      : null;
    return mapPerson(p, team, this.now());
  }

  async getHeadToHead(teamA: string, teamB: string, limit: number): Promise<Match[]> {
    const other = Number(this.ext(teamB));
    const res = await this.request<{ matches: FdMatch[] }>(`/teams/${this.ext(teamA)}/matches`, {
      status: 'FINISHED',
      limit: 100,
    });
    return this.mapMatches(
      (res?.matches ?? []).filter((m) => m.homeTeam.id === other || m.awayTeam.id === other),
    )
      .reverse()
      .slice(0, limit);
  }

  async search(query: string) {
    const q = norm(query.trim());
    this.warmUpInBackground();
    if (q.length < 2) return { teams: [], competitions: [], players: [] };
    const at = this.now();
    const teams: Team[] = [...this.teams.values()]
      .filter((t) => t.id && [t.name, t.shortName, t.tla].some((s) => s && norm(s).includes(q)))
      .slice(0, 10)
      .map((t) => ({
        ...teamRef(t, this.colors),
        country: { code: t.area?.code ?? '—', name: t.area?.name ?? '—' },
        founded: t.founded ?? null,
        venue: t.venue ? { id: null, name: t.venue, city: null, capacity: null } : null,
        coach: null,
        isNational: false,
        gender: 'men' as const,
        externalIds: { [P]: String(t.id) },
        provenance: makeProvenance(P, String(t.id), at),
      }));
    const competitions: Competition[] = this.competitions
      .filter((c) => norm(c.name).includes(q) || norm(c.code).includes(q))
      .map(mapCompetition);
    const players: Player[] = [...this.players.values()]
      .filter(({ person }) => norm(person.name).includes(q))
      .slice(0, 15)
      .map(({ person, teamId }) => {
        const t = this.teams.get(teamId);
        return mapPerson(person, t ? teamRef(t, this.colors) : null, at);
      });
    return { teams, competitions, players };
  }

  health(): ProviderHealth {
    return { healthy: this.breaker.healthy, quotaRemainingToday: null, budgetHealth: null };
  }
}
