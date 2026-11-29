/**
 * Droits de l'utilisateur (Premium, retrait de pub à vie). Source de vérité : le store via
 * RevenueCat. L'« aperçu démo » n'existe qu'avec les données de démonstration et n'implique
 * aucun paiement ; il est ignoré dès que l'environnement de données est réel.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistStorage } from '@/state/storage';

export type EntitlementSource = 'store' | 'demo_preview' | 'none';

interface EntitlementsState {
  premium: boolean;
  lifetimeAdFree: boolean;
  source: EntitlementSource;
  expiresAt: string | null;
  installedAt: string;
  setFromStore: (s: {
    premium: boolean;
    lifetimeAdFree: boolean;
    expiresAt: string | null;
  }) => void;
  setDemoPreview: (on: boolean) => void;
}

export const useEntitlements = create<EntitlementsState>()(
  persist(
    (set) => ({
      premium: false,
      lifetimeAdFree: false,
      source: 'none',
      expiresAt: null,
      installedAt: new Date().toISOString(),
      setFromStore: (s) => set({ ...s, source: s.premium || s.lifetimeAdFree ? 'store' : 'none' }),
      setDemoPreview: (on) =>
        set((s) =>
          s.source === 'store'
            ? s // jamais d'écrasement d'un achat réel
            : {
                premium: on,
                lifetimeAdFree: false,
                source: on ? 'demo_preview' : 'none',
                expiresAt: null,
              },
        ),
    }),
    { name: 'pf.entitlements.v1', storage: persistStorage, version: 1 },
  ),
);

/** Premium effectif : l'aperçu démo est ignoré hors données de démonstration. */
export function effectivePremium(
  s: Pick<EntitlementsState, 'premium' | 'source'>,
  environment: 'demo' | 'live' | undefined,
): boolean {
  if (!s.premium) return false;
  return s.source === 'store' || (s.source === 'demo_preview' && environment === 'demo');
}
