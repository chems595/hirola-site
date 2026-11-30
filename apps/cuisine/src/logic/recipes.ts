import type { Lang, Recipe, RecipeIngredient, T5, Unit } from '@/data/types';
import { LANGS } from '@/data/types';

export const tr = (t: T5, lang: Lang): string => t[LANGS.indexOf(lang)] ?? t[0];

export interface Match {
  recipe: Recipe;
  /** Ingrédients obligatoires manquants. */
  missing: RecipeIngredient[];
  /** Part des ingrédients obligatoires disponibles (0 à 1). */
  coverage: number;
}

/**
 * Classe les recettes selon ce que l'on a : d'abord celles où il ne manque rien, puis celles
 * où il manque le moins d'ingrédients ; à égalité, les plus rapides. Les ingrédients facultatifs
 * ne pénalisent jamais.
 */
export function matchRecipes(recipes: readonly Recipe[], have: ReadonlySet<string>): Match[] {
  return recipes
    .map((recipe) => {
      const required = recipe.ingredients.filter((i) => !i.optional);
      const missing = required.filter((i) => !have.has(i.id));
      return {
        recipe,
        missing,
        coverage: required.length ? (required.length - missing.length) / required.length : 1,
      };
    })
    .filter((m) => m.coverage > 0)
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        b.coverage - a.coverage ||
        a.recipe.minutes - b.recipe.minutes,
    );
}

/** Quantité pour `servings` personnes, arrondie à une valeur réaliste en cuisine. */
export function scaleQty(qty: number | null, from: number, to: number, unit: Unit): number | null {
  if (qty === null) return null;
  const v = (qty * to) / from;
  switch (unit) {
    case 'g':
    case 'ml':
      return v >= 100 ? Math.round(v / 10) * 10 : Math.max(5, Math.round(v / 5) * 5);
    default:
      // Pièces, cuillères, boîtes… : au quart près, jamais zéro.
      return Math.max(0.25, Math.round(v * 4) / 4);
  }
}

const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };

/** 1.5 → « 1½ », 0.25 → « ¼ », 1200 g → « 1,2 kg ». */
export function formatQty(
  v: number,
  unit: Unit,
  lang: Lang,
): { value: string; unit: Unit | 'kg' | 'l' } {
  if ((unit === 'g' || unit === 'ml') && v >= 1000) {
    const n = (v / 1000).toLocaleString(lang, { maximumFractionDigits: 2 });
    return { value: n, unit: unit === 'g' ? 'kg' : 'l' };
  }
  const whole = Math.floor(v);
  const frac = FRACTIONS[String(Math.round((v - whole) * 100) / 100)];
  if (frac) return { value: whole ? `${whole}${frac}` : frac, unit };
  return { value: v.toLocaleString(lang, { maximumFractionDigits: 2 }), unit };
}

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
