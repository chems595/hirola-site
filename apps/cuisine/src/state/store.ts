/**
 * État de l'application, entièrement local (aucun compte, aucun serveur).
 * Persistance via AsyncStorage ; si le stockage est indisponible (navigation privée…),
 * l'application fonctionne quand même, sans mémorisation.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { Lang } from '@/data/types';

const safeStorage: StateStorage = {
  getItem: async (k) => {
    try {
      return await AsyncStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: async (k, v) => {
    try {
      await AsyncStorage.setItem(k, v);
    } catch {
      /* stockage indisponible : on continue sans mémoriser */
    }
  },
  removeItem: async (k) => {
    try {
      await AsyncStorage.removeItem(k);
    } catch {
      /* idem */
    }
  },
};

export interface ShoppingItem {
  ingredientId: string;
  recipeIds: string[];
  checked: boolean;
}

interface AppState {
  lang: Lang | 'system';
  pantry: string[];
  favorites: string[];
  shopping: ShoppingItem[];
  cooked: { recipeId: string; at: string }[];
  setLang: (l: Lang | 'system') => void;
  togglePantry: (id: string) => void;
  clearPantry: () => void;
  toggleFavorite: (recipeId: string) => void;
  addToShopping: (ingredientIds: string[], recipeId: string) => void;
  toggleShopping: (ingredientId: string) => void;
  removeChecked: () => void;
  clearShopping: () => void;
  markCooked: (recipeId: string) => void;
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      lang: 'system',
      pantry: [],
      favorites: [],
      shopping: [],
      cooked: [],
      setLang: (lang) => set({ lang }),
      togglePantry: (id) =>
        set((s) => ({
          pantry: s.pantry.includes(id) ? s.pantry.filter((x) => x !== id) : [...s.pantry, id],
        })),
      clearPantry: () => set({ pantry: [] }),
      toggleFavorite: (id) =>
        set((s) => ({
          favorites: s.favorites.includes(id)
            ? s.favorites.filter((x) => x !== id)
            : [id, ...s.favorites],
        })),
      addToShopping: (ingredientIds, recipeId) =>
        set((s) => {
          const list = s.shopping.map((i) => ({ ...i }));
          for (const id of ingredientIds) {
            const found = list.find((i) => i.ingredientId === id);
            if (found) {
              if (!found.recipeIds.includes(recipeId)) found.recipeIds.push(recipeId);
              found.checked = false;
            } else list.push({ ingredientId: id, recipeIds: [recipeId], checked: false });
          }
          return { shopping: list };
        }),
      toggleShopping: (id) =>
        set((s) => ({
          shopping: s.shopping.map((i) =>
            i.ingredientId === id ? { ...i, checked: !i.checked } : i,
          ),
        })),
      removeChecked: () => set((s) => ({ shopping: s.shopping.filter((i) => !i.checked) })),
      clearShopping: () => set({ shopping: [] }),
      markCooked: (recipeId) =>
        set((s) => ({
          cooked: [{ recipeId, at: new Date().toISOString() }, ...s.cooked].slice(0, 500),
        })),
    }),
    { name: 'mijote.v1', version: 1, storage: createJSONStorage(() => safeStorage) },
  ),
);

/** Repas cuisinés : total et sur les 7 derniers jours. */
export function cookedStats(
  cooked: { at: string }[],
  now = new Date(),
): { week: number; total: number } {
  const since = now.getTime() - 7 * 86_400_000;
  return {
    week: cooked.filter((c) => new Date(c.at).getTime() >= since).length,
    total: cooked.length,
  };
}
