/**
 * Internationalisation centralisée (i18next). Ajouter une langue = ajouter un fichier dans
 * `locales/` typé `Messages` (le compilateur refuse toute clé manquante) et l'enregistrer ici.
 */
import * as Localization from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager, Platform } from 'react-native';
import ar from './locales/ar';
import de from './locales/de';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import it from './locales/it';
import pt from './locales/pt';

export const LANGUAGES = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];
export const RTL_LANGUAGES: readonly Language[] = ['ar'];

export const LANGUAGE_NAMES: Record<Language, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  de: 'Deutsch',
  it: 'Italiano',
  pt: 'Português',
  ar: 'العربية',
};

export function deviceLanguage(): Language {
  const tag = Localization.getLocales()[0]?.languageCode ?? 'en';
  return (LANGUAGES as readonly string[]).includes(tag) ? (tag as Language) : 'en';
}

/** Locale complète pour Intl (ex. « fr-FR »), dérivée de l'appareil quand c'est cohérent. */
export function intlLocale(lang: Language): string {
  const device = Localization.getLocales()[0];
  return device?.languageCode === lang && device.languageTag ? device.languageTag : lang;
}

const i18n = createInstance();
void i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: fr },
    en: { translation: en },
    es: { translation: es },
    de: { translation: de },
    it: { translation: it },
    pt: { translation: pt },
    ar: { translation: ar },
  },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export function applyLanguage(lang: Language): void {
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
  const rtl = RTL_LANGUAGES.includes(lang);
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
    }
  } else if (I18nManager.isRTL !== rtl) {
    // Prend effet au prochain démarrage (contrainte de React Native).
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
  }
}

export default i18n;
