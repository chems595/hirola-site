import type { DataEnvironment, MonetizationConfig } from '@pf/domain';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useCompetitions } from '@/api/queries';
import { useSettings } from '@/state/settings';
import { effectivePremium, useEntitlements } from './entitlements';
import { useAdsConsent } from './native';
import type { AdContext } from './policy';

export function useMonetizationConfig() {
  return useQuery({
    queryKey: ['config', 'monetization'],
    queryFn: () => api.raw<MonetizationConfig>('/v1/config/monetization'),
    staleTime: 30 * 60_000,
  });
}

export function useDataEnvironment(): DataEnvironment | undefined {
  return useCompetitions().data?.meta.environment;
}

export function useIsPremium(): boolean {
  const env = useDataEnvironment();
  const e = useEntitlements();
  return effectivePremium(e, env);
}

/** Contexte complet pour décider d'afficher une annonce. */
export function useAdContext(extra: Partial<AdContext> = {}): AdContext {
  const config = useMonetizationConfig().data ?? null;
  const premium = useIsPremium();
  const lifetime = useEntitlements((s) => s.lifetimeAdFree && s.source === 'store');
  const dataSaver = useSettings((s) => s.dataSaver);
  const consent = useAdsConsent();
  return {
    config,
    adFree: premium || lifetime,
    canRequestAds: consent.canRequestAds,
    dataSaver,
    ...extra,
  };
}
