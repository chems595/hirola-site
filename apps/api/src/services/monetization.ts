/**
 * Configuration de monétisation servie aux applications.
 * Garde-fou : en production, publicité et Premium restent DÉSACTIVÉS tant que la conformité n'est
 * pas confirmée (ADS_COMPLIANCE_CONFIRMED / PREMIUM_COMPLIANCE_CONFIRMED) — gates G15 et G17.
 */
import { AD_PLACEMENTS, type AdPlacement, type MonetizationConfig } from '@pf/domain';
import type { Env } from '../config/env';

export function monetizationConfig(env: Env): MonetizationConfig {
  const prod = env.APP_ENV === 'production' || env.NODE_ENV === 'production';
  const adsBlocked = prod && !env.ADS_COMPLIANCE_CONFIRMED;
  const premiumBlocked = prod && !env.PREMIUM_COMPLIANCE_CONFIRMED;
  const placements = Object.fromEntries(AD_PLACEMENTS.map((p) => [p, true])) as Record<
    AdPlacement,
    boolean
  >;
  // Interstitiel désactivé au lancement (voir MONETIZATION_STRATEGY.md §3.2).
  placements.interstitial_exit = false;
  return {
    ads: {
      enabled: env.ADS_ENABLED && !adsBlocked,
      personalized: false,
      placements,
      homeFeed: { firstAfterGroups: 3, everyGroups: 8, maxPerList: 3 },
      interstitial: { minDaysSinceInstall: 3, minIntervalMs: 10 * 60_000, maxPerDay: 2 },
      disabledReason: !env.ADS_ENABLED ? 'disabled' : adsBlocked ? 'compliance_pending' : null,
    },
    premium: {
      enabled: env.PREMIUM_ENABLED && !premiumBlocked,
      products: {
        monthly: 'pf_premium_monthly',
        yearly: 'pf_premium_yearly',
        lifetimeAdFree: 'pf_lifetime_adfree',
      },
      referencePrices: { monthly: '2,49 €', yearly: '19,99 €', lifetimeAdFree: '9,99 €' },
      disabledReason: !env.PREMIUM_ENABLED
        ? 'disabled'
        : premiumBlocked
          ? 'compliance_pending'
          : null,
    },
    sponsor: null,
  };
}
