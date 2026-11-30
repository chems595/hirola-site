/** Composition des dépendances selon la configuration (mémoire en dev, Postgres/Redis en prod). */
import { randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';
import pg from 'pg';
import type { Env } from './config/env';
import { migrate } from './db/migrate';
import { NotificationDispatcher } from './notifications/dispatcher';
import { ExpoPushTransport, LogTransport, type PushTransport } from './notifications/transport';
import { configureProviderImages } from './providers/api-football/mapping';
import { ApiFootballProvider } from './providers/api-football/provider';
import { DemoProvider } from './providers/demo/provider';
import { configureFootballDataImages } from './providers/football-data/mapping';
import { FootballDataOrgProvider } from './providers/football-data/provider';
import type { FootballDataProvider } from './providers/types';
import { MemoryBus, RedisBus, type Bus } from './realtime/bus';
import { LiveHub } from './realtime/hub';
import { NewsService } from './services/news';
import { ReadModel } from './services/read-model';
import { MemoryInstallationRepository, MemoryMatchRepository } from './store/memory';
import { PgInstallationRepository, PgMatchRepository } from './store/postgres';
import type { InstallationRepository, MatchRepository } from './store/types';
import { SyncEngine, type Logger } from './sync/engine';
import { DEFAULT_INTERVALS, FOOTBALL_DATA_INTERVALS, FREE_PLAN_INTERVALS } from './sync/planner';
import {
  AlwaysLeader,
  MemoryStatusStore,
  RedisLeaderLock,
  RedisStatusStore,
  type LeaderLock,
  type StatusStore,
} from './sync/status';

export interface Container {
  env: Env;
  provider: FootballDataProvider;
  matches: MatchRepository;
  installations: InstallationRepository;
  bus: Bus;
  status: StatusStore;
  lock: LeaderLock;
  engine: SyncEngine;
  dispatcher: NotificationDispatcher;
  transport: PushTransport;
  readModel: ReadModel;
  news: NewsService;
  hub: LiveHub;
  redis?: Redis;
  readiness: () => Promise<boolean>;
  close: () => Promise<void>;
}

export function createProvider(env: Env): FootballDataProvider {
  configureProviderImages(env.SHOW_PROVIDER_IMAGES);
  configureFootballDataImages(env.SHOW_PROVIDER_IMAGES);
  if (env.DATA_PROVIDER === 'football-data') {
    if (!env.FOOTBALL_DATA_KEY) throw new Error('FOOTBALL_DATA_KEY manquant');
    return new FootballDataOrgProvider({
      apiKey: env.FOOTBALL_DATA_KEY,
      perMinute: env.FOOTBALL_DATA_PER_MINUTE,
      competitions: env.FOOTBALL_DATA_COMPETITIONS.split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    });
  }
  if (env.DATA_PROVIDER === 'api-football') {
    if (!env.API_FOOTBALL_KEY) throw new Error('API_FOOTBALL_KEY manquant');
    return new ApiFootballProvider({
      apiKey: env.API_FOOTBALL_KEY,
      baseUrl: env.API_FOOTBALL_BASE_URL,
      dailyQuota: env.API_FOOTBALL_DAILY_QUOTA,
      perMinute: env.API_FOOTBALL_PER_MINUTE,
      coldReserve: env.COLD_REQUEST_RESERVE,
      freePlan: env.SYNC_PROFILE === 'free',
      leagues: env.API_FOOTBALL_LEAGUES.split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  }
  return new DemoProvider({
    seed: env.DEMO_SEED,
    timeScale: env.DEMO_TIME_SCALE,
    stressMatches: env.DEMO_STRESS_MATCHES,
  });
}

export async function createContainer(env: Env, log: Logger): Promise<Container> {
  const provider = createProvider(env);
  let pool: pg.Pool | undefined;
  let redis: Redis | undefined;
  let redisSub: Redis | undefined;
  let matches: MatchRepository;
  let installations: InstallationRepository;
  let bus: Bus;
  let status: StatusStore;
  let lock: LeaderLock;

  if (env.DATABASE_URL) {
    pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 20, idleTimeoutMillis: 30_000 });
    await migrate(pool);
    matches = new PgMatchRepository(pool);
    installations = new PgInstallationRepository(pool);
  } else {
    matches = new MemoryMatchRepository();
    installations = new MemoryInstallationRepository();
  }

  if (env.REDIS_URL) {
    redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3, lazyConnect: false });
    redisSub = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
    bus = new RedisBus(redis, redisSub);
    status = new RedisStatusStore(redis);
    lock = new RedisLeaderLock(redis, `${process.pid}-${randomUUID()}`);
  } else {
    bus = new MemoryBus();
    status = new MemoryStatusStore();
    lock = new AlwaysLeader();
  }

  const transport: PushTransport =
    env.PUSH_TRANSPORT === 'expo'
      ? new ExpoPushTransport(env.EXPO_ACCESS_TOKEN)
      : new LogTransport((o, m) => log.info(o, m));

  const engine = new SyncEngine(
    provider,
    matches,
    bus,
    status,
    log,
    env.DATA_PROVIDER === 'football-data'
      ? FOOTBALL_DATA_INTERVALS
      : env.SYNC_PROFILE === 'free'
        ? FREE_PLAN_INTERVALS
        : DEFAULT_INTERVALS,
  );
  const dispatcher = new NotificationDispatcher(matches, installations, transport, log);
  const readModel = new ReadModel(provider, matches, status);
  const hub = new LiveHub(bus, provider.environment);
  const news = new NewsService(
    matches,
    env.NEWS_FEEDS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

  return {
    env,
    provider,
    matches,
    installations,
    bus,
    status,
    lock,
    engine,
    dispatcher,
    transport,
    readModel,
    news,
    hub,
    ...(redis ? { redis } : {}),
    readiness: async () => {
      if (pool) await pool.query('SELECT 1');
      if (redis) await redis.ping();
      return true;
    },
    close: async () => {
      await lock.release().catch(() => undefined);
      await hub.stop();
      await pool?.end();
      redis?.disconnect();
      redisSub?.disconnect();
    },
  };
}
