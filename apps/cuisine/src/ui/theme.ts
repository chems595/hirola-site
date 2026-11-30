import { useColorScheme } from 'react-native';

const light = {
  scheme: 'light' as 'light' | 'dark',
  bg: '#FFF8F1',
  surface: '#FFFFFF',
  surfaceAlt: '#F6EDE4',
  text: '#211A16',
  textSecondary: '#6B5D54',
  textTertiary: '#9A8B80',
  border: '#EADFD4',
  accent: '#D9472B',
  accentSoft: '#FCE3DC',
  onAccent: '#FFFFFF',
  green: '#2F8F5B',
  greenSoft: '#DDF1E5',
  warn: '#B45309',
  warnSoft: '#FDEBD3',
};
const dark: typeof light = {
  scheme: 'dark',
  bg: '#14110F',
  surface: '#1F1A17',
  surfaceAlt: '#2A2420',
  text: '#F7EFE8',
  textSecondary: '#C2B4A9',
  textTertiary: '#8E8077',
  border: '#352D28',
  accent: '#F0674A',
  accentSoft: '#3B2019',
  onAccent: '#FFFFFF',
  green: '#5CC48A',
  greenSoft: '#173326',
  warn: '#F4A340',
  warnSoft: '#33240F',
};
export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };
