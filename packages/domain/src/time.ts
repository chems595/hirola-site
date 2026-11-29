/**
 * Gestion des dates et fuseaux horaires sans dépendance externe (API Intl standard,
 * disponible sur Node, navigateurs et Hermes).
 *
 * Une « journée » est TOUJOURS celle du fuseau de l'utilisateur : un match à 02:00 UTC
 * apparaît « hier » à New York et « aujourd'hui » à Paris.
 */

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = dtfCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    dtfCache.set(timeZone, f);
  }
  return f;
}

/** Vérifie qu'un identifiant IANA est reconnu par le moteur. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    partsFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(date: Date, timeZone: string): WallClock {
  const parts = partsFormatter(timeZone).formatToParts(date);
  const get = (t: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === t)?.value ?? '0');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

/** Décalage (ms) du fuseau par rapport à UTC à l'instant donné. */
export function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const w = wallClock(date, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Date locale `YYYY-MM-DD` d'un instant dans un fuseau. */
export function localDateKey(date: Date | string, timeZone: string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const w = wallClock(d, timeZone);
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

/** Heure locale `HH:mm` d'un instant dans un fuseau. */
export function localTime(date: Date | string, timeZone: string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const w = wallClock(d, timeZone);
  return `${pad(w.hour)}:${pad(w.minute)}`;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateKey(value: string): boolean {
  const m = DATE_KEY_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/**
 * Convertit une heure murale locale en instant UTC. Gère les changements d'heure :
 * pour une heure inexistante (saut de printemps) on retient l'instant juste après le saut ;
 * pour une heure ambiguë (automne) la première occurrence.
 */
export function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  // Deux itérations suffisent pour converger sur les fuseaux réels.
  let ts = guess - timeZoneOffsetMs(new Date(guess), timeZone);
  const off2 = timeZoneOffsetMs(new Date(ts), timeZone);
  ts = guess - off2;
  return new Date(ts);
}

/** Intervalle UTC [start, end) couvrant la journée locale `dateKey` dans `timeZone`. */
export function dayRangeUtc(dateKey: string, timeZone: string): { start: Date; end: Date } {
  const m = DATE_KEY_RE.exec(dateKey);
  if (!m || !isDateKey(dateKey)) throw new RangeError(`Date invalide : ${dateKey}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const start = zonedWallTimeToUtc(y, mo, d, 0, 0, timeZone);
  const next = new Date(Date.UTC(y, mo - 1, d + 1));
  const end = zonedWallTimeToUtc(
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
    0,
    0,
    timeZone,
  );
  return { start, end };
}

/** Ajoute `n` jours à une clé de date (calendrier grégorien, indépendant du fuseau). */
export function addDays(dateKey: string, n: number): string {
  const m = DATE_KEY_RE.exec(dateKey);
  if (!m) throw new RangeError(`Date invalide : ${dateKey}`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Âge révolu à une date donnée (calcul dérivé à partir de la date de naissance sourcée). */
export function ageAt(birthDate: string, at: Date = new Date()): number | null {
  const m = DATE_KEY_RE.exec(birthDate.slice(0, 10));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = at.getUTCFullYear() - y;
  const beforeBirthday =
    at.getUTCMonth() + 1 < mo || (at.getUTCMonth() + 1 === mo && at.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}
