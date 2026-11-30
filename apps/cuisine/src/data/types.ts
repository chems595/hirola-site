/** Langues prises en charge, dans l'ordre des tableaux de traduction. */
export const LANGS = ['fr', 'en', 'es', 'it', 'ar'] as const;
export type Lang = (typeof LANGS)[number];
/** Texte traduit : [français, anglais, espagnol, italien, arabe]. */
export type T5 = readonly [string, string, string, string, string];

export type IngredientCategory = 'veg' | 'protein' | 'dairy' | 'pantry' | 'spice';

export interface Ingredient {
  id: string;
  cat: IngredientCategory;
  emoji: string;
  name: T5;
}

export type Unit = 'g' | 'ml' | 'pc' | 'tbsp' | 'tsp' | 'clove' | 'can' | 'slice' | 'bunch';

export interface RecipeIngredient {
  id: string;
  /** Quantité pour `servings` personnes ; `null` = « selon le goût ». */
  qty: number | null;
  unit: Unit;
  optional?: boolean;
}

export interface Step {
  text: T5;
  /** Minuteur proposé pour l'étape, en minutes. */
  min?: number;
}

export type Cuisine =
  | 'french'
  | 'italian'
  | 'indian'
  | 'moroccan'
  | 'tunisian'
  | 'mexican'
  | 'texmex'
  | 'chinese'
  | 'japanese'
  | 'spanish'
  | 'lebanese'
  | 'greek';

export type Allergen = 'gluten' | 'eggs' | 'milk' | 'soy' | 'sesame' | 'nuts' | 'fish';
export type Tag = 'vegetarian' | 'vegan' | 'pork' | 'spicy' | 'dessert';

export interface Recipe {
  id: string;
  cuisine: Cuisine;
  emoji: string;
  /** Couleur de la vignette. */
  color: string;
  title: T5;
  /** Temps total, en minutes. */
  minutes: number;
  difficulty: 1 | 2 | 3;
  servings: number;
  tags: Tag[];
  allergens: Allergen[];
  ingredients: RecipeIngredient[];
  steps: Step[];
}
