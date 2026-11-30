/**
 * Adaptateur API-Football v3 (https://v3.football.api-sports.io).
 *
 * ⚠️ Statut : implémenté et testé sur des réponses synthétiques conformes à la documentation,
 * NON validé contre l'API réelle (aucune clé disponible). Avant toute mise en production :
 * 1) contrat de redistribution commerciale signé (voir LEGAL_COMPLIANCE_REGISTER.md) ;
 * 2) campagne de validation sur clé réelle (voir docs/DATA_PROVIDER_COMPARISON.md §4, points
 *    « à confirmer en test réel »).
 *
 * Protection du quota : seau à jetons + budget journalier, recalés sur les en-têtes renvoyés ;
 * disjoncteur ; retry avec backoff ; lots de 20 matchs pour les détails (`fixtures?ids=`).
 */
import {
  makeProvenance,
  type Competition,
  type Match,
  type Player,
  type Standings,
  type Team,
  type TopScorerRow,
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
  ids,
  mapCompetition,
  mapEventsAndDetails,
  mapFixture,
  mapStandings,
  media,
} from './mapping';
import type { AfEnvelope, AfFixture, AfLeague, AfStanding } from './types';

export interface ApiFootballOptions {
  apiKey: string;
  baseUrl: string;
  dailyQuota: number;
  perMinute: number;
  /** Identifiants de ligues synchronisées ; vide = toutes celles renvoyées. */
  leagues: string[];
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  /** Requêtes du jour réservées à la synchronisation (fiches à la demande refusées en dessous). */
  coldReserve?: number;
  /**
   * Offre gratuite : seules quelques dates autour d'aujourd'hui sont ouvertes (veille → lendemain).
   * Les autres dates sont refusées localement, sans consommer de requête.
   */
  freePlan?: boolean;
}

const DAY_MS = 86_400_000;
const dayOffset = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

const P = 'api-football' as const;

export class ApiFootballProvider implements FootballDataProvider {
  readonly id = P;
  readonly environment = 'live' as const;
  private readonly limiter: ProviderRateLimiter;
  private readonly breaker = new CircuitBreaker(5, 30_000, Date.now, isProviderOutage);
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => Date;
  private readonly leagueFilter: Set<string> | null;
  private readonly seasonByLeague = new Map<string, number>();
  /** Fenêtre de dates ouverte par l'offre, en jours relatifs à aujourd'hui (UTC). */
  private dateWindow: { from: number; to: number } | null;

  constructor(private readonly opts: ApiFootballOptions) {
    this.limiter = new ProviderRateLimiter(opts.perMinute, opts.dailyQuota);
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.sleep = opts.sleep ?? defaultSleep;
    this.now = opts.now ?? (() => new Date());
    this.dateWindow = opts.freePlan ? { from: -1, to: 1 } : null;
    this.leagueFilter = opts.leagues.length ? new Set(opts.leagues) : null;
  }

  // ---------------------------------------------------------------------------------------------
  // Transport
  // ---------------------------------------------------------------------------------------------

