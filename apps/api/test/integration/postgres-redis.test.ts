/**
 * Tests d'intégration contre de VRAIS PostgreSQL et Redis.
 * Variables : TEST_DATABASE_URL (ex. postgres://pf@localhost:55432/pf_test), TEST_REDIS_URL.
 * Les tests sont ignorés (et signalés) si ces variables sont absentes.
 */
import { makeProvenance, type MatchChange } from '@pf/domain';
import { Redis } from 'ioredis';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../../src/db/migrate';
import { NotificationDispatcher } from '../../src/notifications/dispatcher';
import { LogTransport } from '../../src/notifications/transport';
import { RedisBus, type BusMessage } from '../../src/realtime/bus';
import { PgInstallationRepository, PgMatchRepository } from '../../src/store/postgres';
import { SyncEngine } from '../../src/sync/engine';
import { RedisLeaderLock, RedisStatusStore } from '../../src/sync/status';
import { baseMatch, ScriptedProvider, silentLog } from '../helpers';

const DB = process.env.TEST_DATABASE_URL;
const REDIS = process.env.TEST_REDIS_URL;
const enabled = Boolean(DB && REDIS);
if (!enabled)
  console.warn('⚠️  Tests d’intégration ignorés : TEST_DATABASE_URL / TEST_REDIS_URL absents.');

