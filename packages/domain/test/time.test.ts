import { describe, expect, it } from 'vitest';
import {
  addDays,
  ageAt,
  dayRangeUtc,
  isDateKey,
  isValidTimeZone,
  localDateKey,
  localTime,
} from '../src';

describe('time', () => {
  it('journée locale Paris (hiver, UTC+1)', () => {
    const r = dayRangeUtc('2026-11-29', 'Europe/Paris');
    expect(r.start.toISOString()).toBe('2026-11-28T23:00:00.000Z');
    expect(r.end.toISOString()).toBe('2026-11-29T23:00:00.000Z');
  });

  it('journée de changement d’heure (Paris, 29 mars 2026 : 23 h)', () => {
    const r = dayRangeUtc('2026-03-29', 'Europe/Paris');
    expect((r.end.getTime() - r.start.getTime()) / 3_600_000).toBe(23);
  });

  it('journée de passage à l’heure d’hiver (25 octobre 2026 : 25 h)', () => {
    const r = dayRangeUtc('2026-10-25', 'Europe/Paris');
    expect((r.end.getTime() - r.start.getTime()) / 3_600_000).toBe(25);
  });

  it('un match à 02:00 UTC est la veille à New York', () => {
    expect(localDateKey('2026-11-29T02:00:00Z', 'America/New_York')).toBe('2026-11-28');
    expect(localDateKey('2026-11-29T02:00:00Z', 'Europe/Paris')).toBe('2026-11-29');
    expect(localTime('2026-11-29T02:00:00Z', 'Asia/Kolkata')).toBe('07:30');
  });

  it('fuseaux avec demi-heures et au-delà de UTC+12', () => {
    const r = dayRangeUtc('2026-11-29', 'Pacific/Kiritimati');
    expect(r.start.toISOString()).toBe('2026-11-28T10:00:00.000Z');
  });

  it('valide les dates et les fuseaux', () => {
    expect(isDateKey('2026-02-29')).toBe(false);
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isDateKey('2026-1-1')).toBe(false);
    expect(isValidTimeZone('Europe/Paris')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(() => dayRangeUtc('2026-13-01', 'UTC')).toThrow(RangeError);
  });

  it('addDays traverse mois et années', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('âge calculé', () => {
    expect(ageAt('2000-11-30', new Date('2026-11-29T12:00:00Z'))).toBe(25);
    expect(ageAt('2000-11-29', new Date('2026-11-29T12:00:00Z'))).toBe(26);
    expect(ageAt('pas une date')).toBeNull();
  });
});
