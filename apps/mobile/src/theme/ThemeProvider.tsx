import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useSettings } from '@/state/settings';
import { useIsPremium } from '@/monetization/config';
import { dark, light, withClubAccent, type Palette } from './tokens';

const ThemeContext = createContext<Palette>(dark);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const pref = useSettings((s) => s.theme);
  const club = useSettings((s) => s.clubTheme);
  const premium = useIsPremium();
  const palette = useMemo(() => {
    const scheme = pref === 'system' ? (system ?? 'dark') : pref;
    const base = scheme === 'light' ? light : dark;
    return premium && club ? withClubAccent(base, club.color) : base;
  }, [pref, system, premium, club]);
  return <ThemeContext.Provider value={palette}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Palette {
  return useContext(ThemeContext);
}
