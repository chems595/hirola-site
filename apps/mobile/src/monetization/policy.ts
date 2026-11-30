/**
 * Règles de placement publicitaire (fonctions pures, testées).
 * Principe : la publicité ne coupe JAMAIS l'information (voir MONETIZATION_STRATEGY.md §3.2).
 */
import type { AdPlacement, MonetizationConfig } from '@pf/domain';

export interface AdContext {
  config: MonetizationConfig | null;
  /** Premium ou retrait de pub à vie. */
  adFree: boolean;
  /** Consentement recueilli (ou non requis) : l'annonceur peut être appelé. */
  canRequestAds: boolean;
  /** Mode économie de données : pas de publicité (chargement réseau évité). */
  dataSaver: boolean;
  /** L'écran affiche un match en direct : aucune publicité. */
  liveMatchOnScreen?: boolean;
}

export function isPlacementAllowed(placement: AdPlacement, ctx: AdContext): boolean {
  const ads = ctx.config?.ads;
  if (!ads?.enabled || !ads.placements[placement]) return false;
  if (ctx.adFree || ctx.dataSaver) return false;
  if (placement === 'match_page' && ctx.liveMatchOnScreen) return false;
  return true;
}

/**
 * Positions des annonces natives dans la liste de l'accueil (index de groupe APRÈS lequel insérer).
 * Jamais avant le `firstAfterGroups`-ième groupe (les favoris et le direct sont en tête), puis tous
 * les `everyGroups` groupes, au plus `maxPerList`.
 */
export function homeFeedAdSlots(
  groupCount: number,
  cfg: MonetizationConfig['ads']['homeFeed'],
): number[] {
  const out: number[] = [];
  for (
    let i = cfg.firstAfterGroups;
    i < groupCount && out.length < cfg.maxPerList;
    i += Math.max(1, cfg.everyGroups)
  ) {
    out.push(i);
  }
  return out;
}

/** Interstitiel (désactivé au lancement) : seulement en sortie d'un match terminé, plafonné. */
export function canShowInterstitial(
  ctx: AdContext,
  state: {
    installedAt: string;
    lastShownAt: string | null;
    shownToday: number;
    leavingFinishedMatch: boolean;
  },
  now: Date,
): boolean {
  const ads = ctx.config?.ads;
  if (!isPlacementAllowed('interstitial_exit', ctx) || !ads || !state.leavingFinishedMatch)
    return false;
  const days = (now.getTime() - new Date(state.installedAt).getTime()) / 86_400_000;
  if (days < ads.interstitial.minDaysSinceInstall) return false;
  if (state.shownToday >= ads.interstitial.maxPerDay) return false;
  if (
    state.lastShownAt &&
    now.getTime() - new Date(state.lastShownAt).getTime() < ads.interstitial.minIntervalMs
  )
    return false;
  return true;
}

/**
 * Proposition Premium discrète : jamais avant 7 jours d’usage ni sans 3 favoris,
 * au plus une fois tous les 14 jours.
 */
const DAY = 86_400_000;

export function shouldNudge(p: {
  enabled: boolean;
  premium: boolean;
  favorites: number;
  installedAt: string;
  lastNudgeAt: string | null;
  now: Date;
}): boolean {
  if (!p.enabled || p.premium || p.favorites < 3) return false;
  if (p.now.getTime() - new Date(p.installedAt).getTime() < 7 * DAY) return false;
  return !p.lastNudgeAt || p.now.getTime() - new Date(p.lastNudgeAt).getTime() >= 14 * DAY;
}
