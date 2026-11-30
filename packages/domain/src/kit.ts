/**
 * Couleurs de maillot : détection des conflits entre les deux équipes d'un match.
 * Sur un vrai terrain, l'équipe visiteuse change de tenue quand les couleurs se confondent ;
 * on applique la même règle quand la source ne fournit pas la tenue réellement portée.
 */
import type { Kit } from './model';

function rgb(hex: string): [number, number, number] | null {
  const hexDigits = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!hexDigits) return null;
  const n = parseInt(hexDigits, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Distance perceptuelle approximative (« redmean »), de 0 à ~765. */
export function colorDistance(a: string, b: string): number {
  const x = rgb(a);
  const y = rgb(b);
  if (!x || !y) return Number.POSITIVE_INFINITY;
  const r = (x[0] + y[0]) / 2;
  const dr = x[0] - y[0];
  const dg = x[1] - y[1];
  const db = x[2] - y[2];
  return Math.sqrt((2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db);
}

/** Seuil en dessous duquel deux maillots se confondent à l'écran. */
export const KIT_CLASH_THRESHOLD = 150;

export function kitsClash(a: Pick<Kit, 'primary'>, b: Pick<Kit, 'primary'>): boolean {
  return colorDistance(a.primary, b.primary) < KIT_CLASH_THRESHOLD;
}

/** Tenue alternative : couleurs inversées (ou blanche à liseré si la couleur secondaire est proche). */
export function alternateKit(kit: Kit): Kit {
  if (colorDistance(kit.primary, kit.secondary) >= KIT_CLASH_THRESHOLD)
    return {
      primary: kit.secondary,
      secondary: kit.primary,
      number: kit.primary,
      pattern: 'plain',
    };
  return { primary: '#F4F5F7', secondary: kit.primary, number: kit.primary, pattern: 'plain' };
}

/**
 * Tenue de l'équipe visiteuse : alternative si elle se confond avec celle des locaux.
 * Si l'alternative se confond encore, une tenue neutre sombre est utilisée.
 */
export function resolveAwayKit(home: Kit, away: Kit): Kit {
  if (!kitsClash(home, away)) return away;
  const alt = alternateKit(away);
  if (!kitsClash(home, alt)) return alt;
  return { primary: '#1F2430', secondary: away.primary, number: '#FFFFFF', pattern: 'plain' };
}
