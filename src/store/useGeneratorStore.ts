import { create } from 'zustand';
import type {
  BuildHistorySettings,
  BuildMode,
  ChallengeConstraints,
  ChallengeResult,
  DotaDatabase,
  Hero,
  HeroAttribute,
  HeroHistorySettings,
  HistoryEntry,
  HistoryPayload,
  ItemCategory,
  ItemHistorySettings,
} from '../../shared/types';
import {
  CHALLENGE_PRESETS,
  DEFAULT_CHALLENGE_CONSTRAINTS,
  generateBuild,
  generateChallenge,
  generateItems,
  getHeroPool,
  randomChallengeConstraints,
  rerollBuildItem,
  rerollBuildNeutral,
  rerollItemSlot,
  rerollNeutralSlot,
  rollHero,
  sumItemsCost,
  toGeneratorErrorCode,
  type BuildRoll,
  type ChallengePresetId,
  type GeneratorErrorCode,
} from '../lib/generators';
import { clamp, formatNumber } from '../lib/format';
import { translate, type Language, type TranslationKey } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { useHistoryStore } from '../lib/userHistory';
import { useDataStore } from './useDataStore';
import { useSettingsStore } from './useSettingsStore';

type HistoryInput = Omit<HistoryEntry, 'id' | 'createdAt'>;

function localeOf(language: Language): string {
  return language === 'ru' ? 'ru-RU' : 'en-US';
}

function pushHistory(entry: HistoryInput): void {
  void useHistoryStore
    .getState()
    .add(entry)
    .catch(() => undefined);
}

function catLabel(language: Language, category: ItemCategory | 'all'): string {
  return translate(language, `cat.${category}` as TranslationKey);
}

function modeLabel(language: Language, mode: BuildMode): string {
  return translate(language, `buildMode.${mode}` as TranslationKey);
}

function makeItemsHistory(
  slots: readonly string[],
  neutral: string | null,
  pinned: readonly string[],
  settings: ItemHistorySettings,
  singleName: string | null,
): HistoryInput {
  const payload: HistoryPayload = {
    mode: 'items',
    items: [...slots],
    neutral,
    pinned: [...pinned],
    settings: { ...settings },
  };
  const text = (language: Language) =>
    singleName
      ? {
          title: translate(language, 'gen.items.singleTitle'),
          subtitle: translate(language, 'gen.items.singleSubtitle', { name: singleName }),
        }
      : {
          title: translate(language, 'gen.items.genTitle'),
          subtitle: translate(language, 'gen.items.genSubtitle', {
            count: slots.length,
            category: catLabel(language, settings.category),
          }),
        };
  const ru = text('ru');
  const en = text('en');
  return {
    type: 'items',
    titleRu: ru.title,
    titleEn: en.title,
    subtitleRu: ru.subtitle,
    subtitleEn: en.subtitle,
    payload,
  };
}

function makeHeroHistory(hero: Hero, settings: HeroHistorySettings): HistoryInput {
  const payload: HistoryPayload = { mode: 'hero', heroId: hero.id, settings: { ...settings } };
  const subtitle = (language: Language) =>
    translate(language, 'gen.hero.genSubtitle', {
      name: hero.nameEn,
      attr: translate(language, `attr.${hero.primaryAttr}` as TranslationKey),
      attack: translate(language, `attack.${hero.attackType}` as TranslationKey),
    });
  return {
    type: 'hero',
    titleRu: translate('ru', 'gen.hero.genTitle'),
    titleEn: translate('en', 'gen.hero.genTitle'),
    subtitleRu: subtitle('ru'),
    subtitleEn: subtitle('en'),
    payload,
  };
}

function makeBuildHistory(
  hero: Hero,
  items: readonly string[],
  neutral: string | null,
  pinned: readonly string[],
  settings: BuildHistorySettings,
  totalCost: number,
): HistoryInput {
  const payload: HistoryPayload = {
    mode: 'build',
    heroId: hero.id,
    items: [...items],
    neutral,
    pinned: [...pinned],
    settings: { ...settings },
  };
  const subtitle = (language: Language) =>
    translate(language, 'gen.build.genSubtitle', {
      mode: modeLabel(language, settings.mode),
      cost: formatNumber(totalCost, localeOf(language)),
    });
  return {
    type: 'build',
    titleRu: translate('ru', 'gen.build.genTitle', { name: hero.nameEn }),
    titleEn: translate('en', 'gen.build.genTitle', { name: hero.nameEn }),
    subtitleRu: subtitle('ru'),
    subtitleEn: subtitle('en'),
    payload,
  };
}

