/**
 * Accès aux SDK natifs de publicité et d'achats, chargés PARESSEUSEMENT :
 * - sur le Web et dans Expo Go, ils sont absents ⇒ l'application fonctionne sans eux ;
 * - dans un development build ou une version store, ils sont chargés à la demande.
 */
import { create } from 'zustand';

export { nativeSdksAvailable } from './sdk';

interface ConsentState {
  status: 'unknown' | 'ready' | 'unavailable';
  canRequestAds: boolean;
  set: (s: Partial<ConsentState>) => void;
}

export const useAdsConsentStore = create<ConsentState>((set) => ({
  status: 'unknown',
  canRequestAds: false,
  set: (s) => set(s),
}));

export function useAdsConsent(): { status: ConsentState['status']; canRequestAds: boolean } {
  const status = useAdsConsentStore((s) => s.status);
  const canRequestAds = useAdsConsentStore((s) => s.canRequestAds);
  return { status, canRequestAds };
}

/** Chargeurs des SDK : `sdk.ts` sur iOS/Android, `sdk.web.ts` (vide) sur le Web. */
export { loadAdsModule, loadPurchasesModule } from './sdk';
