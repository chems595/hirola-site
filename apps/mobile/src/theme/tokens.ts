/**
 * Design tokens — identité visuelle originale « nuit de stade » :
 * fonds encre bleutés, accent « Volt » citron, typographie condensée pour les scores.
 * Les deux thèmes sont conçus séparément (pas une simple inversion) et vérifiés en contraste.
 */
export interface Palette {
  scheme: 'dark' | 'light';
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceHigh: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  textOnAccent: string;
  /** Accent pour textes et icônes (contraste ≥ 4,5:1 sur `surface`). */
  accent: string;
  /** Accent pour aplats (puces sélectionnées, boutons). */
  accentFill: string;
  accentSoft: string;
  live: string;
  liveSoft: string;
  yellowCard: string;
  redCard: string;
  win: string;
  draw: string;
  loss: string;
  info: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  pitch: string;
  pitchLine: string;
  skeleton: string;
  skeletonHighlight: string;
  overlay: string;
}

export const dark: Palette = {
  scheme: 'dark',
  bg: '#07090D',
  bgElevated: '#0B0E14',
  surface: '#11161F',
  surfaceHigh: '#18202C',
  surfacePressed: '#1E2736',
  border: '#1E2633',
  borderStrong: '#2C3647',
  text: '#F2F4F8',
  textSecondary: '#A1AABB',
  textTertiary: '#6E788B',
  textOnAccent: '#0A0D06',
  accent: '#C6FF3D',
  accentFill: '#C6FF3D',
  accentSoft: 'rgba(198,255,61,0.12)',
  live: '#C6FF3D',
  liveSoft: 'rgba(198,255,61,0.14)',
  yellowCard: '#FFD23F',
  redCard: '#FF4D5E',
  win: '#2FD27A',
  draw: '#8B95A8',
  loss: '#FF5C6C',
  info: '#64B0FF',
  warning: '#FFB547',
  warningSoft: 'rgba(255,181,71,0.12)',
  danger: '#FF5C6C',
  dangerSoft: 'rgba(255,92,108,0.12)',
  pitch: '#0F2A1C',
  pitchLine: 'rgba(255,255,255,0.18)',
  skeleton: '#151B25',
  skeletonHighlight: '#1F2834',
  overlay: 'rgba(3,5,8,0.72)',
};

export const light: Palette = {
  scheme: 'light',
  bg: '#F3F4EF',
  bgElevated: '#F8F9F5',
  surface: '#FFFFFF',
  surfaceHigh: '#EEF0E9',
  surfacePressed: '#E6E9E0',
  border: '#E2E5DC',
  borderStrong: '#CDD2C6',
  text: '#0B0F15',
  textSecondary: '#4C5563',
  textTertiary: '#788090',
  textOnAccent: '#0A0D06',
  accent: '#3F6B00',
  accentFill: '#C6FF3D',
  accentSoft: 'rgba(98,150,0,0.12)',
  live: '#3F6B00',
  liveSoft: 'rgba(98,150,0,0.12)',
  yellowCard: '#F2B705',
  redCard: '#E5283C',
  win: '#11924C',
  draw: '#6F7889',
  loss: '#D92C3F',
  info: '#1F6FD1',
  warning: '#B26A00',
  warningSoft: 'rgba(178,106,0,0.10)',
  danger: '#C8283A',
  dangerSoft: 'rgba(200,40,58,0.08)',
  pitch: '#1D5A36',
  pitchLine: 'rgba(255,255,255,0.35)',
  skeleton: '#E7EAE2',
  skeletonHighlight: '#F3F5EF',
  overlay: 'rgba(11,15,21,0.45)',
};

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  displaySemibold: 'BarlowCondensed_600SemiBold',
  displayBold: 'BarlowCondensed_700Bold',
} as const;

export const type = {
  display: { fontFamily: fonts.displayBold, fontSize: 34, lineHeight: 38, letterSpacing: 0.2 },
  score: { fontFamily: fonts.displayBold, fontSize: 44, lineHeight: 48, letterSpacing: 0.5 },
  scoreSmall: { fontFamily: fonts.displayBold, fontSize: 19, lineHeight: 22 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  micro: { fontFamily: fonts.semibold, fontSize: 10.5, lineHeight: 13, letterSpacing: 0.6 },
  minute: { fontFamily: fonts.displayBold, fontSize: 15, lineHeight: 18, letterSpacing: 0.3 },
} as const;

export type TypeVariant = keyof typeof type;

export const motion = {
  fast: 160,
  normal: 240,
  slow: 380,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
} as const;

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lum([r, g, b]: [number, number, number]): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function mix(c: [number, number, number], target: number, t: number): string {
  return `#${c
    .map((v) =>
      Math.round(v + (target - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/**
 * Thème « couleurs de mon club » (Premium) : remplace l'accent tout en garantissant un contraste
 * suffisant (≈ 4,5:1) pour les textes d'accent sur la surface du thème.
 */
export function withClubAccent(p: Palette, hex: string): Palette {
  const c = rgb(hex);
  if (!c) return p;
  const surface = rgb(p.surface) ?? [0, 0, 0];
  const contrast = (x: string) => {
    const a = lum(rgb(x) ?? c);
    const b = lum(surface);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  let accent = hex;
  for (let t = 0.1; contrast(accent) < 4.5 && t <= 1; t += 0.1)
    accent = mix(c, p.scheme === 'dark' ? 255 : 0, t);
  const onAccent = lum(c) > 0.35 ? '#0A0D06' : '#FFFFFF';
  return {
    ...p,
    accent,
    accentFill: hex,
    textOnAccent: onAccent,
    accentSoft: `rgba(${c[0]},${c[1]},${c[2]},0.14)`,
    live: accent,
    liveSoft: `rgba(${c[0]},${c[1]},${c[2]},0.14)`,
  };
}
