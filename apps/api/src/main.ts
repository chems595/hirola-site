/** Point d'entrée API (REST + WebSocket). En dev, embarque aussi la synchro et les notifications. */
import { loadEnv } from './config/env';
import { createContainer } from './container';
import { buildServer } from './http/server';
import { startDispatchLoop } from './notifications/dispatcher';
import { startSyncLoop } from './sync/engine';

async function main(): Promise<void> {
  const env = loadEnv();
  const bootLog = {
    info: (o: object, m?: string) => console.log(JSON.stringify({ level: 'info', msg: m, ...o })),
    warn: (o: object, m?: string) => console.warn(JSON.stringify({ level: 'warn', msg: m, ...o })),
    error: (o: object, m?: string) =>
      console.error(JSON.stringify({ level: 'error', msg: m, ...o })),
  };
  const c = await createContainer(env, bootLog);
  const app = await buildServer({
    env,
    readModel: c.readModel,
    news: c.news,
    installations: c.installations,
    hub: c.hub,
    status: c.status,
    readiness: c.readiness,
    ...(c.redis ? { redis: c.redis } : {}),
  });
  const log = {
    info: app.log.info.bind(app.log),
    warn: app.log.warn.bind(app.log),
    error: app.log.error.bind(app.log),
  };
  await c.hub.start();

  const stops: (() => void)[] = [];
  if (env.RUN_SYNC_IN_PROCESS) {
    stops.push(startSyncLoop(c.engine, c.lock, log));
    stops.push(startDispatchLoop(c.dispatcher, log));
  }
  if (c.provider.environment === 'demo') {
    app.log.warn('DONNÉES DE DÉMONSTRATION : fournisseur fictif actif (interdit en production).');
  }

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'arrêt en cours');
    stops.forEach((s) => s());
    await app.close();
    await c.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ host: env.HOST, port: env.PORT });
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
