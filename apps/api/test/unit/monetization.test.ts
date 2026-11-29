import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env';
import { monetizationConfig } from '../../src/services/monetization';

const prod = {
  APP_ENV: 'production',
  DATA_PROVIDER: 'api-football',
  API_FOOTBALL_KEY: 'k',
  DATABASE_URL: 'x',
  REDIS_URL: 'y',
  PUSH_TRANSPORT: 'expo',
  CORS_ORIGINS: 'https://app.example',
};

describe('configuration de monétisation', () => {
  it('développement : pub (non personnalisée) et Premium actifs, interstitiel désactivé', () => {
    const c = monetizationConfig(loadEnv({}));
    expect(c.ads.enabled).toBe(true);
    expect(c.ads.personalized).toBe(false);
    expect(c.ads.placements.interstitial_exit).toBe(false);
    expect(c.premium.enabled).toBe(true);
  });
  it('production : bloqués tant que la conformité n’est pas confirmée', () => {
    const c = monetizationConfig(loadEnv(prod));
    expect(c.ads).toMatchObject({ enabled: false, disabledReason: 'compliance_pending' });
    expect(c.premium).toMatchObject({ enabled: false, disabledReason: 'compliance_pending' });
    const ok = monetizationConfig(
      loadEnv({ ...prod, ADS_COMPLIANCE_CONFIRMED: 'true', PREMIUM_COMPLIANCE_CONFIRMED: 'true' }),
    );
    expect(ok.ads.enabled && ok.premium.enabled).toBe(true);
  });
  it('interrupteur général', () => {
    expect(monetizationConfig(loadEnv({ ADS_ENABLED: 'false' })).ads.disabledReason).toBe(
      'disabled',
    );
  });
});
