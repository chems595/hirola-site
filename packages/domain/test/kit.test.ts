import { describe, expect, it } from 'vitest';
import type { Kit } from '../src';
import { alternateKit, colorDistance, kitsClash, resolveAwayKit } from '../src';

const kit = (primary: string, secondary = '#FFFFFF'): Kit => ({
  primary,
  secondary,
  number: '#FFFFFF',
  pattern: 'plain',
});

describe('maillots', () => {
  it('distance nulle pour une même couleur, grande pour des couleurs opposées', () => {
    expect(colorDistance('#2ECC40', '#2ecc40')).toBe(0);
    expect(colorDistance('#000000', '#FFFFFF')).toBeGreaterThan(700);
  });

  it('deux verts proches se confondent, rouge et bleu non', () => {
    expect(kitsClash(kit('#2ECC40'), kit('#3DBF4A'))).toBe(true);
    expect(kitsClash(kit('#C8102E'), kit('#1D428A'))).toBe(false);
  });

  it('visiteurs : tenue inchangée sans conflit, alternative sinon', () => {
    const home = kit('#2ECC40', '#FFFFFF');
    const away = kit('#3DBF4A', '#111111');
    expect(resolveAwayKit(home, kit('#1D428A'))).toEqual(kit('#1D428A'));
    const resolved = resolveAwayKit(home, away);
    expect(resolved.primary).toBe('#111111');
    expect(kitsClash(home, resolved)).toBe(false);
  });

  it('alternative blanche quand les deux couleurs du club sont proches', () => {
    expect(alternateKit(kit('#2ECC40', '#33D145')).primary).toBe('#F4F5F7');
  });

  it('jamais de conflit après résolution, même dans le pire cas', () => {
    const home = kit('#F4F5F7', '#2ECC40');
    const away = kit('#FFFFFF', '#F0F0F0');
    expect(kitsClash(home, resolveAwayKit(home, away))).toBe(false);
  });

  it('couleur illisible : aucun conflit supposé', () => {
    expect(kitsClash(kit('n/a'), kit('#000000'))).toBe(false);
  });
});