  async request<T>(path: string, params: Record<string, string | number>): Promise<AfEnvelope<T>> {
    return this.breaker.exec(() =>
      withRetry(
        async () => {
          const wait = this.limiter.tryAcquire();
          if (wait === Number.POSITIVE_INFINITY)
            throw new ProviderError('Quota journalier épuisé', 'quota');
          if (wait > 0) {
            if (wait > 10_000)
              throw new ProviderError('Limite par minute atteinte', 'quota', 429, wait);
            await this.sleep(wait);
            if (this.limiter.tryAcquire() !== 0)
              throw new ProviderError('Limite par minute atteinte', 'quota', 429, wait);
          }
          const url = new URL(path, this.opts.baseUrl);
          for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
          let res: Response;
          try {
            res = await this.fetchImpl(url, {
              headers: { 'x-apisports-key': this.opts.apiKey, accept: 'application/json' },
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
          const remaining = res.headers.get('x-ratelimit-requests-remaining');
          this.limiter.observeProviderRemaining(remaining === null ? null : Number(remaining));
          if (res.status === 429) {
            const ra = Number(res.headers.get('retry-after') ?? '60') * 1000;
            throw new ProviderError('HTTP 429', 'quota', 429, Number.isFinite(ra) ? ra : 60_000);
          }
          if (res.status === 401 || res.status === 403)
            throw new ProviderError(`HTTP ${res.status}`, 'auth', res.status);
          if (!res.ok) throw new ProviderError(`HTTP ${res.status}`, 'http', res.status);
          let body: AfEnvelope<T>;
          try {
            body = (await res.json()) as AfEnvelope<T>;
          } catch {
            throw new ProviderError('Réponse illisible', 'invalid_payload', res.status);
          }
          // API-Football renvoie parfois HTTP 200 avec un objet `errors` (clé invalide, quota…).
          const errKeys =
            body.errors && !Array.isArray(body.errors) ? Object.keys(body.errors) : [];
          const errs = Array.isArray(body.errors) ? body.errors : Object.values(body.errors ?? {});
          if (errs.length) {
            const msg = errs.map(String).join('; ');
            // « …try from 2026-11-29 to 2026-12-01. » : on retient la fenêtre réellement ouverte.
            const win = /try from (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})/i.exec(msg);
            if (win?.[1] && win[2]) {
              const today = this.now().toISOString().slice(0, 10);
              this.dateWindow = { from: dayOffset(today, win[1]), to: dayOffset(today, win[2]) };
            }
            // Ex. { plan: "Free plans do not have access to this season, try from … to …" }
            const kind =
              errKeys.includes('plan') || /free plan|plans? do(es)? not have access/i.test(msg)
                ? 'plan'
                : /limit|quota|requests/i.test(msg)
                  ? 'quota'
                  : /token|key|subscription|access/i.test(msg)
                    ? 'auth'
                    : 'http';
            throw new ProviderError(`Erreur fournisseur : ${msg}`, kind, res.status);
          }
          if (!Array.isArray(body.response))
            throw new ProviderError('Schéma inattendu', 'invalid_payload', res.status);
          return body;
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

  /** Requête « froide » (fiche consultée) : ne doit pas consommer le quota réservé au direct. */
  private coldRequest<T>(
    path: string,
    params: Record<string, string | number>,
  ): Promise<AfEnvelope<T>> {
    if (this.limiter.snapshot().remainingToday <= (this.opts.coldReserve ?? 0)) {
      return Promise.reject(
        new ProviderError('Quota du jour réservé au suivi des matchs', 'quota'),
      );
    }
    return this.request<T>(path, params);
  }

  private keep(f: AfFixture): boolean {
    return this.leagueFilter === null || this.leagueFilter.has(String(f.league.id));
  }

  private ext(internal: string): string {
    const e = ids.external(internal);
    if (!e)
      throw new ProviderError(
        `Identifiant étranger à API-Football : ${internal}`,
        'invalid_payload',
      );
    return e;
  }

  // ---------------------------------------------------------------------------------------------
  // Contrat
  // ---------------------------------------------------------------------------------------------

  async listCompetitions(): Promise<CompetitionWithCoverage[]> {
    const res = await this.request<AfLeague>('/leagues', { current: 'true' });
    const at = this.now();
    return res.response
      .filter((l) => this.leagueFilter === null || this.leagueFilter.has(String(l.league.id)))
      .map((l) => {
        const m = mapCompetition(l, at);
        const season = l.seasons.find((s) => s.current)?.year;
        if (season) this.seasonByLeague.set(String(l.league.id), season);
        return { competition: m.competition as Competition, coverage: m.coverage };
      });
  }

  async getMatchesByUtcDate(date: string): Promise<Match[]> {
    if (this.dateWindow) {
      const offset = dayOffset(this.now().toISOString().slice(0, 10), date);
      if (offset < this.dateWindow.from || offset > this.dateWindow.to)
        throw new ProviderError(
          'Date hors de la fenêtre ouverte par l’offre du fournisseur',
          'plan',
          null,
        );
    }
    const res = await this.request<AfFixture>('/fixtures', { date, timezone: 'UTC' });
    const at = this.now();
    return res.response.filter((f) => this.keep(f)).map((f) => mapFixture(f, at));
  }

  async getLiveMatches(): Promise<Match[]> {
    const live = this.leagueFilter ? [...this.leagueFilter].join('-') : 'all';
    const res = await this.request<AfFixture>('/fixtures', { live });
    const at = this.now();
    return res.response.filter((f) => this.keep(f)).map((f) => mapFixture(f, at));
  }

  async getMatchDetails(matchIds: readonly string[]): Promise<MatchDetailPayload[]> {
    const out: MatchDetailPayload[] = [];
    for (let i = 0; i < matchIds.length; i += 20) {
      const chunk = matchIds.slice(i, i + 20).map((id) => this.ext(id));
      const res = await this.request<AfFixture>('/fixtures', { ids: chunk.join('-') });
      const at = this.now();
      for (const f of res.response) out.push(mapEventsAndDetails(f, at));
    }
    return out;
  }

  private season(competitionId: string): number {
    return this.seasonByLeague.get(this.ext(competitionId)) ?? this.now().getUTCFullYear();
  }

  async getStandings(competitionId: string): Promise<Standings | null> {
    const res = await this.coldRequest<AfStanding>('/standings', {
      league: this.ext(competitionId),
      season: this.season(competitionId),
    });
    const s = res.response[0];
    return s ? mapStandings(s, this.now()) : null;
  }

  async getTopScorers(competitionId: string): Promise<TopScorerRow[] | null> {
    interface Row {
      player: { id: number; name: string };
      statistics: {
        team: { id: number; name: string };
        goals: { total: number | null; assists: number | null };
        penalty: { scored: number | null };
        games: { appearences: number | null };
      }[];
    }
    const res = await this.coldRequest<Row>('/players/topscorers', {
      league: this.ext(competitionId),
      season: this.season(competitionId),
    });
    return res.response.map((r, i) => {
      const s = r.statistics[0];
      return {
        rank: i + 1,
        player: {
          id: ids.player(r.player.id),
          name: r.player.name,
          photoUrl: media.player(r.player.id),
        },
        team: {
          id: ids.team(s?.team.id ?? 0),
          name: s?.team.name ?? '—',
          shortName: s?.team.name ?? '—',
          code: null,
          logoUrl: media.team(s?.team.id ?? 0),
          color: null,
        },
        goals: s?.goals.total ?? 0,
        assists: s?.goals.assists ?? null,
        penalties: s?.penalty.scored ?? null,
        appearances: s?.games.appearences ?? null,
      };
    });
  }

  async getCompetitionMatches(
    competitionId: string,
    range: { from: string; to: string },
  ): Promise<Match[]> {
    const res = await this.coldRequest<AfFixture>('/fixtures', {
      league: this.ext(competitionId),
      season: this.season(competitionId),
      from: range.from.slice(0, 10),
      to: range.to.slice(0, 10),
      timezone: 'UTC',
    });
    const at = this.now();
    return res.response
      .map((f) => mapFixture(f, at))
      .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  }

  async getTeam(teamId: string): Promise<Team | null> {
    interface Row {
      team: {
        id: number;
        name: string;
        code: string | null;
        country: string;
        founded: number | null;
        national: boolean;
      };
      venue: {
        id: number | null;
        name: string | null;
        city: string | null;
        capacity: number | null;
      };
    }
    const res = await this.coldRequest<Row>('/teams', { id: this.ext(teamId) });
    const r = res.response[0];
    if (!r) return null;
    return {
      id: ids.team(r.team.id),
      name: r.team.name,
      shortName: r.team.name,
      code: r.team.code,
      logoUrl: media.team(r.team.id),
      color: null,
      country: { code: r.team.country, name: r.team.country },
      founded: r.team.founded,
      venue: r.venue.name
        ? {
            id: r.venue.id ? String(r.venue.id) : null,
            name: r.venue.name,
            city: r.venue.city,
            capacity: r.venue.capacity,
          }
        : null,
      coach: null,
      isNational: r.team.national,
      gender: 'men',
      externalIds: { [P]: String(r.team.id) },
      provenance: makeProvenance(P, String(r.team.id), this.now()),
    };
  }

  async getTeamSquad(teamId: string): Promise<Player[] | null> {
    interface Row {
      team: { id: number; name: string };
      players: { id: number; name: string; number: number | null; position: string | null }[];
    }
    const res = await this.coldRequest<Row>('/players/squads', { team: this.ext(teamId) });
    const r = res.response[0];
    if (!r) return null;
    const pos = (p: string | null) =>
      p === 'Goalkeeper'
        ? 'G'
        : p === 'Defender'
          ? 'D'
          : p === 'Midfielder'
            ? 'M'
            : p === 'Attacker'
              ? 'F'
              : null;
    const at = this.now();
    return r.players.map((p) => ({
      id: ids.player(p.id),
      name: p.name,
      firstName: null,
      lastName: null,
      photoUrl: media.player(p.id),
      nationality: null,
      birthDate: null,
      heightCm: null,
      preferredFoot: null,
      position: pos(p.position),
      currentTeam: {
        id: ids.team(r.team.id),
        name: r.team.name,
        shortName: r.team.name,
        code: null,
        logoUrl: media.team(r.team.id),
        color: null,
      },
      shirtNumber: p.number,
      career: [],
      seasonStats: [],
      marketValue: null,
      marketValueHistory: [],
      externalIds: { [P]: String(p.id) },
      provenance: makeProvenance(P, String(p.id), at),
    }));
  }

  async getTeamMatches(teamId: string, range: { from: string; to: string }): Promise<Match[]> {
    const res = await this.coldRequest<AfFixture>('/fixtures', {
      team: this.ext(teamId),
      season:
        this.now().getUTCMonth() >= 6
          ? this.now().getUTCFullYear()
          : this.now().getUTCFullYear() - 1,
      from: range.from.slice(0, 10),
      to: range.to.slice(0, 10),
      timezone: 'UTC',
    });
    const at = this.now();
    return res.response
      .map((f) => mapFixture(f, at))
      .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  }

  async getTeamTransfers(teamId: string): Promise<Transfer[] | null> {
    interface Row {
      player: { id: number; name: string };
      transfers: {
        date: string;
        type: string | null;
        teams: { in: { id: number; name: string }; out: { id: number; name: string } };
      }[];
    }
    const res = await this.coldRequest<Row>('/transfers', { team: this.ext(teamId) });
    const at = this.now();
    const ref = (t: { id: number; name: string }) => ({
      id: ids.team(t.id),
      name: t.name,
      shortName: t.name,
      code: null,
      logoUrl: media.team(t.id),
      color: null,
    });
    return res.response.flatMap((r) =>
      r.transfers.map((t, i) => {
        const type = (t.type ?? '').toLowerCase();
        const kind: Transfer['kind'] =
          type === 'loan'
            ? 'loan'
            : type === 'free'
              ? 'free'
              : type.includes('back from loan') || type.includes('return')
                ? 'loan_return'
                : 'unknown';
        return {
          id: `tr_af_${r.player.id}_${t.date}_${i}`,
          player: {
            id: ids.player(r.player.id),
            name: r.player.name,
            photoUrl: media.player(r.player.id),
          },
          from: ref(t.teams.out),
          to: ref(t.teams.in),
          date: t.date,
          kind,
          // Montants : non affichés tant que leur exactitude et leur licence ne sont pas établies.
          fee: null,
          status: 'confirmed' as const,
          provenance: makeProvenance(P, `${r.player.id}:${t.date}`, at),
        };
      }),
    );
  }

  async getPlayer(playerId: string): Promise<Player | null> {
    interface Row {
      player: {
        id: number;
        name: string;
        firstname: string | null;
        lastname: string | null;
        birth: { date: string | null };
        nationality: string | null;
        height: string | null;
      };
      statistics: {
        team: { id: number; name: string };
        league: { id: number; name: string; country: string; season: number };
        games: {
          appearences: number | null;
          lineups: number | null;
          minutes: number | null;
          number: number | null;
          position: string | null;
          rating: string | null;
        };
        goals: { total: number | null; assists: number | null };
        cards: { yellow: number | null; red: number | null };
      }[];
    }
    const season =
      this.now().getUTCMonth() >= 6 ? this.now().getUTCFullYear() : this.now().getUTCFullYear() - 1;
    const res = await this.coldRequest<Row>('/players', { id: this.ext(playerId), season });
    const r = res.response[0];
    if (!r) return null;
    const at = this.now();
    const first = r.statistics[0];
    const pos = first?.games.position;
    const height = r.player.height ? Number.parseInt(r.player.height, 10) : NaN;
    const teamRef = (t: { id: number; name: string }) => ({
      id: ids.team(t.id),
      name: t.name,
      shortName: t.name,
      code: null,
      logoUrl: media.team(t.id),
      color: null,
    });
    return {
      id: ids.player(r.player.id),
      name: r.player.name,
      firstName: r.player.firstname,
      lastName: r.player.lastname,
      photoUrl: media.player(r.player.id),
      nationality: r.player.nationality
        ? { code: r.player.nationality, name: r.player.nationality }
        : null,
      birthDate: r.player.birth.date,
      heightCm: Number.isFinite(height) ? height : null,
      preferredFoot: null,
      position:
        pos === 'Goalkeeper'
          ? 'G'
          : pos === 'Defender'
            ? 'D'
            : pos === 'Midfielder'
              ? 'M'
              : pos === 'Attacker'
                ? 'F'
                : null,
      currentTeam: first ? teamRef(first.team) : null,
      shirtNumber: first?.games.number ?? null,
      career: [],
      seasonStats: r.statistics.map((s) => ({
        season: {
          id: `${ids.competition(s.league.id)}_${s.league.season}`,
          label: String(s.league.season),
          startDate: null,
          endDate: null,
        },
        competition: {
          id: ids.competition(s.league.id),
          name: s.league.name,
          type: 'league',
          gender: 'men',
          country: { code: s.league.country, name: s.league.country },
          logoUrl: media.league(s.league.id),
          tier: 10,
        },
        team: teamRef(s.team),
        appearances: s.games.appearences,
        starts: s.games.lineups,
        minutes: s.games.minutes,
        goals: s.goals.total,
        assists: s.goals.assists,
        yellowCards: s.cards.yellow,
        redCards: s.cards.red,
        rating: s.games.rating ? Number.parseFloat(s.games.rating) : null,
      })),
      marketValue: null,
      marketValueHistory: [],
      externalIds: { [P]: String(r.player.id) },
      provenance: makeProvenance(P, String(r.player.id), at),
    };
  }

  async getHeadToHead(teamA: string, teamB: string, limit: number): Promise<Match[]> {
    const res = await this.coldRequest<AfFixture>('/fixtures/headtohead', {
      h2h: `${this.ext(teamA)}-${this.ext(teamB)}`,
      last: limit,
      timezone: 'UTC',
    });
    const at = this.now();
    return res.response.map((f) => mapFixture(f, at));
  }

  async search(query: string) {
    const [teams, leagues] = await Promise.all([
      this.coldRequest<{ team: { id: number } }>('/teams', { search: query }).catch(() => ({
        response: [] as { team: { id: number } }[],
      })),
      this.coldRequest<AfLeague>('/leagues', { search: query }).catch(() => ({
        response: [] as AfLeague[],
      })),
    ]);
    const at = this.now();
    const teamList = (
      await Promise.all(
        teams.response.slice(0, 8).map((t) => this.getTeam(ids.team(t.team.id)).catch(() => null)),
      )
    ).filter((t): t is Team => t !== null);
    return {
      teams: teamList,
      competitions: leagues.response
        .slice(0, 8)
        .map((l) => mapCompetition(l, at).competition as Competition),
      players: [] as Player[],
    };
  }

  health(): ProviderHealth {
    const q = this.limiter.snapshot();
    return {
      healthy: this.breaker.healthy,
      quotaRemainingToday: q.remainingToday,
      budgetHealth: q.budgetHealth,
    };
  }
}
