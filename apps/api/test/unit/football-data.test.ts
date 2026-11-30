import { describe, expect, it } from 'vitest';
import {
  configureFootballDataImages,
  kitFromClubColors,
  mapMatch,
  mapEvents,
  mapLineups,
  mapStandings,
} from '../../src/providers/football-data/mapping';
import { FootballDataOrgProvider } from '../../src/providers/football-data/provider';
import type { FdMatch, FdStandings } from '../../src/providers/football-data/types';

const at = new Date('2026-11-30T12:00:00Z');

function fdMatch(o: Partial<FdMatch> = {}): FdMatch {
  return {
    id: 501,
    utcDate: '2026-11-30T20:00:00Z',
    status: 'FINISHED',
    matchday: 14,
    stage: 'REGULAR_SEASON',
    group: null,
    lastUpdated: '2026-11-30T22:00:00Z',
    competition: {
      id: 2015,
      name: 'Ligue 1',
      code: 'FL1',
      type: 'LEAGUE',
      emblem: 'https://crests.football-data.org/FL1.png',
    },
    area: { id: 2081, name: 'France', code: 'FRA' },
    season: { id: 2400, startDate: '2026-08-15', endDate: '2027-05-22', currentMatchday: 14 },
    homeTeam: {
      id: 524,
      name: 'Paris Saint-Germain FC',
      shortName: 'PSG',
      tla: 'PSG',
      crest: 'https://crests.football-data.org/524.png',
    },
    awayTeam: {
      id: 516,
      name: 'Olympique de Marseille',
      shortName: 'Marseille',
      tla: 'MAR',
      crest: null,
    },
    score: {
      winner: 'HOME_TEAM',
      duration: 'REGULAR',
      fullTime: { home: 2, away: 1 },
      halfTime: { home: 1, away: 0 },
    },
    referees: [{ id: 1, name: 'Clément Turpin', type: 'REFEREE' }],
    ...o,
  };
}

