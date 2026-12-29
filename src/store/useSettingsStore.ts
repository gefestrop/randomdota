import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Language } from '../lib/i18n';

export interface SettingsState {
  language: Language;
  sound: boolean;
  animations: boolean;
  itemCount: number;
  excludedItems: string[];
  excludedBuildItems: string[];
  excludedHeroes: string[];
  setLanguage: (language: Language) => void;
  setSound: (sound: boolean) => void;
  setAnimations: (animations: boolean) => void;
  setItemCount: (count: number) => void;
  excludeItem: (key: string) => void;
  includeItem: (key: string) => void;
  toggleItemExcluded: (key: string) => boolean;
  setBuildItemExcluded: (key: string, excluded: boolean) => void;
  excludeHero: (key: string) => void;
  includeHero: (key: string) => void;
  toggleHeroExcluded: (key: string) => boolean;
  clearExcludedItems: () => void;
  clearExcludedHeroes: () => void;
  resetSettings: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const defaultValues = {
  language: 'ru' as Language,
  sound: true,
  animations: !prefersReducedMotion(),
  itemCount: 6,
  excludedItems: [] as string[],
  excludedBuildItems: [] as string[],
  excludedHeroes: [] as string[],
};

function clampCount(value: number): number {
  if (!Number.isFinite(value)) return 6;
  return Math.max(1, Math.min(6, Math.round(value)));
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...defaultValues,
      setLanguage: (language) => set({ language }),
      setSound: (sound) => set({ sound }),
      setAnimations: (animations) => set({ animations }),
      setItemCount: (itemCount) => set({ itemCount: clampCount(itemCount) }),
      excludeItem: (key) => set((state) => (state.excludedItems.includes(key) ? state : { excludedItems: [...state.excludedItems, key] })),
      includeItem: (key) => set((state) => ({ excludedItems: state.excludedItems.filter((item) => item !== key) })),
      toggleItemExcluded: (key) => {
        const state = get();
        if (state.excludedItems.includes(key)) {
          set({ excludedItems: state.excludedItems.filter((item) => item !== key) });
          return false;
        }
        set({ excludedItems: [...state.excludedItems, key] });
        return true;
      },
      setBuildItemExcluded: (key, excluded) =>
        set((state) => ({
          excludedBuildItems: excluded
            ? state.excludedBuildItems.includes(key)
              ? state.excludedBuildItems
              : [...state.excludedBuildItems, key]
            : state.excludedBuildItems.filter((item) => item !== key),
        })),
      excludeHero: (key) => set((state) => (state.excludedHeroes.includes(key) ? state : { excludedHeroes: [...state.excludedHeroes, key] })),
      includeHero: (key) => set((state) => ({ excludedHeroes: state.excludedHeroes.filter((hero) => hero !== key) })),
      toggleHeroExcluded: (key) => {
        const state = get();
        if (state.excludedHeroes.includes(key)) {
          set({ excludedHeroes: state.excludedHeroes.filter((hero) => hero !== key) });
          return false;
        }
        set({ excludedHeroes: [...state.excludedHeroes, key] });
        return true;
      },
      clearExcludedItems: () => set({ excludedItems: [] }),
      clearExcludedHeroes: () => set({ excludedHeroes: [] }),
      resetSettings: () =>
        set({
          language: defaultValues.language,
          sound: defaultValues.sound,
          animations: defaultValues.animations,
          itemCount: defaultValues.itemCount,
          excludedItems: [],
          excludedBuildItems: [],
          excludedHeroes: [],
        }),
    }),
    {
      name: 'dota-random-settings',
      // Explicit LocalStorage adapter: the default one reads `window.localStorage`,
      // which is unavailable in non-DOM environments (e.g. unit tests).
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => ({
        language: state.language,
        sound: state.sound,
        animations: state.animations,
        itemCount: state.itemCount,
        excludedItems: state.excludedItems,
        excludedBuildItems: state.excludedBuildItems,
        excludedHeroes: state.excludedHeroes,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SettingsState>;
        return {
          ...current,
          ...saved,
          itemCount: clampCount(typeof saved.itemCount === 'number' ? saved.itemCount : current.itemCount),
          excludedItems: Array.isArray(saved.excludedItems) ? saved.excludedItems.filter((x): x is string => typeof x === 'string') : [],
          excludedBuildItems: Array.isArray(saved.excludedBuildItems) ? saved.excludedBuildItems.filter((x): x is string => typeof x === 'string') : [],
          excludedHeroes: Array.isArray(saved.excludedHeroes) ? saved.excludedHeroes.filter((x): x is string => typeof x === 'string') : [],
        };
      },
    },
  ),
);
