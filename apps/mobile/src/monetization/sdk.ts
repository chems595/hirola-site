/**
 * Chargement paresseux des SDK natifs (iOS/Android). Absents dans Expo Go : l'app fonctionne sans.
 * Le Web utilise `sdk.web.ts`, pour ne jamais inclure ces modules natifs dans le bundle Web.
 */
import Constants from 'expo-constants';

export const nativeSdksAvailable = Constants.executionEnvironment !== 'storeClient';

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
