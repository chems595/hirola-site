import type { ServerMessage } from '@pf/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { loadEnv } from '../../src/config/env';
import { buildServer } from '../../src/http/server';
import { DemoProvider } from '../../src/providers/demo/provider';
import { MemoryBus } from '../../src/realtime/bus';
import { LiveHub } from '../../src/realtime/hub';
import { ReadModel } from '../../src/services/read-model';
import { MemoryInstallationRepository, MemoryMatchRepository } from '../../src/store/memory';
import { SyncEngine } from '../../src/sync/engine';
import { MemoryStatusStore } from '../../src/sync/status';
import { silentLog } from '../helpers';

const now = new Date('2026-11-29T19:00:00Z');
const env = loadEnv({ NODE_ENV: 'test', RATE_LIMIT_PER_MINUTE: '1000' });
const provider = new DemoProvider({ seed: 'http', timeScale: 1, stressMatches: 0, now: () => now });
const repo = new MemoryMatchRepository();
const installations = new MemoryInstallationRepository();
const bus = new MemoryBus();
const status = new MemoryStatusStore();
const hub = new LiveHub(bus, 'demo');
const engine = new SyncEngine(provider, repo, bus, status, silentLog);
let app: Awaited<ReturnType<typeof buildServer>>;

beforeAll(async () => {
  await engine.syncCompetitions();
  await engine.tick(now);
  await hub.start();
  app = await buildServer({
    env,
    readModel: new ReadModel(provider, repo, status, () => now),
    installations,
    hub,
    status,
  });
  await app.listen({ port: 0, host: '127.0.0.1' });
});
afterAll(async () => {
  await hub.stop();
  await app.close();
});

describe('REST', () => {
  it('journée : métadonnées demo, fraîcheur, en-têtes de sécurité et de cache', async () => {
    const r = await app.inject('/v1/matches?date=2026-11-29&tz=Europe/Paris');
    expect(r.statusCode).toBe(200);
    const body = r.json();
    expect(body.meta.environment).toBe('demo');
    expect(body.meta.providerHealthy).toBe(true);
    expect(body.data.matches.length).toBeGreaterThan(20);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['cache-control']).toContain('max-age');
  });

  it('archives chargées à la demande (hors fenêtre de synchro)', async () => {
    const r = await app.inject('/v1/matches?date=2026-10-04&tz=UTC');
    expect(r.statusCode).toBe(200);
    expect(r.json().data.matches.length).toBeGreaterThan(0);
  });

  it('validation stricte des entrées', async () => {
    expect((await app.inject('/v1/matches?date=29-11-2026')).statusCode).toBe(400);
    expect((await app.inject('/v1/matches?date=2026-11-29&tz=Mars/Base')).statusCode).toBe(400);
    expect((await app.inject("/v1/matches/abc'%20OR%201=1")).statusCode).toBe(400);
    expect((await app.inject('/v1/search?q=a')).statusCode).toBe(400);
    const nf = await app.inject('/v1/matches/m_demo_inexistant');
    expect(nf.statusCode).toBe(404);
    expect(nf.json().error.requestId).toBeTruthy();
    expect((await app.inject('/nope')).statusCode).toBe(404);
  });

  it('mercato de plusieurs équipes, actualités, configuration de monétisation', async () => {
    const r = await app.inject('/v1/transfers?teamIds=t_demo_1,t_demo_2,t_demo_3');
    expect(r.statusCode).toBe(200);
    expect(Array.isArray(r.json().data)).toBe(true);
    expect((await app.inject('/v1/transfers?teamIds=')).statusCode).toBe(400);
    expect(
      (
        await app.inject(
          `/v1/transfers?teamIds=${Array.from({ length: 11 }, (_, i) => `t${i}`).join(',')}`,
        )
      ).statusCode,
    ).toBe(400);
    const cfg = (await app.inject('/v1/config/monetization')).json();
    expect(cfg.ads.personalized).toBe(false);
  });

  it('centre de match, compétition, équipe, joueur, recherche, face-à-face', async () => {
    const day = (await app.inject('/v1/matches?date=2026-11-29&tz=UTC')).json().data.matches;
    const finished = day.find((m: { status: string }) => m.status === 'finished');
    const d = (await app.inject(`/v1/matches/${finished.id}`)).json().data;
    expect(d.events.length).toBeGreaterThan(0);
    expect(d.statistics.lines.length).toBeGreaterThan(5);
    expect(d.coverage.events).toBe(true);
    expect((await app.inject(`/v1/matches/${finished.id}/h2h`)).statusCode).toBe(200);
    const comp = (await app.inject(`/v1/competitions/${finished.competition.id}`)).json().data;
    expect(comp.competition.id).toBe(finished.competition.id);
    const team = (await app.inject(`/v1/teams/${finished.home.id}`)).json().data;
    expect(team.squad.length).toBeGreaterThan(15);
    const pl = (await app.inject(`/v1/players/${team.squad[5].id}`)).json().data;
    expect(pl.marketValue).toBeNull();
    expect((await app.inject('/v1/search?q=united')).json().data.teams.length).toBeGreaterThan(0);
    expect((await app.inject('/v1/competitions')).json().data.length).toBeGreaterThan(10);
  });
});

