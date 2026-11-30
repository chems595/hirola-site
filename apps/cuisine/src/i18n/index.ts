import { getLocales } from 'expo-localization';
import { useMemo } from 'react';
import { I18nManager, Platform } from 'react-native';
import { LANGS, type Lang } from '@/data/types';
import { useApp } from '@/state/store';
import { STRINGS, type Key } from './strings';

export function deviceLang(): Lang {
  try {
    const code = getLocales()[0]?.languageCode ?? 'fr';
    return (LANGS as readonly string[]).includes(code) ? (code as Lang) : 'en';
  } catch {
    return 'fr';
  }
}

export function translate(
  lang: Lang,
  key: Key,
  vars: Record<string, string | number> = {},
): string {
  const raw = STRINGS[lang][key] ?? STRINGS.fr[key];
  return raw.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ''));
}

export function useLang(): Lang {
  const pref = useApp((s) => s.lang);
  return pref === 'system' ? deviceLang() : pref;
}

export function useT() {
  const lang = useLang();
  return useMemo(
    () => ({
      lang,
      t: (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars),
    }),
    [lang],
  );
}

/** Sens d'écriture : l'arabe s'affiche de droite à gauche. */
export function applyDirection(lang: Lang): void {
  const rtl = lang === 'ar';
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
    }
    return;
  }
  // Sur iOS/Android, le changement de sens prend effet au prochain lancement de l'app.
  if (I18nManager.isRTL !== rtl) {
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
  }
}