function makeChallengeHistory(result: ChallengeResult): HistoryInput {
  const payload: HistoryPayload = { mode: 'challenge', challenge: result };
  const subtitle = (language: Language) =>
    translate(language, 'challenges.genSubtitle', {
      name: language === 'ru' ? result.titleRu : result.titleEn,
      difficulty: translate(language, `difficulty.${result.difficulty}` as TranslationKey),
    });
  return {
    type: 'challenge',
    titleRu: translate('ru', 'challenges.genTitle'),
    titleEn: translate('en', 'challenges.genTitle'),
    subtitleRu: subtitle('ru'),
    subtitleEn: subtitle('en'),
    payload,
  };
}

function historyPins(regularPins: readonly string[], neutral: string | null, neutralPinned: boolean): string[] {
  return [...regularPins, ...(neutral && neutralPinned ? [neutral] : [])];
}

function defaultItemCount(): number {
  return clamp(useSettingsStore.getState().itemCount, 1, 6);
}

export interface GeneratorState {
  /* Items generator */
  itemCount: number;
  itemCategory: ItemCategory | 'all';
  itemIncludeNeutral: boolean;
  itemNoDuplicates: boolean;
  itemSlots: string[];
  itemNeutral: string | null;
  itemPinned: string[];
  itemNeutralPinned: boolean;
  itemHasRolled: boolean;
  itemPoolSize: number;
  itemRollCounter: number;

  /* Hero generator */
  heroAttribute: HeroAttribute | 'any';
  heroComplexity: 0 | 1 | 2 | 3;
  heroId: number | null;
  heroPinned: boolean;
  heroHasRolled: boolean;
  heroPoolSize: number;
  heroRollCounter: number;

  /* Build generator */
  buildMode: BuildMode;
  buildAttribute: HeroAttribute | 'any';
  buildComplexity: 0 | 1 | 2 | 3;
  buildCategory: ItemCategory | 'all';
  buildIncludeNeutral: boolean;
  buildRequireBoots: boolean;
  buildHeroId: number | null;
  buildHeroPinned: boolean;
  buildItems: string[];
  buildNeutral: string | null;
  buildPinnedItems: string[];
  buildPinnedNeutral: boolean;
  buildResolvedCategory: ItemCategory | null;
  buildPoolSize: number;
  buildRollCounter: number;

  /* Challenge generator */
  challengeConstraints: ChallengeConstraints;
  challengeResult: ChallengeResult | null;
  challengeRollCounter: number;

  /* Item actions */
  setItemCount: (count: number) => void;
  setItemCategory: (category: ItemCategory | 'all') => void;
  setItemIncludeNeutral: (include: boolean) => void;
  setItemNoDuplicates: (noDuplicates: boolean) => void;
  rollItems: () => GeneratorErrorCode | null;
  rerollItemSlot: (index: number) => GeneratorErrorCode | null;
  rerollItemNeutral: () => GeneratorErrorCode | null;
  excludeItemAndReroll: (index: number) => GeneratorErrorCode | null;
  excludeItemNeutralAndReroll: () => GeneratorErrorCode | null;
  toggleItemPin: (key: string) => void;
  toggleItemNeutralPin: () => void;
  clearItemPins: () => void;

  /* Hero actions */
  setHeroAttribute: (attribute: HeroAttribute | 'any') => void;
  setHeroComplexity: (complexity: 0 | 1 | 2 | 3) => void;
  rollHero: () => GeneratorErrorCode | null;
  toggleHeroPin: () => void;
  excludeHeroAndReroll: (key: string) => GeneratorErrorCode | null;

  /* Build actions */
  setBuildMode: (mode: BuildMode) => void;
  setBuildAttribute: (attribute: HeroAttribute | 'any') => void;
  setBuildComplexity: (complexity: 0 | 1 | 2 | 3) => void;
  setBuildCategory: (category: ItemCategory | 'all') => void;
  setBuildIncludeNeutral: (include: boolean) => void;
  setBuildRequireBoots: (required: boolean) => void;
  rollBuild: () => GeneratorErrorCode | null;
  rerollBuildHero: () => GeneratorErrorCode | null;
  rerollBuildItem: (index: number) => GeneratorErrorCode | null;
  rerollBuildNeutral: () => GeneratorErrorCode | null;
  excludeBuildItemAndReroll: (index: number) => GeneratorErrorCode | null;
  excludeBuildNeutralAndReroll: () => GeneratorErrorCode | null;
  toggleBuildHeroPin: () => void;
  toggleBuildPin: (key: string) => void;
  clearBuildPins: () => void;

  /* Challenge actions */
  setChallengeConstraints: (patch: Partial<ChallengeConstraints>) => void;
  resetChallengeConstraints: () => void;
  rollChallenge: (overrides?: Partial<ChallengeConstraints>) => GeneratorErrorCode | null;
  rollRandomChallenge: () => GeneratorErrorCode | null;
  applyChallengePreset: (presetId: ChallengePresetId) => GeneratorErrorCode | null;

