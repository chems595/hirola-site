/**
 * Figure de joueur illustrée (buste en maillot du club + tête).
 *
 * Règles (voir docs/MONETIZATION_STRATEGY.md §14) :
 * - joueur réel sans photo licenciée ⇒ tête neutre SANS traits du visage (aucune ressemblance
 *   inventée, droit à l'image) ;
 * - joueur réel avec photo fournie (option privée / licence) ⇒ la photo remplace la tête ;
 * - joueur fictif (démo) ⇒ personnage illustré (`illustration`).
 */
import type { Kit, PlayerIllustration, TeamRef } from '@pf/domain';
import { memo, useId, useState } from 'react';
import { Image, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { fonts } from '@/theme/tokens';

const JERSEY =
  'M22 66 Q30 56 46 54 L74 54 Q90 56 98 66 L116 104 L98 112 L92 98 L92 160 L28 160 L28 98 L22 112 L4 104Z';

function hashColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  // Conversion HSL → hex (s = 55 %, l = 42 %)
  const s = 0.55;
  const l = 0.42;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    const c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Maillot effectif : fourni par la source, sinon dérivé de la couleur de l'équipe. */
export function kitFor(
  team: Pick<TeamRef, 'name' | 'color' | 'kit'> | null | undefined,
  override?: Kit | null,
): Kit {
  if (override) return override;
  if (team?.kit) return team.kit;
  const primary = team?.color ?? hashColor(team?.name ?? 'team');
  return { primary, secondary: '#FFFFFF', number: '#FFFFFF', pattern: 'plain' };
}

/** Maillot de gardien générique (inversé) quand la source n'en fournit pas. */
export function goalkeeperKit(
  team: Pick<TeamRef, 'name' | 'color' | 'kit'> | null | undefined,
): Kit {
  const k = kitFor(team);
  return {
    primary: k.secondary === '#FFFFFF' ? '#2B2F36' : k.secondary,
    secondary: k.primary,
    number: '#FFFFFF',
    pattern: 'plain',
  };
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0.5;
  const n = parseInt(m[1]!, 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const HAIR: ((c: string) => React.ReactNode)[] = [
  (c) => <Path d="M38 30 Q60 4 82 30 Q80 16 60 13 Q40 16 38 30Z" fill={c} />,
  (c) => <Path d="M37 34 Q36 10 60 9 Q86 10 83 34 Q78 20 60 19 Q42 20 37 34Z" fill={c} />,
  (c) => <Circle cx="60" cy="20" r="21" fill={c} />,
  (c) => <Path d="M38 28 Q60 12 82 28 L82 22 Q60 6 38 22Z" fill={c} />,
  (c) => <Path d="M36 38 Q34 8 60 8 Q86 8 84 38 L80 30 Q78 16 60 15 Q42 16 40 30Z" fill={c} />,
  () => null, // crâne rasé
];

interface Props {
  kit: Kit;
  number?: number | null;
  size?: number;
  illustration?: PlayerIllustration | null;
  photoUrl?: string | null;
  /** Masque le numéro (très petites tailles). */
  hideNumber?: boolean;
  accessibilityLabel?: string;
}

export const PlayerFigure = memo(function PlayerFigure({
  kit,
  number,
  size = 64,
  illustration,
  photoUrl,
  hideNumber,
  accessibilityLabel,
}: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = !!photoUrl && !photoFailed;
  const height = size * 1.45;
  const darkKit = luminance(kit.primary) < 0.5;
  const neutralHead = darkKit ? ['#5B6577', '#3A4354'] : ['#3A4558', '#232B39'];
  const numText = number !== null && number !== undefined && !hideNumber ? String(number) : '';
  const needsPlate = kit.pattern !== 'plain';

  let pattern: React.ReactNode = null;
  if (kit.pattern === 'stripes')
    pattern = [30, 46, 62, 78].map((x) => (
      <Rect key={x} x={x} y={54} width={8} height={106} fill={kit.secondary} />
    ));
  else if (kit.pattern === 'hoops')
    pattern = [72, 96, 120, 144].map((y) => (
      <Rect key={y} x={0} y={y} width={120} height={11} fill={kit.secondary} />
    ));
  else if (kit.pattern === 'sash')
    pattern = <Path d="M10 60 L40 60 L110 160 L80 160Z" fill={kit.secondary} />;
  else if (kit.pattern === 'halves')
    pattern = <Rect x={60} y={54} width={60} height={106} fill={kit.secondary} />;

  return (
    <View
      style={{ width: size, height }}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
    >
      <Svg width={size} height={height} viewBox="0 0 120 174">
        <Defs>
          <ClipPath id={`j${id}`}>
            <Path d={JERSEY} />
          </ClipPath>
          <LinearGradient id={`h${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={neutralHead[0]} />
            <Stop offset="1" stopColor={neutralHead[1]} />
          </LinearGradient>
          <LinearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.14} />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.18} />
          </LinearGradient>
        </Defs>
        {/* Cou */}
        <Rect
          x={52}
          y={50}
          width={16}
          height={14}
          fill={illustration ? illustration.skinTone : neutralHead[1]}
        />
        {/* Tête */}
        {showPhoto ? null : illustration ? (
          <G>
            <Ellipse cx="60" cy="36" rx="20" ry="23" fill={illustration.skinTone} />
            {HAIR[illustration.hairStyle % HAIR.length]!(illustration.hairColor)}
            <Circle cx="53" cy="38" r="2" fill="#1A1A1A" />
            <Circle cx="67" cy="38" r="2" fill="#1A1A1A" />
            <Path
              d="M54 48 Q60 52 66 48"
              stroke="#5A3322"
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
            />
          </G>
        ) : (
          <Ellipse cx="60" cy="36" rx="20" ry="23" fill={`url(#h${id})`} />
        )}
        {/* Maillot */}
        <Path d={JERSEY} fill={kit.primary} />
        <G clipPath={`url(#j${id})`}>
          {pattern}
          <Rect x={0} y={54} width={120} height={106} fill={`url(#s${id})`} />
        </G>
        <Path d="M46 54 Q60 70 74 54" fill="none" stroke={kit.secondary} strokeWidth={4} />
        {numText ? (
          <G>
            {needsPlate ? (
              <Rect x={38} y={88} width={44} height={42} rx={8} fill={kit.primary} opacity={0.92} />
            ) : null}
            <SvgText
              x="60"
              y="122"
              textAnchor="middle"
              fontFamily={fonts.displayBold}
              fontWeight="700"
              fontSize={numText.length > 2 ? 30 : 40}
              fill={kit.number}
            >
              {numText}
            </SvgText>
          </G>
        ) : null}
        {/* Short */}
        <Path d="M28 160 L92 160 L94 174 L26 174Z" fill={kit.secondary} opacity={0.92} />
      </Svg>
      {showPhoto ? (
        <Image
          source={{ uri: photoUrl! }}
          onError={() => setPhotoFailed(true)}
          style={{
            position: 'absolute',
            left: (size * 38) / 120,
            top: (size * 12) / 120,
            width: (size * 44) / 120,
            height: (size * 48) / 120,
            borderRadius: (size * 22) / 120,
            backgroundColor: neutralHead[1],
          }}
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </View>
  );
});