describe.skipIf(!enabled)('PostgreSQL + Redis', () => {
  let pool: pg.Pool;
  let redis: Redis;
  let redisSub: Redis;

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: DB });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    redis = new Redis(REDIS!);
    redisSub = new Redis(REDIS!);
    await redis.flushdb();
  });
  afterAll(async () => {
    await pool?.end();
    redis?.disconnect();
    redisSub?.disconnect();
  });

  it('migrations idempotentes', async () => {
    expect(await migrate(pool)).toEqual(['001_initial.sql']);
    expect(await migrate(pool)).toEqual([]);
  });

  it('commit atomique + outbox dédupliquée + claim exclusif', async () => {
    const repo = new PgMatchRepository(pool);
    const m = baseMatch({ id: 'm_pg_1' });
    const change: MatchChange = {
      kind: 'kickoff',
      matchId: m.id,
      dedupeKey: 'm_pg_1:status:kickoff',
      occurredAt: '2026-11-29T20:00:00Z',
      side: null,
      score: { home: 0, away: 0 },
      minute: 1,
      eventId: null,
      player: null,
    };
    expect(
      await repo.commit([{ match: m, syncedAt: '2026-11-29T20:00:00Z' }], [change]),
    ).toHaveLength(1);
    expect(
      await repo.commit([{ match: m, syncedAt: '2026-11-29T20:00:15Z' }], [change]),
    ).toHaveLength(0);
    const stored = await repo.getMatch('m_pg_1');
    expect(stored!.match.home.name).toBe('Alpha FC');
    expect(stored!.lastSyncedAt).toBe('2026-11-29T20:00:15.000Z');
    expect(stored!.events).toEqual([]);
    // Deux consommateurs concurrents : chaque changement réclamé une seule fois.
    const [a, b] = await Promise.all([repo.claimPendingChanges(10), repo.claimPendingChanges(10)]);
    expect(a.length + b.length).toBe(1);
    // Rangement par plage de dates (index kickoff)
    expect(
      await repo.listByKickoffRange(
        new Date('2026-11-29T00:00:00Z'),
        new Date('2026-11-30T00:00:00Z'),
      ),
    ).toHaveLength(1);
  });

  it('rollback complet si une écriture échoue', async () => {
    const repo = new PgMatchRepository(pool);
    const good = baseMatch({ id: 'm_pg_rb' });
    const bad = { ...baseMatch({ id: 'm_pg_bad' }), kickoff: 'not-a-date' };
    await expect(
      repo.commit(
        [
          { match: good, syncedAt: '2026-11-29T20:00:00Z' },
          { match: bad, syncedAt: '2026-11-29T20:00:00Z' },
        ],
        [],
      ),
    ).rejects.toThrow();
    expect(await repo.getMatch('m_pg_rb')).toBeNull();
  });

  it('installations : préférences, destinataires, réservation unique, suppression en cascade', async () => {
    const inst = new PgInstallationRepository(pool);
    const id = '7d1b2a3c-0000-4000-8000-000000000001';
    await inst.create({
      id,
      secretHash: 'h',
      platform: 'android',
      locale: 'es-ES',
      timeZone: 'Europe/Madrid',
      pushToken: 'ExponentPushToken[pg]',
    });
    await inst.setPreferences(id, {
      follows: [
        { kind: 'team', id: 't_af_10' },
        { kind: 'match', id: 'm_x' },
      ],
      categories: ['goal'],
      quietHours: { start: '23:00', end: '07:00' },
    });
    const got = await inst.get(id);
    expect(got!.preferences.follows).toHaveLength(2);
    expect(got!.preferences.quietHours).toEqual({ start: '23:00', end: '07:00' });
    expect(await inst.findRecipients([{ kind: 'team', id: 't_af_10' }], 'goal')).toHaveLength(1);
    expect(await inst.findRecipients([{ kind: 'team', id: 't_af_10' }], 'kickoff')).toHaveLength(0);
    expect(await inst.reserveDelivery(id, 'k1')).toBe(true);
    expect(await inst.reserveDelivery(id, 'k1')).toBe(false);
    await inst.touch(id, { pushToken: null });
    expect((await inst.get(id))!.pushToken).toBeNull();
    expect(await inst.delete(id)).toBe(true);
    const left = await pool.query(
      'SELECT count(*)::int AS n FROM follows WHERE installation_id = $1',
      [id],
    );
    expect(left.rows[0].n).toBe(0);
    const del = await pool.query(
      'SELECT count(*)::int AS n FROM notification_deliveries WHERE installation_id = $1',
      [id],
    );
    expect(del.rows[0].n).toBe(0);
  });

  it('résumé du matin : pagination des abonnés ayant activé la catégorie', async () => {
    const inst = new PgInstallationRepository(pool);
    const ids = [
      '7d1b2a3c-0000-4000-8000-0000000000a1',
      '7d1b2a3c-0000-4000-8000-0000000000a2',
      '7d1b2a3c-0000-4000-8000-0000000000a3',
    ];
    for (const [i, id] of ids.entries()) {
      await inst.create({
        id,
        secretHash: 'h',
        platform: 'ios',
        locale: 'fr-FR',
        timeZone: 'Europe/Paris',
        pushToken: `ExponentPushToken[d${i}]`,
      });
      await inst.setPreferences(id, {
        follows: [{ kind: 'team', id: 't_af_10' }],
        categories: i === 2 ? ['goal'] : ['goal', 'daily_digest'],
        quietHours: null,
      });
    }
    const first = await inst.listDigestSubscribers(null, 1);
    expect(first.map((x) => x.id)).toEqual([ids[0]]);
    const next = await inst.listDigestSubscribers(first[0]!.id, 10);
    expect(next.map((x) => x.id)).toEqual([ids[1]]);
    expect(next[0]!.preferences.follows).toEqual([{ kind: 'team', id: 't_af_10' }]);
    for (const id of ids) await inst.delete(id);
  });

  it('purge de rétention', async () => {
    const inst = new PgInstallationRepository(pool);
    await inst.create({
      id: '7d1b2a3c-0000-4000-8000-000000000002',
      secretHash: 'h',
      platform: 'ios',
      locale: 'fr',
      timeZone: 'UTC',
      pushToken: null,
    });
    await pool.query("UPDATE installations SET last_seen_at = now() - interval '500 days'");
    expect(await inst.purgeInactive(new Date(Date.now() - 395 * 86_400_000))).toBe(1);
  });

  it('chaîne complète sur Postgres + bus Redis : but ⇒ diffusion inter-processus ⇒ notification unique', async () => {
    const repo = new PgMatchRepository(pool);
    const inst = new PgInstallationRepository(pool);
    const bus = new RedisBus(redis, redisSub);
    const received: BusMessage[] = [];
    const unsub = await bus.subscribe((m) => received.push(m));
    const provider = new ScriptedProvider();
    const engine = new SyncEngine(provider, repo, bus, new RedisStatusStore(redis), silentLog);
    const transport = new LogTransport();
    const dispatcher = new NotificationDispatcher(repo, inst, transport, silentLog);
    const id = '7d1b2a3c-0000-4000-8000-000000000003';
    await inst.create({
      id,
      secretHash: 'h',
      platform: 'ios',
      locale: 'de-DE',
      timeZone: 'Europe/Berlin',
      pushToken: 'ExponentPushToken[de]',
    });
    await inst.setPreferences(id, {
      follows: [{ kind: 'competition', id: 'c_af_61' }],
      categories: ['goal'],
      quietHours: null,
    });

    const live = baseMatch({
      id: 'm_pg_live',
      status: 'second_half',
      score: {
        current: { home: 0, away: 0 },
        halftime: null,
        fulltime: null,
        extraTime: null,
        penalties: null,
      },
    });
    provider.set(live);
    await engine.tick(new Date('2026-11-29T20:50:00Z'));
    provider.set({ ...live, score: { ...live.score, current: { home: 0, away: 1 } } }, [
      {
        id: 'g',
        type: 'goal',
        kind: 'penalty',
        minute: 70,
        extraMinute: null,
        side: 'away',
        player: { id: 'p', name: 'K. Elfer', photoUrl: null },
        assist: null,
        scoreAfter: { home: 0, away: 1 },
        cancelled: false,
        provenance: makeProvenance('api-football', 'g', '2026-11-29T21:10:00Z'),
      },
    ]);
    const r = await engine.tick(new Date('2026-11-29T21:10:00Z'));
    expect(r.changes.map((c) => c.kind)).toEqual(['goal']);
    await new Promise((res) => setTimeout(res, 100));
    expect(received.some((m) => m.message.type === 'change')).toBe(true);
    const rep = await dispatcher.drain();
    expect(rep.sent).toBe(1);
    expect(transport.sent[0]!.message.title).toBe('Tor für Beta');
    expect((await dispatcher.drain()).sent).toBe(0);
    expect((await new RedisStatusStore(redis).read())!.providerHealthy).toBe(true);
    await unsub();
  });

  it('verrou de leader : un seul worker actif', async () => {
    const a = new RedisLeaderLock(redis, 'A', 2_000, 'pf:test:leader');
    const b = new RedisLeaderLock(redis, 'B', 2_000, 'pf:test:leader');
    expect(await a.acquireOrRenew()).toBe(true);
    expect(await b.acquireOrRenew()).toBe(false);
    expect(await a.acquireOrRenew()).toBe(true); // renouvellement
    await a.release();
    expect(await b.acquireOrRenew()).toBe(true);
  });
});