describe('installations (sans compte)', () => {
  it('cycle complet : enregistrement, préférences authentifiées, suppression', async () => {
    const reg = await app.inject({
      method: 'POST',
      url: '/v1/installations',
      payload: {
        platform: 'ios',
        locale: 'fr-FR',
        timeZone: 'Europe/Paris',
        pushToken: 'ExponentPushToken[abc123]',
      },
    });
    expect(reg.statusCode).toBe(201);
    const { installationId, installationSecret } = reg.json();
    expect(installationSecret.length).toBeGreaterThan(30);
    const auth = { authorization: `Bearer ${installationSecret}` };

    expect(
      (await app.inject({ method: 'GET', url: `/v1/installations/${installationId}/preferences` }))
        .statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/v1/installations/${installationId}/preferences`,
          headers: { authorization: 'Bearer wrong' },
        })
      ).statusCode,
    ).toBe(401);

    const prefs = {
      follows: [{ kind: 'team', id: 't_demo_1' }],
      categories: ['goal', 'full_time'],
      quietHours: { start: '23:00', end: '07:00' },
    };
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: `/v1/installations/${installationId}/preferences`,
          headers: auth,
          payload: prefs,
        })
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/v1/installations/${installationId}/preferences`,
          headers: auth,
        })
      ).json(),
    ).toEqual(prefs);

    const bad = await app.inject({
      method: 'PUT',
      url: `/v1/installations/${installationId}/preferences`,
      headers: auth,
      payload: { ...prefs, categories: ['spam'] },
    });
    expect(bad.statusCode).toBe(400);

    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: `/v1/installations/${installationId}`,
          headers: auth,
        })
      ).statusCode,
    ).toBe(204);
    expect(await installations.get(installationId)).toBeNull();
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/v1/installations/${installationId}/preferences`,
          headers: auth,
        })
      ).statusCode,
    ).toBe(401);
  });

  it('refuse un jeton push non conforme et un fuseau invalide', async () => {
    const r = await app.inject({
      method: 'POST',
      url: '/v1/installations',
      payload: { platform: 'ios', locale: 'fr', timeZone: 'UTC', pushToken: 'not-a-token' },
    });
    expect(r.statusCode).toBe(400);
    const r2 = await app.inject({
      method: 'POST',
      url: '/v1/installations',
      payload: { platform: 'ios', locale: 'fr', timeZone: 'Nowhere/City', pushToken: null },
    });
    expect(r2.statusCode).toBe(400);
  });
});

describe('WebSocket /v1/live', () => {
  it('hello, abonnement, diffusion ciblée, ping/pong, message invalide', async () => {
    const addr = app.server.address() as { port: number };
    const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/v1/live`);
    const received: ServerMessage[] = [];
    ws.on('message', (raw) => received.push(JSON.parse(String(raw))));
    await new Promise((r) => ws.once('open', r));
    await new Promise((r) => setTimeout(r, 50));
    expect(received[0]).toMatchObject({ type: 'hello', environment: 'demo' });

    ws.send(JSON.stringify({ type: 'subscribe', topics: ['match:abc'] }));
    ws.send(JSON.stringify({ type: 'ping', at: 1 }));
    ws.send('{oops');
    await new Promise((r) => setTimeout(r, 50));
    await bus.publish({
      topics: ['match:abc'],
      message: { type: 'provider_status', healthy: true, at: 'x' },
    });
    await bus.publish({
      topics: ['match:other'],
      message: { type: 'provider_status', healthy: false, at: 'y' },
    });
    await new Promise((r) => setTimeout(r, 50));
    const types = received.map((m) => m.type);
    expect(types).toContain('pong');
    expect(types).toContain('error');
    const statuses = received.filter((m) => m.type === 'provider_status');
    expect(statuses).toHaveLength(1);
    ws.close();
  });

  it('coupe un client qui inonde le serveur de messages', async () => {
    const addr = app.server.address() as { port: number };
    const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/v1/live`);
    await new Promise((r) => ws.once('open', r));
    const closed = new Promise<number>((r) => ws.once('close', (code) => r(code)));
    for (let i = 0; i < 100; i++) ws.send(JSON.stringify({ type: 'ping', at: i }));
    expect(await closed).toBe(1008);
  });
});
