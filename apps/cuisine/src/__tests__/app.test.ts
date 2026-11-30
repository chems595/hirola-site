import { INGREDIENT_BY_ID, INGREDIENTS } from '@/data/ingredients';
import { RECIPES } from '@/data/recipes';
import { LANGS } from '@/data/types';
import { STRINGS } from '@/i18n/strings';
import { formatQty, matchRecipes, scaleQty } from '@/logic/recipes';
import { cookedStats } from '@/state/store';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('contenu', () => {
  it('chaque recette est complète dans les 5 langues et n’utilise que des ingrédients connus', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    for (const r of RECIPES) {
      expect(r.title.every((s) => s.trim().length > 0)).toBe(true);
      expect(r.steps.length).toBeGreaterThanOrEqual(3);
      for (const s of r.steps) expect(s.text.every((x) => x.trim().length > 5)).toBe(true);
      for (const i of r.ingredients) expect(INGREDIENT_BY_ID.has(i.id)).toBe(true);
      // Porc signalé dès qu'un ingrédient en contient.
      const pork = r.ingredients.some((i) => ['guanciale', 'lardons', 'ham'].includes(i.id));
      expect(r.tags.includes('pork')).toBe(pork);
      // Végétarien : aucune viande.
      if (r.tags.includes('vegetarian'))
        expect(
          r.ingredients.some(
            (i) => INGREDIENT_BY_ID.get(i.id)?.cat === 'protein' && i.id !== 'egg',
          ),
        ).toBe(false);
    }
  });

  it('ingrédients : identifiants uniques et noms dans les 5 langues', () => {
    expect(new Set(INGREDIENTS.map((i) => i.id)).size).toBe(INGREDIENTS.length);
    for (const i of INGREDIENTS) expect(i.name.every((n) => n.trim().length > 0)).toBe(true);
  });

  it('interface traduite à l’identique dans les 5 langues', () => {
    const keys = Object.keys(STRINGS.fr).sort();
    for (const l of LANGS) {
      expect(Object.keys(STRINGS[l]).sort()).toEqual(keys);
      for (const k of keys) {
        const vars = (STRINGS.fr[k as keyof typeof STRINGS.fr].match(/\{\{\w+\}\}/g) ?? []).sort();
        expect(
          (STRINGS[l][k as keyof typeof STRINGS.fr].match(/\{\{\w+\}\}/g) ?? []).sort(),
        ).toEqual(vars);
      }
    }
  });
});

describe('logique', () => {
  it('recettes réalisables en premier, les ingrédients facultatifs ne pénalisent pas', () => {
    const have = new Set(['avocado', 'lime', 'onion', 'tomato', 'coriander']);
    const [first] = matchRecipes(RECIPES, have);
    expect(first?.recipe.id).toBe('guacamole');
    expect(first?.missing).toEqual([]);
    expect(matchRecipes(RECIPES, new Set())).toEqual([]);
  });

  it('quantités recalculées et arrondies de façon réaliste', () => {
    expect(scaleQty(200, 2, 4, 'g')).toBe(400);
    expect(scaleQty(3, 2, 1, 'pc')).toBe(1.5);
    expect(scaleQty(1, 4, 1, 'tsp')).toBe(0.25);
    expect(scaleQty(null, 2, 4, 'bunch')).toBeNull();
    expect(formatQty(1.5, 'pc', 'fr').value).toBe('1½');
    expect(formatQty(1200, 'g', 'fr')).toEqual({ value: '1,2', unit: 'kg' });
  });

  it('repas cuisinés : semaine et total', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    const s = cookedStats([{ at: '2026-11-30T19:00:00Z' }, { at: '2026-11-01T19:00:00Z' }], now);
    expect(s).toEqual({ week: 1, total: 2 });
  });
});
