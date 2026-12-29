import { create } from 'zustand';
import type { FavoriteRecord } from '../../shared/types';
import { readCollection, writeCollection } from './localCollection';

interface FavoritesState {
  favorites: FavoriteRecord[];
  hydrated: boolean;
  hydrating: boolean;
  hydrate: () => Promise<void>;
  toggle: (record: FavoriteRecord) => Promise<boolean>;
  add: (record: FavoriteRecord) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

let hydratePromise: Promise<void> | null = null;

function sortFavorites(records: FavoriteRecord[]): FavoriteRecord[] {
  return [...records].sort((a, b) => b.createdAt - a.createdAt);
}

function persist(records: FavoriteRecord[]): void {
  writeCollection('favorites', records);
}

/**
 * Favorites of items, heroes, saved builds and challenges.
 * Persisted in LocalStorage under `dota-random:collection:favorites:v1`.
 */
export const useFavoritesStore = create<FavoritesState>((set, get) => ({
  favorites: [],
  hydrated: false,
  hydrating: false,
  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (hydratePromise) return hydratePromise;
    set({ hydrating: true });
    hydratePromise = Promise.resolve()
      .then(() => {
        const records = readCollection<FavoriteRecord>('favorites');
        const existing = get().favorites;
        const merged = new Map<string, FavoriteRecord>();
        for (const record of [...records, ...existing]) {
          if (!record || typeof record.id !== 'string') continue;
          const current = merged.get(record.id);
          if (!current || record.createdAt > current.createdAt) merged.set(record.id, record);
        }
        const next = sortFavorites([...merged.values()]);
        set({ favorites: next, hydrated: true, hydrating: false });
        persist(next);
      })
      .catch(() => set({ hydrated: true, hydrating: false }))
      .finally(() => {
        hydratePromise = null;
      });
    return hydratePromise;
  },
  toggle: async (record) => {
    const exists = get().favorites.some((favorite) => favorite.id === record.id);
    if (exists) {
      await get().remove(record.id);
      return false;
    }
    await get().add(record);
    return true;
  },
  add: async (record) => {
    const next = sortFavorites([record, ...get().favorites.filter((favorite) => favorite.id !== record.id)]);
    set({ favorites: next });
    persist(next);
  },
  remove: async (id) => {
    const next = get().favorites.filter((favorite) => favorite.id !== id);
    set({ favorites: next });
    persist(next);
  },
  clearAll: async () => {
    set({ favorites: [] });
    persist([]);
  },
}));
