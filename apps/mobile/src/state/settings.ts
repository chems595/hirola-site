import { useSyncExternalStore } from 'react';
import type { NotificationCategory } from '@pf/domain';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistStorage } from './storage';

export type ThemePref = 'system' | 'dark' | 'light';
export type LanguagePref = 'system' | 'fr' | 'en' | 'es' | 'de' | 'it' | 'pt' | 'ar';

export interface SettingsState {
  theme: ThemePref;
  language: LanguagePref;
  /** `null` = fuseau de l'appareil. */
  timeZone: string | null;
  /** Mode économie de données : pas de WebSocket permanent, rafraîchissements espacés. */
  dataSaver: boolean;
  /** Densité de la liste des matchs. */
  compact: boolean;
  notificationsEnabled: boolean;
  categories: NotificationCategory[];
  quietHours: { start: string; end: string } | null;
  /** Thème aux couleurs d'un club favori (Premium). */
  clubTheme: { teamId: string; color: string } | null;
  /** Accueil de premier lancement terminé (ou passé). */
  onboarded: boolean;
  setOnboarded: (v: boolean) => void;
  /** Dernière proposition Premium affichée (au plus une tous les 14 jours). */
  premiumNudgeAt: string | null;
  setPremiumNudgeAt: (v: string) => void;
  setClubTheme: (c: { teamId: string; color: string } | null) => void;
  setTheme: (t: ThemePref) => void;
  setLanguage: (l: LanguagePref) => void;
  setTimeZone: (tz: string | null) => void;
  setDataSaver: (v: boolean) => void;
  setCompact: (v: boolean) => void;
  setNotificationsEnabled: (v: boolean) => void;
  toggleCategory: (c: NotificationCategory) => void;
  setQuietHours: (q: { start: string; end: string } | null) => void;
}

export const DEFAULT_CATEGORIES: NotificationCategory[] = [
  'kickoff',
  'goal',
  'goal_cancelled',
  'red_card',
  'full_time',
  'lineups',
  'daily_digest',
];

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      language: 'system',
      timeZone: null,
      dataSaver: false,
      compact: false,
      notificationsEnabled: false,
      categories: DEFAULT_CATEGORIES,
      quietHours: null,
      clubTheme: null,
      onboarded: false,
      setOnboarded: (onboarded) => set({ onboarded }),
      premiumNudgeAt: null,
      setPremiumNudgeAt: (premiumNudgeAt) => set({ premiumNudgeAt }),
      setClubTheme: (clubTheme) => set({ clubTheme }),
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setTimeZone: (timeZone) => set({ timeZone }),
      setDataSaver: (dataSaver) => set({ dataSaver }),
      setCompact: (compact) => set({ compact }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      toggleCategory: (c) =>
        set((s) => ({
          categories: s.categories.includes(c)
            ? s.categories.filter((x) => x !== c)
            : [...s.categories, c],
        })),
      setQuietHours: (quietHours) => set({ quietHours }),
    }),
    { name: 'pf.settings.v1', storage: persistStorage, version: 1 },
  ),
);

/** `true` une fois les réglages relus depuis le stockage (évite une redirection prématurée). */
export function useSettingsHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useSettings.persist.onFinishHydration(() => onChange()),
    () => useSettings.persist.hasHydrated(),
    () => false,
  );
}