describe('football-data.org : traduction', () => {
  it('match terminé : score, vainqueur, journée, arbitre, provenance', () => {
    const m = mapMatch(fdMatch(), at);
    expect(m.id).toBe('m_fd_501');
    expect(m.status).toBe('finished');
    expect(m.score.current).toEqual({ home: 2, away: 1 });
    expect(m.score.halftime).toEqual({ home: 1, away: 0 });
    expect(m.winner).toBe('home');
    expect(m.round).toBe('Journée 14');
    expect(m.referee).toBe('Clément Turpin');
    expect(m.competition.id).toBe('c_fd_2015');
    expect(m.provenance.source).toBe('football-data');
    expect(m.home.code).toBe('PSG');
  });

  it('écussons masqués par défaut, affichés seulement si autorisés (usage privé)', () => {
    expect(mapMatch(fdMatch(), at).home.logoUrl).toBeNull();
    configureFootballDataImages(true);
    expect(mapMatch(fdMatch(), at).home.logoUrl).toContain('crests.football-data.org');
    configureFootballDataImages(false);
  });

  it('à venir : aucun score ; en cours : minute et mi-temps', () => {
    const upcoming = mapMatch(
      fdMatch({
        status: 'TIMED',
        score: {
          winner: null,
          duration: 'REGULAR',
          fullTime: { home: null, away: null },
          halfTime: { home: null, away: null },
        },
      }),
      at,
    );
    expect(upcoming.status).toBe('scheduled');
    expect(upcoming.score.current).toEqual({ home: null, away: null });
    const live = mapMatch(
      fdMatch({
        status: 'IN_PLAY',
        minute: 67,
        score: {
          winner: null,
          duration: 'REGULAR',
          fullTime: { home: 1, away: 1 },
          halfTime: { home: 1, away: 0 },
        },
      }),
      at,
    );
    expect(live.status).toBe('second_half');
    expect(live.clock?.elapsed).toBe(67);
    expect(live.winner).toBeNull();
    expect(mapMatch(fdMatch({ status: 'PAUSED' }), at).status).toBe('halftime');
  });

  it('tirs au but : score du jeu reconstruit, tirs au but à part', () => {
    const m = mapMatch(
      fdMatch({
        stage: 'LAST_16',
        score: {
          winner: 'AWAY_TEAM',
          duration: 'PENALTY_SHOOTOUT',
          fullTime: { home: 5, away: 6 },
          halfTime: { home: 0, away: 0 },
          regularTime: { home: 1, away: 1 },
          extraTime: { home: 0, away: 0 },
          penalties: { home: 4, away: 5 },
        },
      }),
      at,
    );
    expect(m.status).toBe('finished_after_penalties');
    expect(m.score.current).toEqual({ home: 1, away: 1 });
    expect(m.score.penalties).toEqual({ home: 4, away: 5 });
    expect(m.round).toBe('Huitièmes de finale');
  });

  it('couleurs de club → maillot ; couleur inconnue ⇒ rien d’inventé', () => {
    expect(kitFromClubColors('Red / White')).toMatchObject({
      primary: '#D2122E',
      secondary: '#F4F5F7',
    });
    expect(kitFromClubColors('Sky Blue / White')?.primary).toBe('#6CABDD');
    expect(kitFromClubColors('Navy Blue / Red / White')?.secondary).toBe('#D2122E');
    expect(kitFromClubColors('Couleur mystère')).toBeNull();
    expect(kitFromClubColors(null)).toBeNull();
  });

  it('événements et compositions uniquement s’ils sont fournis', () => {
    expect(mapEvents(fdMatch(), at)).toEqual([]);
    expect(mapLineups(fdMatch(), at)).toBeNull();
    const ev = mapEvents(
      fdMatch({
        goals: [
          {
            minute: 12,
            injuryTime: null,
            type: 'PENALTY',
            team: { id: 524 },
            scorer: { id: 9, name: 'Buteur' },
            assist: null,
            score: { home: 1, away: 0 },
          },
        ],
        bookings: [
          { minute: 80, team: { id: 516 }, player: { id: 7, name: 'Défenseur' }, card: 'RED' },
        ],
      }),
      at,
    );
    expect(ev.map((e) => e.type)).toEqual(['goal', 'card']);
    expect(ev[0]).toMatchObject({
      kind: 'penalty',
      side: 'home',
      scoreAfter: { home: 1, away: 0 },
    });
  });

  it('classement : seul le tableau général, aucune zone supposée', () => {
    const s: FdStandings = {
      competition: { id: 2015, name: 'Ligue 1', code: 'FL1' },
      season: { id: 2400, startDate: '2026-08-15', endDate: '2027-05-22', currentMatchday: 14 },
      standings: [
        {
          stage: 'REGULAR_SEASON',
          type: 'TOTAL',
          group: null,
          table: [
            {
              position: 1,
              team: { id: 524, name: 'PSG', shortName: 'PSG', tla: 'PSG', crest: null },
              playedGames: 14,
              form: 'W,W,D,L,W',
              won: 10,
              draw: 3,
              lost: 1,
              points: 33,
              goalsFor: 30,
              goalsAgainst: 10,
              goalDifference: 20,
            },
          ],
        },
        { stage: 'REGULAR_SEASON', type: 'HOME', group: null, table: [] },
      ],
    };
    const st = mapStandings(s, at);
    expect(st.groups).toHaveLength(1);
    expect(st.groups[0]!.rows[0]).toMatchObject({
      rank: 1,
      points: 33,
      form: ['W', 'W', 'D', 'L', 'W'],
      zone: null,
    });
  });
});

function provider(routes: Record<string, () => Response>, extra: Record<string, unknown> = {}) {
  const calls: URL[] = [];
  const fetchImpl = (async (url: URL, init?: RequestInit) => {
    calls.push(url);
    expect((init?.headers as Record<string, string>)['X-Auth-Token']).toBe('jeton');
    const key = Object.keys(routes).find((k) => url.pathname.endsWith(k));
    return key ? routes[key]!() : new Response('{}', { status: 404 });
  }) as unknown as typeof fetch;
  const p = new FootballDataOrgProvider({
    apiKey: 'jeton',
    baseUrl: 'https://example.invalid/v4',
    competitions: [],
    fetchImpl,
    sleep: async () => {},
    now: () => at,
    warmUp: false,
    ...extra,
  });
  return { p, calls };
}
const json =
  (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json', ...headers },
    });