  /* History replay */
  replayHistory: (entry: HistoryEntry, exact: boolean) => GeneratorErrorCode | null;
}

export const useGeneratorStore = create<GeneratorState>((set, get) => ({
  itemCount: defaultItemCount(),
  itemCategory: 'all',
  itemIncludeNeutral: false,
  itemNoDuplicates: true,
  itemSlots: [],
  itemNeutral: null,
  itemPinned: [],
  itemNeutralPinned: false,
  itemHasRolled: false,
  itemPoolSize: 0,
  itemRollCounter: 0,

  heroAttribute: 'any',
  heroComplexity: 0,
  heroId: null,
  heroPinned: false,
  heroHasRolled: false,
  heroPoolSize: 0,
  heroRollCounter: 0,

  buildMode: 'free',
  buildAttribute: 'any',
  buildComplexity: 0,
  buildCategory: 'all',
  buildIncludeNeutral: true,
  buildRequireBoots: false,
  buildHeroId: null,
  buildHeroPinned: false,
  buildItems: [],
  buildNeutral: null,
  buildPinnedItems: [],
  buildPinnedNeutral: false,
  buildResolvedCategory: null,
  buildPoolSize: 0,
  buildRollCounter: 0,

  challengeConstraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS },
  challengeResult: null,
  challengeRollCounter: 0,

  /* ------------------------------ Item actions ----------------------------- */

  setItemCount: (count) => {
    const next = clamp(Math.round(count), 1, 6);
    if (next === get().itemCount) return;
    set({
      itemCount: next,
      itemSlots: [],
      itemNeutral: null,
      itemPinned: [],
      itemNeutralPinned: false,
      itemHasRolled: false,
    });
  },

  setItemCategory: (category) => {
    if (category === get().itemCategory) return;
    set({
      itemCategory: category,
      itemSlots: [],
      itemNeutral: null,
      itemPinned: [],
      itemNeutralPinned: false,
      itemHasRolled: false,
    });
  },

  setItemIncludeNeutral: (include) => {
    if (include === get().itemIncludeNeutral) return;
    set(include ? { itemIncludeNeutral: true } : { itemIncludeNeutral: false, itemNeutral: null, itemNeutralPinned: false });
  },

  setItemNoDuplicates: (noDuplicates) => set({ itemNoDuplicates: noDuplicates }),

  rollItems: () => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-items';
    const state = get();
    const excluded = useSettingsStore.getState().excludedItems;
    try {
      const roll = generateItems({
        items: db.items,
        count: state.itemCount,
        category: state.itemCategory,
        neutralSlot: state.itemIncludeNeutral,
        noDuplicates: state.itemNoDuplicates,
        excluded,
        pinned: state.itemPinned,
        pinnedNeutral: state.itemNeutralPinned ? state.itemNeutral : null,
        rng: Math.random,
      });
      const neutralPinned = Boolean(roll.neutral && state.itemNeutralPinned && roll.neutral === state.itemNeutral);
      set({
        itemSlots: roll.slots,
        itemNeutral: roll.neutral,
        itemPinned: roll.pinned,
        itemNeutralPinned: neutralPinned,
        itemHasRolled: true,
        itemPoolSize: roll.poolSize,
        itemRollCounter: state.itemRollCounter + 1,
      });
      const settings: ItemHistorySettings = {
        count: state.itemCount,
        category: state.itemCategory,
        includeNeutral: state.itemIncludeNeutral,
        noDuplicates: state.itemNoDuplicates,
      };
      pushHistory(makeItemsHistory(roll.slots, roll.neutral, historyPins(roll.pinned, roll.neutral, neutralPinned), settings, null));
      sfx.roll();
      return null;
    } catch (error) {
      return toGeneratorErrorCode(error);
    }
  },

  rerollItemSlot: (index) => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-items';
    const state = get();
    if (state.itemSlots.length === 0) return 'invalid-config';
    const excluded = useSettingsStore.getState().excludedItems;
    try {
      const roll = rerollItemSlot({
        items: db.items,
        count: state.itemCount,
        category: state.itemCategory,
        neutralSlot: state.itemIncludeNeutral,
        noDuplicates: state.itemNoDuplicates,
        excluded,
        pinned: state.itemPinned,
        pinnedNeutral: state.itemNeutralPinned ? state.itemNeutral : null,
        slots: state.itemSlots,
        neutral: state.itemNeutral,
        index,
        rng: Math.random,
      });
      const neutralPinned = Boolean(roll.neutral && state.itemNeutralPinned && roll.neutral === state.itemNeutral);
      set({
        itemSlots: roll.slots,
        itemNeutral: roll.neutral,
        itemPinned: roll.pinned,
        itemNeutralPinned: neutralPinned,
        itemPoolSize: roll.poolSize,
        itemRollCounter: state.itemRollCounter + 1,
      });
      const newKey = roll.slots[index];
      const item = db.items.find((candidate) => candidate.key === newKey);
      const settings: ItemHistorySettings = {
        count: state.itemCount,
        category: state.itemCategory,
        includeNeutral: state.itemIncludeNeutral,
        noDuplicates: state.itemNoDuplicates,
      };
      pushHistory(
        makeItemsHistory(
          roll.slots,
          roll.neutral,
          historyPins(roll.pinned, roll.neutral, neutralPinned),
          settings,
          item ? item.nameEn : newKey,
        ),
      );
      sfx.roll();
      return null;
    } catch (error) {
      return toGeneratorErrorCode(error);
    }
  },

  rerollItemNeutral: () => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-items';
    const state = get();
    if (!state.itemIncludeNeutral || state.itemNeutral === null) return 'invalid-config';
    if (state.itemNeutralPinned) return 'all-pinned';
    const excluded = useSettingsStore.getState().excludedItems;
    const next = rerollNeutralSlot(db.items, excluded, state.itemNeutral, Math.random);
    set({ itemNeutral: next, itemRollCounter: state.itemRollCounter + 1 });
    const neutral = next ? db.items.find((item) => item.key === next) : null;
    const settings: ItemHistorySettings = {
      count: state.itemCount,
      category: state.itemCategory,
      includeNeutral: state.itemIncludeNeutral,
      noDuplicates: state.itemNoDuplicates,
    };
    pushHistory(
      makeItemsHistory(
        state.itemSlots,
        next,
        historyPins(state.itemPinned, next, false),
        settings,
        neutral ? neutral.nameEn : null,
      ),
    );
    sfx.roll();
    return null;
  },

  excludeItemAndReroll: (index) => {
    const state = get();
    const key = state.itemSlots[index];
    if (!key) return 'invalid-config';
    const settings = useSettingsStore.getState();
    const wasExcluded = settings.excludedItems.includes(key);
    const wasPinned = state.itemPinned.includes(key);
    if (!wasExcluded) settings.excludeItem(key);
    if (wasPinned) set({ itemPinned: state.itemPinned.filter((pin) => pin !== key) });
    const code = get().rerollItemSlot(index);
    if (code) {
      if (!wasExcluded) useSettingsStore.getState().includeItem(key);
      if (wasPinned) set((current) => ({ itemPinned: [...new Set([...current.itemPinned, key])] }));
    }
    return code;
  },

  excludeItemNeutralAndReroll: () => {
    const state = get();
    const key = state.itemNeutral;
    if (!key) return 'invalid-config';
    const settings = useSettingsStore.getState();
    const wasExcluded = settings.excludedItems.includes(key);
    const wasPinned = state.itemNeutralPinned;
    if (!wasExcluded) settings.excludeItem(key);
    if (wasPinned) set({ itemNeutralPinned: false });
    const code = get().rerollItemNeutral();
    if (code || get().itemNeutral === null) {
      if (!wasExcluded) useSettingsStore.getState().includeItem(key);
      set({ itemNeutral: key, itemNeutralPinned: wasPinned });
      return code ?? 'not-enough-items';
    }
    return null;
  },

  toggleItemPin: (key) => {
    const state = get();
    if (!state.itemSlots.includes(key)) return;
    const isPinned = state.itemPinned.includes(key);
    set({
      itemPinned: isPinned ? state.itemPinned.filter((pin) => pin !== key) : [...state.itemPinned, key],
    });
    sfx.pin(!isPinned);
  },

  toggleItemNeutralPin: () => {
    const state = get();
    if (state.itemNeutral === null) return;
    const on = !state.itemNeutralPinned;
    set({ itemNeutralPinned: on });
    sfx.pin(on);
  },

  clearItemPins: () => {
    if (get().itemPinned.length === 0 && !get().itemNeutralPinned) return;
    set({ itemPinned: [], itemNeutralPinned: false });
    sfx.pin(false);
  },

  /* ------------------------------ Hero actions ----------------------------- */

  setHeroAttribute: (attribute) => set({ heroAttribute: attribute }),
  setHeroComplexity: (complexity) => set({ heroComplexity: complexity }),

  rollHero: () => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-heroes';
    const state = get();
    if (state.heroPinned && state.heroId !== null) return 'all-pinned';
    const excluded = useSettingsStore.getState().excludedHeroes;
    try {
      const settings: HeroHistorySettings = { attribute: state.heroAttribute, complexity: state.heroComplexity };
      const hero = rollHero({
        heroes: db.heroes,
        attribute: state.heroAttribute,
        complexity: state.heroComplexity,
        excluded,
        currentHeroId: state.heroId,
        rng: Math.random,
      });
      set({
        heroId: hero.id,
        heroPinned: false,
        heroHasRolled: true,
        heroPoolSize: getHeroPool(db.heroes, {
          attribute: state.heroAttribute,
          complexity: state.heroComplexity,
          excluded,
        }).length,
        heroRollCounter: state.heroRollCounter + 1,
      });
      pushHistory(makeHeroHistory(hero, settings));
      sfx.roll();
      return null;
    } catch (error) {
      return toGeneratorErrorCode(error);
    }
  },

  toggleHeroPin: () => {
    const state = get();
    if (state.heroId === null) return;
    const on = !state.heroPinned;
    set({ heroPinned: on });
    sfx.pin(on);
  },

  excludeHeroAndReroll: (key) => {
    const settings = useSettingsStore.getState();
    const wasExcluded = settings.excludedHeroes.includes(key);
    if (!wasExcluded) settings.excludeHero(key);
    const state = get();
    const current = useDataStore.getState().db?.heroes.find((candidate) => candidate.id === state.heroId);
    if (current && current.key !== key) return null;
    if (!state.heroHasRolled || !current) return null;
    const wasPinned = state.heroPinned;
    if (wasPinned) set({ heroPinned: false });
    const code = get().rollHero();
    if (code) {
      if (!wasExcluded) useSettingsStore.getState().includeHero(key);
      if (wasPinned) set({ heroPinned: true });
    }
    return code;
  },

  /* ----------------------------- Build actions ----------------------------- */

  setBuildMode: (mode) => {
    if (mode === get().buildMode) return;
    set({
      buildMode: mode,
      buildItems: [],
      buildNeutral: null,
      buildPinnedItems: [],
      buildPinnedNeutral: false,
      buildResolvedCategory: null,
      buildPoolSize: 0,
    });
  },

  setBuildAttribute: (attribute) => set({ buildAttribute: attribute }),
  setBuildComplexity: (complexity) => set({ buildComplexity: complexity }),

  setBuildCategory: (category) => {
    if (category === get().buildCategory) return;
    set({
      buildCategory: category,
      buildItems: [],
      buildNeutral: null,
      buildPinnedItems: [],
      buildPinnedNeutral: false,
      buildResolvedCategory: null,
      buildPoolSize: 0,
    });
  },

  setBuildIncludeNeutral: (include) => {
    if (!include || include === get().buildIncludeNeutral) return;
    set({ buildIncludeNeutral: false, buildNeutral: null, buildPinnedNeutral: false });
  },

  setBuildRequireBoots: (required) => {
    if (required === get().buildRequireBoots) return;
    const prior = get();
    const db = useDataStore.getState().db;
    const current = get();
    const nextPins = required && db
      ? current.buildPinnedItems.filter((key) => {
          const item = db.items.find((candidate) => candidate.key === key);
          return !item || !/\bboots?\b|\bsabatons?\b/i.test(`${item.key} ${item.nameEn}`);
        })
      : current.buildPinnedItems;
    set({ buildRequireBoots: required, buildPinnedItems: nextPins });
    if (prior.buildItems.length > 0) {
      const code = get().rollBuild();
      if (code) set({ buildRequireBoots: prior.buildRequireBoots, buildPinnedItems: prior.buildPinnedItems });
    }
  },

  rollBuild: () => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-items';
    const state = get();
    const { excludedItems, excludedHeroes, excludedBuildItems } = useSettingsStore.getState();
    try {
      const roll = generateBuild({
        items: db.items,
        heroes: db.heroes,
        mode: state.buildMode,
        attribute: state.buildAttribute,
        complexity: state.buildComplexity,
        category: state.buildCategory,
        includeNeutral: false,
        requireBoots: state.buildRequireBoots,
        excludedItems,
        excludedBuildItems,
        excludedHeroes,
        pinnedHeroId: state.buildHeroPinned ? state.buildHeroId : null,
        pinnedItems: state.buildRequireBoots
          ? state.buildPinnedItems.filter((key) => {
              const item = db.items.find((candidate) => candidate.key === key);
              return item && !/\bboots?\b|\bsabatons?\b/i.test(`${item.key} ${item.nameEn}`);
            })
          : state.buildPinnedItems,
        pinnedNeutral: state.buildPinnedNeutral ? state.buildNeutral : null,
        previousItems: state.buildItems,
        previousNeutral: state.buildNeutral,
        reroll: true,
        rng: Math.random,
      });
      const hero = db.heroes.find((candidate) => candidate.id === roll.heroId);
      if (!hero) return 'not-enough-heroes';
      const neutralPinned = Boolean(roll.pinnedNeutral);
      set({
        buildHeroId: roll.heroId,
        buildItems: roll.items,
        buildNeutral: roll.neutral,
        buildPinnedItems: roll.pinnedItems,
        buildPinnedNeutral: neutralPinned,
        buildResolvedCategory: roll.resolvedCategory,
        buildPoolSize: roll.poolSize,
        buildRollCounter: state.buildRollCounter + 1,
      });
      const settings: BuildHistorySettings = {
        attribute: state.buildAttribute,
        complexity: state.buildComplexity,
        category: state.buildCategory,
        mode: state.buildMode,
        includeNeutral: false,
        requireBoots: state.buildRequireBoots,
      };
      pushHistory(
        makeBuildHistory(
          hero,
          roll.items,
          roll.neutral,
          historyPins(roll.pinnedItems, roll.neutral, neutralPinned),
          settings,
          roll.totalCost,
        ),
      );
      sfx.roll();
      return null;
    } catch (error) {
      return toGeneratorErrorCode(error);
    }
  },

  rerollBuildHero: () => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-heroes';
    const state = get();
    if (state.buildHeroId === null) return get().rollBuild();
    if (state.buildHeroPinned) return 'all-pinned';
    const { excludedHeroes } = useSettingsStore.getState();
    try {
      const hero = rollHero({
        heroes: db.heroes,
        attribute: state.buildAttribute,
        complexity: state.buildComplexity,
        excluded: excludedHeroes,
        currentHeroId: state.buildHeroId,
        rng: Math.random,
      });
      set({ buildHeroId: hero.id, buildRollCounter: state.buildRollCounter + 1 });
      if (state.buildItems.length > 0) {
        const settings: BuildHistorySettings = {
          attribute: state.buildAttribute,
          complexity: state.buildComplexity,
          category: state.buildCategory,
          mode: state.buildMode,
          includeNeutral: false,
          requireBoots: state.buildRequireBoots,
        };
        pushHistory(
          makeBuildHistory(
            hero,
            state.buildItems,
            state.buildNeutral,
            historyPins(state.buildPinnedItems, state.buildNeutral, state.buildPinnedNeutral),
            settings,
            sumItemsCost(db.items, state.buildItems, state.buildNeutral),
          ),
        );
      }
      sfx.roll();
      return null;
    } catch (error) {
      return toGeneratorErrorCode(error);
    }
  },

  rerollBuildItem: (index) => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-items';
    const state = get();
    if (state.buildHeroId === null || state.buildItems.length === 0) return 'invalid-config';
    const current = state.buildItems[index];
    if (current === undefined) return 'invalid-config';
    if (state.buildPinnedItems.includes(current)) return 'all-pinned';
    const { excludedItems, excludedHeroes, excludedBuildItems } = useSettingsStore.getState();
    try {
      const build: BuildRoll = {
        heroId: state.buildHeroId,
        items: state.buildItems,
        neutral: state.buildNeutral,
        pinnedItems: state.buildPinnedItems,
        pinnedNeutral: state.buildPinnedNeutral ? state.buildNeutral : null,
        resolvedCategory: state.buildResolvedCategory,
        totalCost: sumItemsCost(db.items, state.buildItems, state.buildNeutral),
        poolSize: state.buildPoolSize,
      };
      const roll = rerollBuildItem({
        items: db.items,
        heroes: db.heroes,
        mode: state.buildMode,
        attribute: state.buildAttribute,
        complexity: state.buildComplexity,
        category: state.buildCategory,
        includeNeutral: false,
        requireBoots: state.buildRequireBoots,
        excludedItems,
        excludedBuildItems,
        excludedHeroes,
        pinnedItems: state.buildPinnedItems,
        build,
        index,
        rng: Math.random,
      });
      set({
        buildItems: roll.items,
        buildPinnedItems: roll.pinnedItems,
        buildResolvedCategory: roll.resolvedCategory,
        buildPoolSize: roll.poolSize,
        buildRollCounter: state.buildRollCounter + 1,
      });
      const hero = db.heroes.find((candidate) => candidate.id === roll.heroId);
      if (hero) {
        const settings: BuildHistorySettings = {
          attribute: state.buildAttribute,
          complexity: state.buildComplexity,
          category: state.buildCategory,
          mode: state.buildMode,
          includeNeutral: false,
          requireBoots: state.buildRequireBoots,
        };
        pushHistory(
          makeBuildHistory(
            hero,
            roll.items,
            roll.neutral,
            historyPins(roll.pinnedItems, roll.neutral, state.buildPinnedNeutral),
            settings,
            roll.totalCost,
          ),
        );
      }
      sfx.roll();
      return null;
    } catch (error) {
      return toGeneratorErrorCode(error);
    }
  },

  rerollBuildNeutral: () => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-items';
    const state = get();
    if (!state.buildIncludeNeutral || state.buildNeutral === null) return 'invalid-config';
    if (state.buildPinnedNeutral) return 'all-pinned';
    const { excludedItems } = useSettingsStore.getState();
    const next = rerollBuildNeutral(db.items, excludedItems, state.buildNeutral, Math.random);
    set({ buildNeutral: next, buildRollCounter: state.buildRollCounter + 1 });
    const hero = state.buildHeroId !== null ? db.heroes.find((candidate) => candidate.id === state.buildHeroId) : undefined;
    if (hero && state.buildItems.length > 0) {
      const settings: BuildHistorySettings = {
        attribute: state.buildAttribute,
        complexity: state.buildComplexity,
        category: state.buildCategory,
        mode: state.buildMode,
        includeNeutral: false,
        requireBoots: state.buildRequireBoots,
      };
      pushHistory(
        makeBuildHistory(
          hero,
          state.buildItems,
          next,
          historyPins(state.buildPinnedItems, next, false),
          settings,
          sumItemsCost(db.items, state.buildItems, next),
        ),
      );
    }
    sfx.roll();
    return null;
  },

  excludeBuildItemAndReroll: (index) => {
    const state = get();
    const key = state.buildItems[index];
    if (!key) return 'invalid-config';
    const settings = useSettingsStore.getState();
    const wasExcluded = settings.excludedItems.includes(key);
    const wasPinned = state.buildPinnedItems.includes(key);
    if (!wasExcluded) settings.excludeItem(key);
    if (wasPinned) set({ buildPinnedItems: state.buildPinnedItems.filter((pin) => pin !== key) });
    const code = get().rerollBuildItem(index);
    if (code) {
      if (!wasExcluded) useSettingsStore.getState().includeItem(key);
      if (wasPinned) set((current) => ({ buildPinnedItems: [...new Set([...current.buildPinnedItems, key])] }));
    }
    return code;
  },

  excludeBuildNeutralAndReroll: () => {
    const state = get();
    const key = state.buildNeutral;
    if (!key) return 'invalid-config';
    const settings = useSettingsStore.getState();
    const wasExcluded = settings.excludedItems.includes(key);
    const wasPinned = state.buildPinnedNeutral;
    if (!wasExcluded) settings.excludeItem(key);
    if (wasPinned) set({ buildPinnedNeutral: false });
    const code = get().rerollBuildNeutral();
    if (code || get().buildNeutral === null) {
      if (!wasExcluded) useSettingsStore.getState().includeItem(key);
      set({ buildNeutral: key, buildPinnedNeutral: wasPinned });
      return code ?? 'not-enough-items';
    }
    return null;
  },

  toggleBuildHeroPin: () => {
    const state = get();
    if (state.buildHeroId === null) return;
    const on = !state.buildHeroPinned;
    set({ buildHeroPinned: on });
    sfx.pin(on);
  },

  toggleBuildPin: (key) => {
    const state = get();
    if (state.buildNeutral !== null && key === state.buildNeutral) {
      const on = !state.buildPinnedNeutral;
      set({ buildPinnedNeutral: on });
      sfx.pin(on);
      return;
    }
    if (!state.buildItems.includes(key)) return;
    const isPinned = state.buildPinnedItems.includes(key);
    set({
      buildPinnedItems: isPinned ? state.buildPinnedItems.filter((pin) => pin !== key) : [...state.buildPinnedItems, key],
    });
    sfx.pin(!isPinned);
  },

  clearBuildPins: () => {
    const state = get();
    if (state.buildItems.length === 0 && !state.buildHeroPinned) return;
    set({ buildPinnedItems: [], buildPinnedNeutral: false, buildHeroPinned: false });
    sfx.pin(false);
  },

  /* --------------------------- Challenge actions --------------------------- */

  setChallengeConstraints: (patch) => set({ challengeConstraints: { ...get().challengeConstraints, ...patch } }),

  resetChallengeConstraints: () => set({ challengeConstraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS } }),

  rollChallenge: (overrides) => {
    const db = useDataStore.getState().db;
    if (!db) return 'not-enough-heroes';
    const state = get();
    const constraints: ChallengeConstraints = { ...state.challengeConstraints, ...(overrides ?? {}) };
    const { excludedItems, excludedHeroes } = useSettingsStore.getState();
    try {
      const result = generateChallenge({
        items: db.items,
        heroes: db.heroes,
        constraints,
        excludedItems,
        excludedHeroes,
        rng: Math.random,
      });
      set({
        challengeConstraints: constraints,
        challengeResult: result,
        challengeRollCounter: state.challengeRollCounter + 1,
      });
      pushHistory(makeChallengeHistory(result));
      sfx.roll();
      return null;
    } catch (error) {
      return toGeneratorErrorCode(error);
    }
  },

  rollRandomChallenge: () => get().rollChallenge(randomChallengeConstraints()),

  applyChallengePreset: (presetId) => {
    const preset = CHALLENGE_PRESETS.find((candidate) => candidate.id === presetId);
    if (!preset) return 'invalid-config';
    return get().rollChallenge(preset.constraints);
  },

  /* ------------------------------ Replay logic ----------------------------- */

  replayHistory: (entry, exact) => {
    const db = useDataStore.getState().db;
    const payload = entry.payload;

    if (payload.mode === 'items') {
      const settings = payload.settings;
      set({
        itemCount: clamp(settings.count, 1, 6),
        itemCategory: settings.category,
        itemIncludeNeutral: settings.includeNeutral,
        itemNoDuplicates: settings.noDuplicates,
      });
      if (!exact) {
        set({ itemPinned: [], itemNeutralPinned: false, itemSlots: [], itemNeutral: null, itemHasRolled: false });
        return get().rollItems();
      }
      if (!db) return 'not-enough-items';
      const itemMap = new Map(db.items.map((item) => [item.key, item]));
      const slots = payload.items.filter((key) => itemMap.has(key)).slice(0, clamp(settings.count, 1, 6));
      const neutralCandidate = payload.neutral ? itemMap.get(payload.neutral) : undefined;
      const neutral = neutralCandidate && neutralCandidate.isNeutral ? neutralCandidate.key : null;
      const pinned = payload.pinned.filter((key) => slots.includes(key));
      const neutralPinned = neutral !== null && payload.pinned.includes(neutral);
      set({
        itemSlots: slots,
        itemNeutral: neutral,
        itemPinned: pinned,
        itemNeutralPinned: neutralPinned,
        itemHasRolled: slots.length > 0,
        itemRollCounter: get().itemRollCounter + 1,
      });
      return null;
    }

    if (payload.mode === 'hero') {
      const settings = payload.settings;
      set({ heroAttribute: settings.attribute, heroComplexity: settings.complexity, heroPinned: false });
      if (!exact) return get().rollHero();
      if (!db) return 'not-enough-heroes';
      const hero = db.heroes.find((candidate) => candidate.id === payload.heroId);
      if (!hero) return 'not-enough-heroes';
      set({
        heroId: hero.id,
        heroPinned: false,
        heroHasRolled: true,
        heroRollCounter: get().heroRollCounter + 1,
      });
      return null;
    }

    if (payload.mode === 'build') {
      const settings = payload.settings;
      set({
        buildMode: settings.mode,
        buildAttribute: settings.attribute,
        buildComplexity: settings.complexity,
        buildCategory: settings.category,
        buildIncludeNeutral: false,
        buildRequireBoots: settings.requireBoots ?? false,
        buildHeroPinned: false,
      });
      if (!exact) {
        set({
          buildPinnedItems: [],
          buildPinnedNeutral: false,
          buildItems: [],
          buildNeutral: null,
          buildResolvedCategory: null,
          buildHeroId: null,
        });
        return get().rollBuild();
      }
      if (!db) return 'not-enough-items';
      const hero = db.heroes.find((candidate) => candidate.id === payload.heroId);
      if (!hero) return 'not-enough-heroes';
      const itemMap = new Map(db.items.map((item) => [item.key, item]));
      const items = payload.items
        .filter((key) => {
          const item = itemMap.get(key);
          return Boolean(item && !item.isNeutral && item.category !== 'neutral');
        })
        .slice(0, 6);
      const neutralCandidate = payload.neutral ? itemMap.get(payload.neutral) : undefined;
      const neutral = neutralCandidate && neutralCandidate.isNeutral ? neutralCandidate.key : null;
      const pinnedItems = payload.pinned.filter((key) => items.includes(key));
      const pinnedNeutral = neutral !== null && payload.pinned.includes(neutral);
      let resolvedCategory: ItemCategory | null = null;
      if (settings.mode === 'same-category') {
        const first = items.length > 0 ? itemMap.get(items[0]) : undefined;
        if (first && first.category !== 'neutral') resolvedCategory = first.category;
      }
      set({
        buildHeroId: hero.id,
        buildItems: items,
        buildNeutral: neutral,
        buildPinnedItems: pinnedItems,
        buildPinnedNeutral: pinnedNeutral,
        buildResolvedCategory: resolvedCategory,
        buildPoolSize: 0,
        buildRollCounter: get().buildRollCounter + 1,
      });
      return null;
    }

    // Challenge
    set({ challengeConstraints: { ...payload.challenge.constraints } });
    if (!exact) return get().rollChallenge();
    set({
      challengeResult: payload.challenge,
      challengeRollCounter: get().challengeRollCounter + 1,
    });
    return null;
  },
}));

export function resolveDbItem(db: DotaDatabase | null, key: string | null | undefined) {
  if (!db || !key) return null;
  return db.items.find((item) => item.key === key) ?? null;
}

export function resolveDbHero(db: DotaDatabase | null, id: number | null | undefined) {
  if (!db || id === null || id === undefined) return null;
  return db.heroes.find((hero) => hero.id === id) ?? null;
}
