import type { FollowTarget } from '@pf/domain';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistStorage } from './storage';

/** Favori enrichi d'un libellé pour l'affichage hors-ligne. */
export interface FavoriteItem extends FollowTarget {
  label: string;
  subtitle?: string;
  color?: string | null;
  code?: string | null;
  addedAt: string;
}

interface FavoritesState {
  items: FavoriteItem[];
  toggle: (item: Omit<FavoriteItem, 'addedAt'>) => boolean;
  has: (kind: FollowTarget['kind'], id: string) => boolean;
  remove: (kind: FollowTarget['kind'], id: string) => void;
  clear: () => void;
}

export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (item) => {
        const exists = get().has(item.kind, item.id);
        set((s) => ({
          items: exists
            ? s.items.filter((x) => !(x.kind === item.kind && x.id === item.id))
            : [...s.items, { ...item, addedAt: new Date().toISOString() }],
        }));
        return !exists;
      },
      has: (kind, id) => get().items.some((x) => x.kind === kind && x.id === id),
      remove: (kind, id) =>
        set((s) => ({ items: s.items.filter((x) => !(x.kind === kind && x.id === id)) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'pf.favorites.v1', storage: persistStorage, version: 1 },
  ),
);

/** Sélecteur stable des identifiants (pour le tri et le filtrage des matchs). */
export function favoriteSets(items: readonly FavoriteItem[]) {
  return {
    teamIds: new Set(items.filter((i) => i.kind === 'team').map((i) => i.id)),
    competitionIds: new Set(items.filter((i) => i.kind === 'competition').map((i) => i.id)),
    matchIds: new Set(items.filter((i) => i.kind === 'match').map((i) => i.id)),
  };
}
