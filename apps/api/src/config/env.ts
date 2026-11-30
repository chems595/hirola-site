/**
 * Configuration validée au démarrage. Toute incohérence dangereuse fait échouer le démarrage
 * (fail-fast) plutôt que de servir des données douteuses en production.
 */
import { z } from 'zod';

const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Environnement de déploiement (distinct de NODE_ENV). */
  APP_ENV: z.enum(['local', 'staging', 'production']).default('local'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  DATA_PROVIDER: z.enum(['demo', 'api-football', 'football-data']).default('demo'),
  API_FOOTBALL_KEY: z.string().min(1).optional(),
  /** Jeton football-data.org (en-tête X-Auth-Token) : uniquement côté serveur. */
  FOOTBALL_DATA_KEY: z.string().min(1).optional(),
  /** Codes des compétitions suivies (ex. PL,FL1,CL). Vide = toutes celles de l'offre. */
  FOOTBALL_DATA_COMPETITIONS: z.string().default(''),
  FOOTBALL_DATA_PER_MINUTE: z.coerce.number().int().positive().default(10),
  API_FOOTBALL_BASE_URL: z.url().default('https://v3.football.api-sports.io'),
  /** Quota contractuel (dépend de l'offre souscrite). */
  API_FOOTBALL_DAILY_QUOTA: z.coerce.number().int().positive().default(7_500),
  API_FOOTBALL_PER_MINUTE: z.coerce.number().int().positive().default(300),
  /** Compétitions synchronisées (identifiants fournisseur, séparés par des virgules). Vide = toutes. */
  API_FOOTBALL_LEAGUES: z.string().default(''),
  /**
   * Profil de synchronisation : `standard` (offre payante, direct ~15 s) ou `free`
   * (offre gratuite ~100 requêtes/jour : direct actualisé toutes les ~15 min, signalé à l'écran).
   */
  SYNC_PROFILE: z.enum(['standard', 'free']).default('standard'),
  /** Requêtes réservées à la synchronisation : les fiches à la demande s'arrêtent sous ce seuil. */
  COLD_REQUEST_RESERVE: z.coerce.number().int().min(0).default(15),
  /**
   * Afficher logos et photos fournis par le fournisseur. Ils ne sont PAS sous licence :
   * usage privé de test uniquement ; refusé en production sans IMAGE_RIGHTS_CONFIRMED=true.
   */
  SHOW_PROVIDER_IMAGES: bool.default(false),
  IMAGE_RIGHTS_CONFIRMED: bool.default(false),
  /** Publicité : interrupteur général et confirmation de conformité (AIPD, CMP — gate G17). */
  ADS_ENABLED: bool.default(true),
  ADS_COMPLIANCE_CONFIRMED: bool.default(false),
  /** Premium : interrupteur et confirmation de conformité (CGV, rétractation — gate G15). */
  PREMIUM_ENABLED: bool.default(true),
  PREMIUM_COMPLIANCE_CONFIRMED: bool.default(false),
  /** Flux RSS d'actualités (titres + liens uniquement), séparés par des virgules. */
  NEWS_FEEDS: z.string().default('https://feeds.bbci.co.uk/sport/football/rss.xml'),

  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),

  CORS_ORIGINS: z.string().default('http://localhost:8081,http://localhost:19006'),
  /**
   * Dossier de la version Web à servir depuis l'API (hébergement personnel : `apps/api/web`,
   * produit par `pnpm build:web-host`). Absent = API seule.
   */
  WEB_DIST_DIR: z.string().min(1).optional(),
  TRUST_PROXY: bool.default(false),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),

  PUSH_TRANSPORT: z.enum(['log', 'expo']).default('log'),
  EXPO_ACCESS_TOKEN: z.string().optional(),

  /** Exécuter la synchronisation dans le processus API (dev). En prod : processus worker dédié. */
  RUN_SYNC_IN_PROCESS: bool.default(true),
  DEMO_SEED: z.string().default('projet-football'),
  /** Accélération de l'horloge de démonstration (1 = temps réel). */
  DEMO_TIME_SCALE: z.coerce.number().positive().max(60).default(1),
  /** Ajoute N matchs amicaux fictifs par jour (test de charge de l'écran d'accueil). */
  DEMO_STRESS_MATCHES: z.coerce.number().int().min(0).max(2000).default(0),
});

export type Env = z.infer<typeof schema>;

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    throw new ConfigError(`Configuration invalide : ${z.prettifyError(parsed.error)}`);
  }
  const env = parsed.data;

  // --- Garde-fous de production -----------------------------------------------------------------
  if (env.APP_ENV === 'production' || env.NODE_ENV === 'production') {
    if (env.DATA_PROVIDER === 'demo') {
      throw new ConfigError(
        'DATA_PROVIDER=demo est interdit en production : les données de démonstration ne doivent jamais être servies comme de vrais résultats.',
      );
    }
    if (!env.DATABASE_URL) throw new ConfigError('DATABASE_URL est obligatoire en production.');
    if (!env.REDIS_URL) throw new ConfigError('REDIS_URL est obligatoire en production.');
    if (env.PUSH_TRANSPORT !== 'expo') {
      throw new ConfigError('PUSH_TRANSPORT=expo est obligatoire en production.');
    }
    if (env.SHOW_PROVIDER_IMAGES && !env.IMAGE_RIGHTS_CONFIRMED) {
      throw new ConfigError(
        'SHOW_PROVIDER_IMAGES est interdit en production sans IMAGE_RIGHTS_CONFIRMED=true (licence logos/photos — gates G2/G3).',
      );
    }
    if (env.CORS_ORIGINS.split(',').some((o) => o.includes('localhost') || o.trim() === '*')) {
      throw new ConfigError('CORS_ORIGINS ne doit contenir ni localhost ni * en production.');
    }
  }
  if (env.DATA_PROVIDER === 'api-football' && !env.API_FOOTBALL_KEY) {
    throw new ConfigError('API_FOOTBALL_KEY est requis lorsque DATA_PROVIDER=api-football.');
  }
  if (env.DATA_PROVIDER === 'football-data' && !env.FOOTBALL_DATA_KEY) {
    throw new ConfigError('FOOTBALL_DATA_KEY est requis lorsque DATA_PROVIDER=football-data.');
  }
  return env;
}
