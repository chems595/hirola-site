/**
 * Achats intégrés (abonnement Premium, retrait de pub à vie) via RevenueCat, qui vérifie les reçus
 * Apple/Google côté serveur, gère renouvellement, expiration et restauration.
 * Clés PUBLIQUES du SDK (EXPO_PUBLIC_REVENUECAT_*). Aucun abonnement n'est jamais activé sans achat.
 */
import { Platform } from 'react-native';
import { useEntitlements } from './entitlements';
import { loadPurchasesModule } from './native';

export type PlanId = 'monthly' | 'yearly' | 'lifetimeAdFree';

export interface PlanOffer {
  id: PlanId;
  priceString: string;

  pkg: any;
}

let configured: boolean | null = null;

function apiKey(): string | null {
  const k =
    Platform.OS === 'ios'
      ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
      : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
  return k && k.length > 0 ? k : null;
}

/** `false` : achats indisponibles ici (Web, Expo Go, clés non configurées). */
export async function initPurchases(): Promise<boolean> {
  if (configured !== null) return configured;
  const P = loadPurchasesModule();
  const key = apiKey();
  if (!P || !key) return (configured = false);
  try {
    P.configure({ apiKey: key });
    configured = true;
    await refreshEntitlements();
  } catch {
    configured = false;
  }
  return configured;
}

function applyCustomerInfo(info: any): void {
  const active = info?.entitlements?.active ?? {};
  const premium = active.premium;
  useEntitlements.getState().setFromStore({
    premium: !!premium,
    lifetimeAdFree: !!active.no_ads,
    expiresAt: premium?.expirationDate ?? null,
  });
}

export async function refreshEntitlements(): Promise<void> {
  const P = loadPurchasesModule();
  if (!P || !configured) return;
  applyCustomerInfo(await P.getCustomerInfo());
}

export async function getOffers(): Promise<PlanOffer[] | null> {
  if (!(await initPurchases())) return null;
  const P = loadPurchasesModule();
  const offerings = await P.getOfferings();

  const pkgs: any[] = offerings?.current?.availablePackages ?? [];
  const map: Record<string, PlanId> = {
    $rc_monthly: 'monthly',
    $rc_annual: 'yearly',
    $rc_lifetime: 'lifetimeAdFree',
  };
  return pkgs
    .filter((p) => map[p.identifier])
    .map((p) => ({ id: map[p.identifier]!, priceString: p.product.priceString, pkg: p }));
}

export async function purchase(offer: PlanOffer): Promise<'purchased' | 'cancelled'> {
  const P = loadPurchasesModule();
  try {
    const { customerInfo } = await P.purchasePackage(offer.pkg);
    applyCustomerInfo(customerInfo);
    return 'purchased';
  } catch (e) {
    if ((e as { userCancelled?: boolean }).userCancelled) return 'cancelled';
    throw e;
  }
}

export async function restore(): Promise<void> {
  if (!(await initPurchases())) return;
  const P = loadPurchasesModule();
  applyCustomerInfo(await P.restorePurchases());
}

export const MANAGE_SUBSCRIPTIONS_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/account/subscriptions'
    : 'https://play.google.com/store/account/subscriptions';
