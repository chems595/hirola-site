/** Pictogrammes sportifs originaux (SVG vectoriels, nets à toutes les densités d'écran). */
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

interface P {
  size?: number;
  color: string;
  secondary?: string;
}

export function BallIcon({ size = 16, color, secondary = 'transparent' }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="9.5" fill={secondary} stroke={color} strokeWidth={1.8} />
      <Path d="M12 7.2 l3.6 2.6 -1.4 4.2 h-4.4 l-1.4-4.2 z" fill={color} />
      <Path
        d="M12 7.2 V3.2 M15.6 9.8 l3.6-1.6 M14.2 14 l2.4 3.6 M9.8 14 l-2.4 3.6 M8.4 9.8 l-3.6-1.6"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CardIcon({ size = 16, color, second = false }: P & { second?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {second ? (
        <Rect
          x="5"
          y="3"
          width="10"
          height="14"
          rx="2"
          fill="#FFD23F"
          transform="rotate(-10 10 10)"
        />
      ) : null}
      <Rect
        x="8"
        y="6"
        width="10"
        height="14"
        rx="2"
        fill={color}
        transform={second ? 'rotate(8 13 13)' : undefined}
      />
    </Svg>
  );
}

export function SubIcon({ size = 16, color, secondary = '#FF5C6C' }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M7 19 V6 M3.5 9.5 L7 6 L10.5 9.5"
        stroke={color}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17 5 V18 M13.5 14.5 L17 18 L20.5 14.5"
        stroke={secondary}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function VarIcon({ size = 16, color }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect
        x="3"
        y="4.5"
        width="18"
        height="12.5"
        rx="2.5"
        stroke={color}
        strokeWidth={1.8}
        fill="none"
      />
      <Path d="M9 20.5 h6 M12 17 v3.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path
        d="M7.2 8.4 l1.7 4.8 1.7-4.8 M12.4 13.2 l1.6-4.8 1.6 4.8 M12.9 11.8 h2.2"
        stroke={color}
        strokeWidth={1.4}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function MissIcon({ size = 16, color }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth={1.8} fill="none" />
      <Path d="M8 8 L16 16 M16 8 L8 16" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function WhistleIcon({ size = 16, color }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx="9" cy="14" r="5" />
        <Path d="M12.5 10.5 L21 7 V11 L14 13" />
        <Path d="M6 5 L7.5 7 M10 3.5 V6" />
      </G>
    </Svg>
  );
}

export function StarIcon({ size = 20, color, filled }: P & { filled: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 3.2 l2.7 5.5 6 .9 -4.35 4.25 1.03 6 L12 17.05 6.62 19.85 l1.03-6 L3.3 9.6 l6-.9 z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Marque provisoire : rond central stylisé + impulsion (aucune ressemblance avec une marque tierce). */
export function BrandMark({ size = 28, color, accent }: P & { accent: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Rect x="1" y="1" width="30" height="30" rx="9" fill={color} />
      <Circle cx="16" cy="16" r="7.2" stroke={accent} strokeWidth={2.4} fill="none" />
      <Path d="M16 3.5 V28.5" stroke={accent} strokeWidth={2.4} strokeLinecap="round" />
      <Circle cx="16" cy="16" r="2.2" fill={accent} />
    </Svg>
  );
}
