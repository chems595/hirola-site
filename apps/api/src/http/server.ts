/** Serveur HTTP Fastify : sécurité, validation, routes REST v1 et WebSocket. */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import compress from '@fastify/compress';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import {
  isDateKey,
  isValidTimeZone,
  NOTIFICATION_CATEGORIES,
  type ApiErrorBody,
  type RegisterInstallationResponse,
} from '@pf/domain';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { Redis } from 'ioredis';
import { z } from 'zod';
import type { Env } from '../config/env';
import type { LiveHub } from '../realtime/hub';
import { monetizationConfig } from '../services/monetization';
import type { NewsService } from '../services/news';
import { NotFoundError, type ReadModel } from '../services/read-model';
import type { InstallationRepository } from '../store/types';
import type { StatusStore } from '../sync/status';
import { CircuitOpenError } from '../lib/circuit-breaker';
import { ProviderError } from '../lib/retry';
import { createWebHandler } from './web';

export interface ServerDeps {
  env: Env;
  readModel: ReadModel;
  news?: NewsService;
  installations: InstallationRepository;
  hub: LiveHub;
  status: StatusStore;
  redis?: Redis;
  readiness?: () => Promise<boolean>;
}

const idParam = z.object({
  id: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9_\-:.]+$/),
});
const uuidParam = z.object({ id: z.uuid() });

const pushTokenSchema = z
  .string()
  .max(256)
  .regex(/^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/, 'Jeton Expo attendu');

const registerSchema = z.object({
  platform: z.enum(['ios', 'android', 'web']),
  locale: z
    .string()
    .min(2)
    .max(35)
    .regex(/^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,8})*$/),
  timeZone: z.string().max(64).refine(isValidTimeZone, 'Fuseau inconnu'),
  pushToken: pushTokenSchema.nullable(),
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const preferencesSchema = z.object({
  follows: z
    .array(
      z.object({ kind: z.enum(['team', 'competition', 'match', 'player']), id: idParam.shape.id }),
    )
    .max(500),
  categories: z.array(z.enum(NOTIFICATION_CATEGORIES)).max(NOTIFICATION_CATEGORIES.length),
  quietHours: z.object({ start: hhmm, end: hhmm }).nullable(),
});

const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorBody['error']['code'],
    message: string,
  ) {
    super(message);
  }
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new HttpError(400, 'bad_request', z.prettifyError(r.error));
  return r.data;
}

function cache(reply: FastifyReply, seconds: number): void {
  reply.header(
    'cache-control',
    seconds > 0 ? `public, max-age=${seconds}, stale-while-revalidate=${seconds * 2}` : 'no-store',
  );
}

