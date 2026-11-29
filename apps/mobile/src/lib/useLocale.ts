import { useEffect, useMemo, useState } from 'react';
import { deviceLanguage, intlLocale, type Language } from '@/i18n';
import { useSettings } from '@/state/settings';
import { deviceTimeZone } from './format';

/** Langue, locale Intl et fuseau effectifs (préférences utilisateur > appareil). */
export function useLocale(): { lang: Language; locale: string; tz: string } {
  const pref = useSettings((s) => s.language);
  const tzPref = useSettings((s) => s.timeZone);
  return useMemo(() => {
    const lang = pref === 'system' ? deviceLanguage() : pref;
    return { lang, locale: intlLocale(lang), tz: tzPref ?? deviceTimeZone() };
  }, [pref, tzPref]);
}

/** Horloge partagée (rafraîchit les minutes extrapolées sans re-télécharger). */
export function useNow(intervalMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
