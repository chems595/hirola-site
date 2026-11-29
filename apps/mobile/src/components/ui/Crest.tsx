/**
 * Écusson généré : monogramme sur forme de blason, couleur stable dérivée de l'équipe.
 * Aucun logo tiers n'est affiché tant que les droits ne sont pas acquis (LEGAL_COMPLIANCE_REGISTER).
 */
import { memo, useId, useState } from 'react';
import { Image } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

function hashColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return `hsl(${h % 360}, 55%, 46%)`;
}

export function initials(name: string, code?: string | null): string {
  if (code && code.length >= 2) return code.slice(0, 3).toUpperCase();
  const words = name
    .replace(/[()]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !/^(fc|sc|as|us|ac|club|de|del|the)$/i.test(w));
  const base = words[0] ?? name;
  return base.slice(0, 3).toUpperCase();
}

interface CrestProps {
  name: string;
  code?: string | null;
  color?: string | null;
  size?: number;
  shape?: 'shield' | 'round';
  /** Logo fourni par la source (option privée / licence) ; repli sur le monogramme. */
  logoUrl?: string | null;
}

export const Crest = memo(function Crest({
  name,
  code,
  color,
  size = 28,
  shape = 'shield',
  logoUrl,
}: CrestProps) {
  const c = useTheme();
  const [logoFailed, setLogoFailed] = useState(false);
  const gradientId = useId();
  const fill = color ?? hashColor(name);
  const label = initials(name, code);
  // Identifiant de dégradé unique par instance (évite les collisions entre écussons sur le Web).
  const id = `crest${gradientId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const path =
    shape === 'shield'
      ? 'M16 1.5 L29 6 V15.5 C29 23.5 23.2 28.8 16 30.5 C8.8 28.8 3 23.5 3 15.5 V6 Z'
      : 'M16 2 A14 14 0 1 1 15.99 2 Z';
  if (logoUrl && !logoFailed) {
    return (
      <Image
        source={{ uri: logoUrl }}
        onError={() => setLogoFailed(true)}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={fill} stopOpacity={1} />
          <Stop offset="1" stopColor={fill} stopOpacity={0.78} />
        </LinearGradient>
      </Defs>
      <Path
        d={path}
        fill={`url(#${id})`}
        stroke={c.scheme === 'dark' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)'}
        strokeWidth={1}
      />
      <SvgText
        x="16"
        y={label.length > 2 ? 19.5 : 20.5}
        fontSize={label.length > 2 ? 9.5 : 11.5}
        fontFamily={fonts.displayBold}
        fontWeight="700"
        fill="#FFFFFF"
        textAnchor="middle"
      >
        {label}
      </SvgText>
    </Svg>
  );
});
