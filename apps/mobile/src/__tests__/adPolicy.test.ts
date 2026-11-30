import type { MonetizationConfig } from '@pf/domain';
import {
  canShowInterstitial,
  homeFeedAdSlots,
  isPlacementAllowed,
  shouldNudge,
  type AdContext,
} from '../monetization/policy';
import { effectivePremium } from '../monetization/entitlements';

const config: MonetizationConfig = {
  ads: {
    enabled: true,
    personalized: false,
    placements: {
      home_feed: true,
      news_feed: true,
      competition_page: true,
      match_page: true,
      team_page: true,
      player_page: true,
      interstitial_exit: true,
      rewarded_advanced: true,
    },
    homeFeed: { firstAfterGroups: 3, everyGroups: 8, maxPerList: 3 },
    interstitial: { minDaysSinceInstall: 3, minIntervalMs: 600_000, maxPerDay: 2 },
    disabledReason: null,
  },
  premium: {
    enabled: true,
    products: { monthly: 'm', yearly: 'y', lifetimeAdFree: 'l' },
    referencePrices: { monthly: '2,49 €', yearly: '19,99 €', lifetimeAdFree: '9,99 €' },
    disabledReason: null,
  },
  sponsor: null,
};
const ctx = (o: Partial<AdContext> = {}): AdContext => ({
  config,
  adFree: false,
  canRequestAds: true,
  dataSaver: false,
  ...o,
});

describe('placements publicitaires', () => {
  it('jamais pour Premium / sans pub à vie, en économie de données, config absente ou coupée', () => {
    expect(isPlacementAllowed('home_feed', ctx())).toBe(true);
    expect(isPlacementAllowed('home_feed', ctx({ adFree: true }))).toBe(false);
    expect(isPlacementAllowed('home_feed', ctx({ dataSaver: true }))).toBe(false);
    expect(isPlacementAllowed('home_feed', ctx({ config: null }))).toBe(false);
    expect(
      isPlacementAllowed(
        'home_feed',
        ctx({ config: { ...config, ads: { ...config.ads, enabled: false } } }),
      ),
    ).toBe(false);
  });
  it('jamais sur un match en direct', () => {
    expect(isPlacementAllowed('match_page', ctx({ liveMatchOnScreen: true }))).toBe(false);
    expect(isPlacementAllowed('match_page', ctx({ liveMatchOnScreen: false }))).toBe(true);
  });
  it('accueil : pas avant le 3e groupe, tous les 8 groupes, 3 au maximum', () => {
    expect(homeFeedAdSlots(2, config.ads.homeFeed)).toEqual([]);
    expect(homeFeedAdSlots(10, config.ads.homeFeed)).toEqual([3]);
    expect(homeFeedAdSlots(100, config.ads.homeFeed)).toEqual([3, 11, 19]);
  });
  it('interstitiel : sortie d’un match terminé, après 3 jours, 10 min d’écart, 2 par jour', () => {
    const now = new Date('2026-12-10T20:00:00Z');
    const base = {
      installedAt: '2026-12-01T00:00:00Z',
      lastShownAt: null,
      shownToday: 0,
      leavingFinishedMatch: true,
    };
    expect(canShowInterstitial(ctx(), base, now)).toBe(true);
    expect(canShowInterstitial(ctx(), { ...base, leavingFinishedMatch: false }, now)).toBe(false);
    expect(canShowInterstitial(ctx(), { ...base, installedAt: '2026-12-09T00:00:00Z' }, now)).toBe(
      false,
    );
    expect(canShowInterstitial(ctx(), { ...base, shownToday: 2 }, now)).toBe(false);
    expect(canShowInterstitial(ctx(), { ...base, lastShownAt: '2026-12-10T19:55:00Z' }, now)).toBe(
      false,
    );
  });
});

describe('droits Premium', () => {
  it('l’aperçu démo est ignoré avec des données réelles ; un achat store compte toujours', () => {
    expect(effectivePremium({ premium: true, source: 'demo_preview' }, 'demo')).toBe(true);
    expect(effectivePremium({ premium: true, source: 'demo_preview' }, 'live')).toBe(false);
    expect(effectivePremium({ premium: true, source: 'store' }, 'live')).toBe(true);
    expect(effectivePremium({ premium: false, source: 'store' }, 'live')).toBe(false);
  });
});

describe('proposition Premium', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  const base = {
    enabled: true,
    premium: false,
    favorites: 3,
    installedAt: '2026-12-01T00:00:00Z',
    lastNudgeAt: null,
    now,
  };
  it('jamais avant 7 jours, sans 3 favoris, pour un abonné, ou plus d’une fois tous les 14 jours', () => {
    expect(shouldNudge(base)).toBe(true);
    expect(shouldNudge({ ...base, installedAt: '2026-12-18T00:00:00Z' })).toBe(false);
    expect(shouldNudge({ ...base, favorites: 2 })).toBe(false);
    expect(shouldNudge({ ...base, premium: true })).toBe(false);
    expect(shouldNudge({ ...base, enabled: false })).toBe(false);
    expect(shouldNudge({ ...base, lastNudgeAt: '2026-12-10T00:00:00Z' })).toBe(false);
    expect(shouldNudge({ ...base, lastNudgeAt: '2026-12-01T00:00:00Z' })).toBe(true);
  });
});
