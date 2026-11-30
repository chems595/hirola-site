import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env';
import { buildServer } from '../../src/http/server';
import { DemoProvider } from '../../src/providers/demo/provider';
import { MemoryBus } from '../../src/realtime/bus';
import { LiveHub } from '../../src/realtime/hub';
import { ReadModel } from '../../src/services/read-model';
import { MemoryInstallationRepository, MemoryMatchRepository } from '../../src/store/memory';
import { MemoryStatusStore } from '../../src/sync/status';

const now = new Date('2026-11-29T19:00:00Z');
const parent = mkdtempSync(join(tmpdir(), 'pf-web-'));
const dir = join(parent, 'web');
mkdirSync(join(dir, '_expo/static/js/web'), { recursive: true });
writeFileSync(join(dir, 'index.html'), '<!doctype html><title>PF</title>');
writeFileSync(join(dir, '_expo/static/js/web/entry-abc.js'), 'console.log(1)');
writeFileSync(join(dir, 'manifest.webmanifest'), '{}');
writeFileSync(join(parent, 'secret.txt'), 'ne doit jamais sortir');

const provider = new DemoProvider({ seed: 'web', timeScale: 1, stressMatches: 0, now: () => now });
const status = new MemoryStatusStore();
const hub = new LiveHub(new MemoryBus(), 'demo');
let app: Awaited<ReturnType<typeof buildServer>>;

beforeAll(async () => {
  app = await buildServer({
    env: loadEnv({ NODE_ENV: 'test', WEB_DIST_DIR: dir }),
    readModel: new ReadModel(provider, new MemoryMatchRepository(), status, () => now),
    installations: new MemoryInstallationRepository(),
    hub,
    status,
  });
});
afterAll(async () => {
  await app.close();
});

describe('version Web servie par l’API', () => {
  it('page d’accueil avec politique de sécurité stricte, sans cache', async () => {
    const r = await app.inject({ url: '/' });
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toContain('text/html');
    expect(r.headers['cache-control']).toBe('no-cache');
    expect(r.headers['content-security-policy']).toContain("script-src 'self'");
    expect(r.body).toContain('<title>PF</title>');
  });

  it('routes de l’application : la page unique gère la navigation', async () => {
    const r = await app.inject({ url: '/match/m_demo_1?x=1' });
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain('<title>PF</title>');
  });

  it('fichiers versionnés mis en cache longtemps, types corrects', async () => {
    const js = await app.inject({ url: '/_expo/static/js/web/entry-abc.js' });
    expect(js.statusCode).toBe(200);
    expect(js.headers['content-type']).toContain('javascript');
    expect(js.headers['cache-control']).toContain('immutable');
    const m = await app.inject({ url: '/manifest.webmanifest' });
    expect(m.headers['content-type']).toContain('manifest+json');
  });

  it('jamais de fichier hors du dossier, fichier absent = 404', async () => {
    for (const url of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2Fsecret.txt']) {
      const r = await app.inject({ url });
      expect(r.body).not.toContain('ne doit jamais sortir');
    }
    expect((await app.inject({ url: '/absent.js' })).statusCode).toBe(404);
  });

  it('l’API reste prioritaire et les routes inconnues de l’API restent en JSON', async () => {
    expect((await app.inject({ url: '/health/live' })).json()).toEqual({ ok: true });
    const r = await app.inject({ url: '/v1/inconnu' });
    expect(r.statusCode).toBe(404);
    expect(r.json().error.code).toBe('not_found');
  });
});
