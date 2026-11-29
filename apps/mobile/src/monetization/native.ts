/**
 * Accès aux SDK natifs de publicité et d'achats, chargés PARESSEUSEMENT :
 * - sur le Web et dans Expo Go, ils sont absents ⇒ l'application fonctionne sans eux ;
 * - dans un development build ou une version store, ils sont chargés à la demande.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { create } from 'zustand';

export const nativeSdksAvailable =
  Platform.OS !== 'web' && Constants.executionEnvironment !== 'storeClient';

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

type AnyModule = any;

export function loadAdsModule(): AnyModule | null {
  if (!nativeSdksAvailable) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-google-mobile-ads');
  } catch {
    return null;
  }
}

export function loadPurchasesModule(): AnyModule | null {
  if (!nativeSdksAvailable) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-purchases').default;
  } catch {
    return null;
  }
}