export async function buildServer(deps: ServerDeps): Promise<FastifyInstance> {
  const { env, readModel, installations, hub } = deps;
  const app = Fastify({
    logger:
      env.NODE_ENV === 'test'
        ? false
        : {
            level: env.LOG_LEVEL,
            // Jamais de secret dans les journaux.
            redact: ['req.headers.authorization', 'req.headers.cookie', 'body.pushToken'],
          },
    trustProxy: env.TRUST_PROXY,
    genReqId: () => randomUUID(),
    bodyLimit: 64 * 1024,
  });

  // Compression (une journée chargée : ~580 Ko de JSON → quelques dizaines de Ko).
  await app.register(compress, {
    global: true,
    threshold: 2048,
    encodings: ['br', 'gzip'],
    brotliOptions: { params: { 1: 4 } },
  });
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  });
  const origins = env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  await app.register(cors, {
    origin: origins,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    maxAge: 600,
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_PER_MINUTE,
    timeWindow: '1 minute',
    ...(deps.redis ? { redis: deps.redis, nameSpace: 'pf:rl:' } : {}),
    errorResponseBuilder: (req) => ({
      error: { code: 'rate_limited', message: 'Trop de requêtes', requestId: String(req.id) },
    }),
  });
  await app.register(websocket, { options: { maxPayload: 16 * 1024 } });

  app.setErrorHandler((err: unknown, req, reply) => {
    const requestId = String(req.id);
    if (err instanceof HttpError)
      return reply
        .status(err.status)
        .send({ error: { code: err.code, message: err.message, requestId } });
    if (err instanceof NotFoundError)
      return reply
        .status(404)
        .send({ error: { code: 'not_found', message: err.message, requestId } });
    if (err instanceof ProviderError && err.kind === 'plan') {
      // Donnée hors de l'offre souscrite auprès du fournisseur (ex. offre gratuite) : pas une panne.
      return reply.status(403).send({
        error: {
          code: 'not_in_plan',
          message: 'Donnée non incluse dans l’offre actuelle du fournisseur',
          requestId,
        },
      });
    }
    if (err instanceof ProviderError || err instanceof CircuitOpenError) {
      req.log.warn({ err: err.message }, 'provider unavailable');
      return reply.status(503).send({
        error: {
          code: 'provider_unavailable',
          message: 'Source de données temporairement indisponible',
          requestId,
        },
      });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status === 429) return reply.status(429).send(err);
    if (status && status >= 400 && status < 500)
      return reply
        .status(status)
        .send({ error: { code: 'bad_request', message: (err as Error).message, requestId } });
    req.log.error({ err }, 'unhandled error');
    return reply
      .status(500)
      .send({ error: { code: 'internal', message: 'Erreur interne', requestId } });
  });
  const serveWeb = env.WEB_DIST_DIR ? createWebHandler(env.WEB_DIST_DIR) : null;
  app.setNotFoundHandler(async (req, reply) => {
    if (serveWeb && (await serveWeb(req, reply))) return reply;
    return reply
      .status(404)
      .send({ error: { code: 'not_found', message: 'Route inconnue', requestId: String(req.id) } });
  });

  // --- Santé ------------------------------------------------------------------------------------
  app.get('/health/live', async () => ({ ok: true }));
  app.get('/health/ready', async (_req, reply) => {
    const ok = deps.readiness ? await deps.readiness().catch(() => false) : true;
    return reply.status(ok ? 200 : 503).send({ ok });
  });
  app.get('/v1/status', async (_req, reply) => {
    cache(reply, 0);
    const st = await deps.status.read();
    return {
      environment: readModel.environment,
      sync: st,
      realtime: { connections: hub.connectionCount },
      serverTime: new Date().toISOString(),
    };
  });

  // --- Matchs -----------------------------------------------------------------------------------
  app.get('/v1/matches', async (req, reply) => {
    const q = parse(
      z.object({
        date: z.string().refine(isDateKey, 'date AAAA-MM-JJ attendue'),
        tz: z.string().max(64).refine(isValidTimeZone, 'Fuseau inconnu').default('UTC'),
      }),
      req.query,
    );
    const res = await readModel.day(q.date, q.tz);
    const today = new Date().toISOString().slice(0, 10);
    cache(reply, q.date < today ? 60 : 5);
    return res;
  });
  app.get('/v1/matches/live', async (_req, reply) => {
    cache(reply, 3);
    return readModel.live();
  });
  app.get('/v1/matches/:id', async (req, reply) => {
    const { id } = parse(idParam, req.params);
    cache(reply, 3);
    return readModel.match(id);
  });
  app.get('/v1/matches/:id/h2h', async (req, reply) => {
    const { id } = parse(idParam, req.params);
    cache(reply, 600);
    return readModel.headToHead(id);
  });

  // --- Catalogue ----------------------------------------------------------------------------------
  app.get('/v1/competitions', async (_req, reply) => {
    cache(reply, 300);
    return readModel.competitions();
  });
  app.get('/v1/competitions/:id', async (req, reply) => {
    const { id } = parse(idParam, req.params);
    cache(reply, 60);
    return readModel.competitionPage(id);
  });
  app.get('/v1/teams/:id', async (req, reply) => {
    const { id } = parse(idParam, req.params);
    cache(reply, 120);
    return readModel.team(id);
  });
  app.get('/v1/players/:id', async (req, reply) => {
    const { id } = parse(idParam, req.params);
    cache(reply, 300);
    return readModel.player(id);
  });
  app.get('/v1/transfers', async (req, reply) => {
    const { teamIds } = parse(
      z.object({
        teamIds: z
          .string()
          .max(1400)
          .transform((v) => v.split(',').filter(Boolean))
          .pipe(z.array(idParam.shape.id).min(1).max(10)),
      }),
      req.query,
    );
    cache(reply, 600);
    return readModel.transfersFor(teamIds);
  });
  app.get('/v1/search', async (req, reply) => {
    const { q } = parse(z.object({ q: z.string().trim().min(2).max(64) }), req.query);
    cache(reply, 300);
    return readModel.search(q);
  });

  app.get('/v1/config/monetization', async (_req, reply) => {
    cache(reply, 300);
    return monetizationConfig(env);
  });

  // --- Actualités -------------------------------------------------------------------------------
  app.get('/v1/news', async (req, reply) => {
    const q = parse(
      z.object({ teamId: idParam.shape.id.optional(), competitionId: idParam.shape.id.optional() }),
      req.query,
    );
    if (!deps.news) throw new HttpError(404, 'not_found', 'Actualités non configurées');
    let teamNames: string[] | undefined;
    if (q.teamId) {
      const t = await readModel.team(q.teamId).catch(() => null);
      teamNames = t ? [t.data.team.name, t.data.team.shortName] : [];
    }
    const items = await deps.news.list({ ...q, ...(teamNames ? { teamNames } : {}) });
    cache(reply, 120);
    return {
      data: items,
      meta: {
        environment: readModel.environment,
        generatedAt: new Date().toISOString(),
        sources: [],
        lastSyncedAt: null,
        freshness: 'fresh',
        providerHealthy: true,
      },
    };
  });

  // --- Installations & notifications (aucun compte) --------------------------------------------
  const authenticate = async (req: FastifyRequest): Promise<string> => {
    const { id } = parse(uuidParam, req.params);
    const header = req.headers.authorization ?? '';
    const secret = header.startsWith('Bearer ') ? header.slice(7) : '';
    const inst = secret ? await installations.get(id) : null;
    const a = Buffer.from(sha256(secret), 'hex');
    const b = Buffer.from(inst?.secretHash ?? sha256(`invalid:${randomUUID()}`), 'hex');
    if (!inst || a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new HttpError(401, 'unauthorized', 'Installation inconnue ou secret invalide');
    }
    return id;
  };

  app.post(
    '/v1/installations',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const body = parse(registerSchema, req.body);
      const id = randomUUID();
      const secret = randomBytes(32).toString('base64url');
      await installations.create({
        id,
        secretHash: sha256(secret),
        platform: body.platform,
        locale: body.locale,
        timeZone: body.timeZone,
        pushToken: body.pushToken,
      });
      cache(reply, 0);
      const res: RegisterInstallationResponse = { installationId: id, installationSecret: secret };
      return reply.status(201).send(res);
    },
  );

  app.put('/v1/installations/:id', async (req, reply) => {
    const id = await authenticate(req);
    const body = parse(registerSchema.partial().omit({ platform: true }), req.body);
    await installations.touch(id, {
      ...(body.locale ? { locale: body.locale } : {}),
      ...(body.timeZone ? { timeZone: body.timeZone } : {}),
      ...(body.pushToken !== undefined ? { pushToken: body.pushToken } : {}),
    });
    return reply.status(204).send();
  });

  app.get('/v1/installations/:id/preferences', async (req, reply) => {
    const id = await authenticate(req);
    cache(reply, 0);
    const inst = await installations.get(id);
    if (!inst) throw new HttpError(404, 'not_found', 'Installation introuvable');
    return inst.preferences;
  });

  app.put('/v1/installations/:id/preferences', async (req, reply) => {
    const id = await authenticate(req);
    await installations.setPreferences(id, parse(preferencesSchema, req.body));
    return reply.status(204).send();
  });

  /** Droit à l'effacement : supprime toutes les données serveur de l'installation. */
  app.delete('/v1/installations/:id', async (req, reply) => {
    const id = await authenticate(req);
    await installations.delete(id);
    return reply.status(204).send();
  });

  // --- Temps réel -------------------------------------------------------------------------------
  app.get('/v1/live', { websocket: true }, (socket) => hub.handle(socket));

  return app;
}
