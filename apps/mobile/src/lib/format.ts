/** Formatage localisé (dates, heures, nombres, montants) — fuseau de l'utilisateur. */
import { addDays, localDateKey } from '@pf/domain';

const cache = new Map<string, Intl.DateTimeFormat>();
function dtf(locale: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(opts)}`;
  let f = cache.get(key);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(locale, opts);
    } catch {
      f = new Intl.DateTimeFormat('en', opts);
    }
    cache.set(key, f);
  }
  return f;
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function formatKickoff(iso: string, tz: string, locale: string): string {
  return dtf(locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: tz,
    hourCycle: locale.startsWith('en-US') ? 'h12' : 'h23',
  }).format(new Date(iso));
}

export function formatDate(
  iso: string,
  tz: string,
  locale: string,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  return dtf(locale, { ...opts, timeZone: tz }).format(new Date(iso));
}

/** Libellé court d'un jour : « Aujourd'hui », « Demain », « Hier » ou « sam. 29 ». */
export function dayParts(
  dateKey: string,
  locale: string,
): { weekday: string; day: string; month: string } {
  const d = new Date(`${dateKey}T12:00:00Z`);
  return {
    weekday: dtf(locale, { weekday: 'short', timeZone: 'UTC' }).format(d).replace('.', ''),
    day: dtf(locale, { day: 'numeric', timeZone: 'UTC' }).format(d),
    month: dtf(locale, { month: 'short', timeZone: 'UTC' }).format(d).replace('.', ''),
  };
}

export function relativeDay(
  dateKey: string,
  tz: string,
  now = new Date(),
): 'today' | 'tomorrow' | 'yesterday' | null {
  const today = localDateKey(now, tz);
  if (dateKey === today) return 'today';
  if (dateKey === addDays(today, 1)) return 'tomorrow';
  if (dateKey === addDays(today, -1)) return 'yesterday';
  return null;
}

export function formatLongDay(dateKey: string, locale: string): string {
  return dtf(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${dateKey}T12:00:00Z`),
  );
}

export function formatMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function formatNumber(n: number, locale: string, digits = 0): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(n);
}

export function formatTimeAgo(iso: string, locale: string, now = new Date()): string {
  const s = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  if (Math.abs(s) < 60) return rtf.format(s, 'second');
  if (Math.abs(s) < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (Math.abs(s) < 86_400) return rtf.format(Math.round(s / 3600), 'hour');
  return rtf.format(Math.round(s / 86_400), 'day');
}
