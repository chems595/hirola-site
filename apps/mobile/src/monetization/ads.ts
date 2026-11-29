/**
 * Initialisation publicitaire (AdMob) : consentement via la CMP certifiée de Google (UMP, TCF),
 * annonces NON personnalisées, classement de contenu « tous publics ».
 * Les catégories sensibles (jeux d'argent, alcool, rencontres…) sont bloquées dans la console
 * AdMob (Contrôles de blocage) — réglage obligatoire avant publication.
 */
import { loadAdsModule, useAdsConsentStore } from './native';

let started = false;

export async function initAds(): Promise<void> {
  if (started) return;
  started = true;
  const ads = loadAdsModule();
  const store = useAdsConsentStore.getState();
  if (!ads) {
    store.set({ status: 'unavailable', canRequestAds: false });
    return;
  }
  try {
    const consent = await ads.AdsConsent.gatherConsent();
    const mobileAds = ads.default;
    await mobileAds().setRequestConfiguration({
      maxAdContentRating: ads.MaxAdContentRating.PG,
      tagForChildDirectedTreatment: false,
    });
    await mobileAds().initialize();
    store.set({ status: 'ready', canRequestAds: !!consent?.canRequestAds });
  } catch {
    store.set({ status: 'unavailable', canRequestAds: false });
  }
}

/** Rouvre le formulaire de confidentialité (lien « Gérer mes choix publicitaires »). */
export async function showPrivacyOptions(): Promise<boolean> {
  const ads = loadAdsModule();
  if (!ads) return false;
  try {
    await ads.AdsConsent.showPrivacyOptionsForm();
    return true;
  } catch {
    return false;
  }
}

/** Identifiants d'emplacements : variables publiques, sinon identifiants de TEST de Google. */
export function bannerUnitId(): string | null {
  const ads = loadAdsModule();
  if (!ads) return null;
  const fromEnv = process.env.EXPO_PUBLIC_ADMOB_BANNER_ID;
  return fromEnv && fromEnv.length > 0 ? fromEnv : ads.TestIds.ADAPTIVE_BANNER;
}
