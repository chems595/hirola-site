import { describe, expect, it } from 'vitest';
import { ConfigError, loadEnv } from '../../src/config/env';

describe('loadEnv — garde-fous de production', () => {
  it('valeurs par défaut de développement', () => {
    expect(loadEnv({}).DATA_PROVIDER).toBe('demo');
  });
  it('refuse les données de démonstration en production', () => {
    expect(() =>
      loadEnv({
        APP_ENV: 'production',
        DATABASE_URL: 'x',
        REDIS_URL: 'y',
        PUSH_TRANSPORT: 'expo',
        CORS_ORIGINS: 'https://app.example',
      }),
    ).toThrow(/demo est interdit/);
  });
  it('exige base, Redis, push réel et CORS strict en production', () => {
    const base = { APP_ENV: 'production', DATA_PROVIDER: 'api-football', API_FOOTBALL_KEY: 'k' };
    expect(() => loadEnv(base)).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ ...base, DATABASE_URL: 'x' })).toThrow(/REDIS_URL/);
    expect(() => loadEnv({ ...base, DATABASE_URL: 'x', REDIS_URL: 'y' })).toThrow(/PUSH_TRANSPORT/);
    expect(() =>
      loadEnv({ ...base, DATABASE_URL: 'x', REDIS_URL: 'y', PUSH_TRANSPORT: 'expo' }),
    ).toThrow(/CORS/);
    expect(
      loadEnv({
        ...base,
        DATABASE_URL: 'x',
        REDIS_URL: 'y',
        PUSH_TRANSPORT: 'expo',
        CORS_ORIGINS: 'https://app.example',
      }).APP_ENV,
    ).toBe('production');
  });
  it('exige la clé du fournisseur', () => {
    expect(() => loadEnv({ DATA_PROVIDER: 'api-football' })).toThrow(ConfigError);
  });
  it('rejette les valeurs invalides', () => {
    expect(() => loadEnv({ PORT: 'abc' })).toThrow(ConfigError);
  });
  it('refuse les images non licenciées en production', () => {
    const prod = {
      APP_ENV: 'production',
      DATA_PROVIDER: 'api-football',
      API_FOOTBALL_KEY: 'k',
      DATABASE_URL: 'x',
      REDIS_URL: 'y',
      PUSH_TRANSPORT: 'expo',
      CORS_ORIGINS: 'https://app.example',
    };
    expect(() => loadEnv({ ...prod, SHOW_PROVIDER_IMAGES: 'true' })).toThrow(
      /IMAGE_RIGHTS_CONFIRMED/,
    );
    expect(
      loadEnv({ ...prod, SHOW_PROVIDER_IMAGES: 'true', IMAGE_RIGHTS_CONFIRMED: 'true' })
        .SHOW_PROVIDER_IMAGES,
    ).toBe(true);
    expect(loadEnv({ SHOW_PROVIDER_IMAGES: 'true' }).SHOW_PROVIDER_IMAGES).toBe(true); // dev privé
  });
});
