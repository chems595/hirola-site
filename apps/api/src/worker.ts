/**
 * Worker de production : synchronisation fournisseur (un seul leader via verrou Redis),
 * distribution des notifications et tâches de rétention RGPD.
 */
import { loadEnv } from './config/env';
import { createContainer } from './container';
import { DigestJob } from './notifications/digest';
import { startDispatchLoop } from './notifications/dispatcher';
import { startSyncLoop } from './sync/engine';

const log = {
  info: (o: object, m?: string) =>
    console.log(JSON.stringify({ level: 'info', time: new Date().toISOString(), msg: m, ...o })),
  warn: (o: object, m?: string) =>
    console.warn(JSON.stringify({ level: 'warn', time: new Date().toISOString(), msg: m, ...o })),
  error: (o: object, m?: string) =>
    console.error(JSON.stringify({ level: 'error', time: new Date().toISOString(), msg: m, ...o })),
};

/** Durée de conservation des installations inactives (voir DATA_PROTECTION_REGISTER.md). */
const INSTALLATION_RETENTION_DAYS = 395;

async function main(): Promise<void> {
  const env = loadEnv();
  const c = await createContainer(env, log);
  const stopSync = startSyncLoop(c.engine, c.lock, log);
  const stopDispatch = startDispatchLoop(c.dispatcher, log);
  const retention = setInterval(async () => {
    const n = await c.installations
      .purgeInactive(new Date(Date.now() - INSTALLATION_RETENTION_DAYS * 86_400_000))
      .catch(() => 0);
    if (n) log.info({ purged: n }, 'retention purge');
  }, 6 * 3_600_000);
  const digest = new DigestJob(c.matches, c.installations, c.transport, log);
  const digestTimer = setInterval(() => void digest.run().catch(() => undefined), 10 * 60_000);
  log.info({ provider: c.provider.id, environment: c.provider.environment }, 'worker started');

  const shutdown = async (): Promise<void> => {
    stopSync();
    stopDispatch();
    clearInterval(retention);
    clearInterval(digestTimer);
    await c.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