describe('football-data.org : transport', () => {
  it('matchs du jour : un seul appel, uniquement les matchs de la date demandée', async () => {
    const { p, calls } = provider({
      '/matches': json({
        matches: [fdMatch(), fdMatch({ id: 502, utcDate: '2026-12-01T19:00:00Z' })],
      }),
    });
    const ms = await p.getMatchesByUtcDate('2026-11-30');
    expect(ms.map((m) => m.id)).toEqual(['m_fd_501']);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.searchParams.get('dateFrom')).toBe('2026-11-30');
  });

  it('compétitions filtrées par code, couverture honnête', async () => {
    const comp = (id: number, code: string, type = 'LEAGUE') => ({
      id,
      code,
      type,
      name: code,
      emblem: null,
      area: { id: 1, name: 'France', code: 'FRA' },
      currentSeason: { id: 1, startDate: '2026-08-15', endDate: '2027-05-22', currentMatchday: 14 },
    });
    const { p } = provider(
      {
        '/competitions': json({
          competitions: [comp(2015, 'FL1'), comp(2021, 'PL'), comp(2001, 'CL', 'CUP')],
        }),
      },
      { competitions: ['FL1', 'CL'] },
    );
    const list = await p.listCompetitions();
    expect(list.map((c) => c.competition.id)).toEqual(['c_fd_2015', 'c_fd_2001']);
    expect(list[0]!.competition.currentSeason?.label).toBe('2026-27');
    expect(list[0]!.coverage).toMatchObject({ standings: true, lineups: false, transfers: false });
  });

  it('403 (hors offre) ⇒ erreur « plan » ; jeton invalide ⇒ « auth » ; 404 ⇒ null', async () => {
    const { p } = provider({
      '/standings': json(
        { message: 'The resource you are looking for is restricted.', errorCode: 403 },
        403,
      ),
      '/persons/9': json({ message: 'Your API token is invalid.', errorCode: 400 }, 400),
    });
    await expect(p.getStandings('c_fd_2013')).rejects.toMatchObject({ kind: 'plan' });
    await expect(p.getPlayer('p_fd_9')).rejects.toMatchObject({ kind: 'auth' });
    expect(await p.getTeam('t_fd_1')).toBeNull();
    expect(p.health().healthy).toBe(true);
  });

  it('équipe : couleurs de club réutilisées, effectif mis en cache et cherchable', async () => {
    const { p, calls } = provider({
      '/teams/524': json({
        id: 524,
        name: 'Paris Saint-Germain FC',
        shortName: 'PSG',
        tla: 'PSG',
        crest: null,
        area: { id: 2081, name: 'France', code: 'FRA' },
        founded: 1970,
        clubColors: 'Red / Navy Blue',
        venue: 'Parc des Princes',
        coach: { id: 77, name: 'Entraîneur' },
        squad: [
          {
            id: 9,
            name: 'Joueur Réel',
            position: 'Centre-Forward',
            dateOfBirth: '1999-01-01',
            nationality: 'France',
          },
        ],
      }),
      '/matches': json({ matches: [fdMatch()] }),
    });
    const team = await p.getTeam('t_fd_524');
    expect(team).toMatchObject({
      name: 'Paris Saint-Germain FC',
      founded: 1970,
      venue: { name: 'Parc des Princes' },
    });
    expect(team?.kit?.primary).toBe('#D2122E');
    const squad = await p.getTeamSquad('t_fd_524');
    expect(squad?.[0]).toMatchObject({ name: 'Joueur Réel', position: 'F', marketValue: null });
    expect(calls).toHaveLength(1); // effectif servi depuis le cache
    const found = await p.search('joueur');
    expect(found.players.map((x) => x.name)).toEqual(['Joueur Réel']);
    expect((await p.search('paris')).teams[0]?.id).toBe('t_fd_524');
    // Les matchs suivants reprennent les vraies couleurs du club.
    const [m] = await p.getMatchesByUtcDate('2026-11-30');
    expect(m!.home.kit?.primary).toBe('#D2122E');
  });

  it('429 ⇒ attente indiquée par le fournisseur puis nouvel essai', async () => {
    let n = 0;
    const { p } = provider({
      '/matches': () =>
        n++ === 0
          ? new Response('{}', { status: 429, headers: { 'x-requestcounter-reset': '5' } })
          : new Response(JSON.stringify({ matches: [fdMatch()] }), { status: 200 }),
    });
    expect(await p.getLiveMatches()).toHaveLength(1);
  });
});
