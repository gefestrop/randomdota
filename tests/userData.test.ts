import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import seed from '../server/src/data/seed-db.json';
import type { DotaDatabase, FavoriteRecord, HistoryEntry, Item, Hero } from '../shared/types';
import { clearCollectionStorage, readCollection, writeCollection } from '../src/lib/localCollection';
import { useFavoritesStore } from '../src/lib/userFavorites';
import { useHistoryStore } from '../src/lib/userHistory';
import { useSettingsStore } from '../src/store/useSettingsStore';

const db = seed as unknown as DotaDatabase;
const item = db.items.find((entry) => entry.available && !entry.isNeutral) as Item;
const hero = db.heroes.find((entry) => entry.available) as Hero;

const FAVORITES_KEY = 'dota-random:collection:favorites:v1';
const HISTORY_KEY = 'dota-random:collection:history:v1';
const SETTINGS_KEY = 'dota-random-settings';

function itemFavorite(overrides: Partial<FavoriteRecord> = {}): FavoriteRecord {
  return {
    id: `item:${item.key}`,
    type: 'item',
    refId: item.key,
    createdAt: 1_000,
    snapshot: {
      item: {
        key: item.key,
        id: item.id,
        nameEn: item.nameEn,
        nameRu: item.nameRu,
        image: item.image,
        cost: item.cost,
        category: item.category,
        isNeutral: item.isNeutral,
        neutralTier: item.neutralTier,
      },
    },
    ...overrides,
  };
}

function heroFavorite(overrides: Partial<FavoriteRecord> = {}): FavoriteRecord {
  return {
    id: `hero:${hero.key}`,
    type: 'hero',
    refId: hero.key,
    createdAt: 2_000,
    snapshot: {
      hero: {
        id: hero.id,
        key: hero.key,
        nameEn: hero.nameEn,
        image: hero.image,
        icon: hero.icon,
        primaryAttr: hero.primaryAttr,
        attackType: hero.attackType,
        complexity: hero.complexity,
        roles: hero.roles,
      },
    },
    ...overrides,
  };
}

type HistoryDraft = Omit<HistoryEntry, 'id' | 'createdAt'> & { createdAt: number; id?: string };

function historyEntry(createdAt: number, suffix = ''): HistoryDraft {
  return {
    type: 'hero',
    titleRu: `Герой ${suffix}`,
    titleEn: `Hero ${suffix}`,
    subtitleRu: 'Случайный герой',
    subtitleEn: 'Random hero',
    payload: {
      mode: 'hero',
      heroId: hero.id,
      settings: { attribute: 'any', complexity: 0 },
    },
    createdAt,
  };
}

function resetFavoritesStore(): void {
  useFavoritesStore.setState({ favorites: [], hydrated: false, hydrating: false });
}

function resetHistoryStore(): void {
  useHistoryStore.setState({ entries: [], hydrated: false, hydrating: false });
}

beforeEach(() => {
  localStorage.clear();
  resetFavoritesStore();
  resetHistoryStore();
  useSettingsStore.getState().resetSettings();
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('localCollection (LocalStorage persistence)', () => {
  it('returns an empty list for missing or corrupted storage', () => {
    expect(readCollection('favorites')).toEqual([]);
    localStorage.setItem(FAVORITES_KEY, '{not valid json');
    expect(readCollection('favorites')).toEqual([]);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify({ not: 'an array' }));
    expect(readCollection('favorites')).toEqual([]);
  });

  it('writes, reads and clears a collection', () => {
    writeCollection('favorites', [{ id: 'a' }, { id: 'b' }]);
    expect(localStorage.getItem(FAVORITES_KEY)).toBe('[{"id":"a"},{"id":"b"}]');
    expect(readCollection<{ id: string }>('favorites')).toEqual([{ id: 'a' }, { id: 'b' }]);
    clearCollectionStorage('favorites');
    expect(localStorage.getItem(FAVORITES_KEY)).toBeNull();
    expect(readCollection('favorites')).toEqual([]);
  });

  it('swallows storage quota errors so the app keeps working in memory', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });
    expect(() => writeCollection('history', [{ id: 'x' }])).not.toThrow();
    vi.restoreAllMocks();
    expect(() => clearCollectionStorage('history')).not.toThrow();
  });
});

describe('favorites store (LocalStorage)', () => {
  it('persists added favorites and restores them after a reload', async () => {
    await useFavoritesStore.getState().hydrate();
    await useFavoritesStore.getState().add(itemFavorite());
    await useFavoritesStore.getState().add(heroFavorite());

    const persisted = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]') as FavoriteRecord[];
    expect(persisted.map((record) => record.id)).toEqual([`hero:${hero.key}`, `item:${item.key}`]);

    // Simulate a full page reload: fresh in-memory store hydrates from LocalStorage.
    resetFavoritesStore();
    await useFavoritesStore.getState().hydrate();
    const restored = useFavoritesStore.getState();
    expect(restored.favorites.map((record) => record.id)).toEqual([`hero:${hero.key}`, `item:${item.key}`]);
    expect(restored.hydrated).toBe(true);
    expect(restored.favorites[0].snapshot).toEqual(heroFavorite().snapshot);
  });

  it('toggle adds and removes a favorite, keeping storage in sync', async () => {
    const added = await useFavoritesStore.getState().toggle(itemFavorite());
    expect(added).toBe(true);
    expect(useFavoritesStore.getState().favorites).toHaveLength(1);

    const removed = await useFavoritesStore.getState().toggle(itemFavorite());
    expect(removed).toBe(false);
    expect(useFavoritesStore.getState().favorites).toEqual([]);
    expect(JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? 'null')).toEqual([]);
  });

  it('replaces a favorite with the same id and sorts newest first', async () => {
    await useFavoritesStore.getState().add(itemFavorite({ createdAt: 5_000 }));
    await useFavoritesStore.getState().add(itemFavorite({ createdAt: 1_000 }));
    await useFavoritesStore.getState().add(heroFavorite({ createdAt: 3_000 }));

    const favorites = useFavoritesStore.getState().favorites;
    expect(favorites).toHaveLength(2);
    expect(favorites.map((record) => record.id)).toEqual([`hero:${hero.key}`, `item:${item.key}`]);
    expect(favorites[1].createdAt).toBe(1_000);

    await useFavoritesStore.getState().add(itemFavorite({ createdAt: 9_000 }));
    expect(useFavoritesStore.getState().favorites.map((record) => record.id)).toEqual([`item:${item.key}`, `hero:${hero.key}`]);
    expect(useFavoritesStore.getState().favorites[0].createdAt).toBe(9_000);
  });

  it('merges favorites added before hydration with stored ones without duplicates', async () => {
    writeCollection('favorites', [itemFavorite({ createdAt: 1_000 }), heroFavorite({ createdAt: 4_000 })]);
    useFavoritesStore.setState({ favorites: [itemFavorite({ createdAt: 9_000 })], hydrated: false, hydrating: false });

    await useFavoritesStore.getState().hydrate();
    const favorites = useFavoritesStore.getState().favorites;
    expect(favorites).toHaveLength(2);
    expect(favorites.map((record) => record.id)).toEqual([`item:${item.key}`, `hero:${hero.key}`]);
    expect(favorites[0].createdAt).toBe(9_000);
  });

  it('removes a single favorite and clears all favorites', async () => {
    await useFavoritesStore.getState().add(itemFavorite());
    await useFavoritesStore.getState().add(heroFavorite());
    await useFavoritesStore.getState().remove(`item:${item.key}`);
    expect(useFavoritesStore.getState().favorites.map((record) => record.id)).toEqual([`hero:${hero.key}`]);

    await useFavoritesStore.getState().clearAll();
    expect(useFavoritesStore.getState().favorites).toEqual([]);
    expect(JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? 'null')).toEqual([]);
  });

  it('ignores corrupted stored favorites during hydration', async () => {
    localStorage.setItem(FAVORITES_KEY, '{{broken');
    await useFavoritesStore.getState().hydrate();
    expect(useFavoritesStore.getState().favorites).toEqual([]);
    expect(useFavoritesStore.getState().hydrated).toBe(true);
  });
});

describe('history store (LocalStorage)', () => {
  it('adds entries with generated ids, persists them and restores them after a reload', async () => {
    await useHistoryStore.getState().hydrate();
    const first = await useHistoryStore.getState().add(historyEntry(1_000, 'first'));
    const second = await useHistoryStore.getState().add(historyEntry(2_000, 'second'));

    expect(first.id).toBeTruthy();
    expect(second.id).toBeTruthy();
    expect(first.id).not.toBe(second.id);

    const persisted = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as HistoryEntry[];
    expect(persisted.map((entry) => entry.id)).toEqual([second.id, first.id]);

    resetHistoryStore();
    await useHistoryStore.getState().hydrate();
    const restored = useHistoryStore.getState();
    expect(restored.entries.map((entry) => entry.id)).toEqual([second.id, first.id]);
    expect(restored.entries[0].titleEn).toBe('Hero second');
    expect(restored.entries[0].payload).toEqual(historyEntry(2_000, 'second').payload);
  });

  it('keeps only the newest 80 entries', async () => {
    await useHistoryStore.getState().hydrate();
    for (let index = 0; index < 85; index += 1) {
      await useHistoryStore.getState().add(historyEntry(index + 1, String(index)));
    }

    const entries = useHistoryStore.getState().entries;
    expect(entries).toHaveLength(80);
    expect(entries[0].createdAt).toBe(85);
    expect(entries[79].createdAt).toBe(6);

    const persisted = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as HistoryEntry[];
    expect(persisted).toHaveLength(80);
    expect(persisted[0].createdAt).toBe(85);
  });

  it('removes one entry, clears everything and survives corrupted storage', async () => {
    await useHistoryStore.getState().hydrate();
    const first = await useHistoryStore.getState().add(historyEntry(1_000, 'first'));
    const second = await useHistoryStore.getState().add(historyEntry(2_000, 'second'));

    await useHistoryStore.getState().remove(first.id);
    expect(useHistoryStore.getState().entries.map((entry) => entry.id)).toEqual([second.id]);

    await useHistoryStore.getState().clear();
    expect(useHistoryStore.getState().entries).toEqual([]);
    expect(JSON.parse(localStorage.getItem(HISTORY_KEY) ?? 'null')).toEqual([]);

    resetHistoryStore();
    localStorage.setItem(HISTORY_KEY, 'not json at all');
    await useHistoryStore.getState().hydrate();
    expect(useHistoryStore.getState().entries).toEqual([]);
    expect(useHistoryStore.getState().hydrated).toBe(true);
  });

  it('merges in-memory entries with stored ones, preferring the newer copy', async () => {
    const stored: HistoryEntry[] = [{ ...historyEntry(1_000, 'stored'), id: 'shared-id' }];
    writeCollection('history', stored);
    useHistoryStore.setState({
      entries: [
        { ...historyEntry(5_000, 'memory'), id: 'shared-id' },
        { ...historyEntry(3_000, 'only-memory'), id: 'memory-only' },
      ],
      hydrated: false,
      hydrating: false,
    });

    await useHistoryStore.getState().hydrate();
    const entries = useHistoryStore.getState().entries;
    expect(entries.map((entry) => entry.id)).toEqual(['shared-id', 'memory-only']);
    expect(entries[0].createdAt).toBe(5_000);
  });
});

describe('settings store (LocalStorage)', () => {
  it('persists toggles and exclusions under the dota-random-settings key', () => {
    const settings = useSettingsStore.getState();
    settings.setLanguage('en');
    settings.setSound(false);
    settings.setAnimations(false);
    settings.setItemCount(4);
    settings.excludeItem(item.key);
    settings.excludeHero(hero.key);

    const raw = localStorage.getItem(SETTINGS_KEY);
    expect(raw).toBeTruthy();
    const saved = JSON.parse(raw as string) as { state: Record<string, unknown>; version: number };
    expect(saved.version).toBe(1);
    expect(saved.state).toMatchObject({
      language: 'en',
      sound: false,
      animations: false,
      itemCount: 4,
      excludedItems: [item.key],
      excludedHeroes: [hero.key],
    });
    // Actions are not persisted.
    expect(saved.state).not.toHaveProperty('setLanguage');
  });

  it('persists build-only item exclusions separately from catalog/global exclusions', () => {
    useSettingsStore.getState().setBuildItemExcluded(item.key, true);
    expect(useSettingsStore.getState().excludedBuildItems).toEqual([item.key]);
    expect(useSettingsStore.getState().excludedItems).toEqual([]);
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as { state: { excludedBuildItems: string[] } };
    expect(saved.state.excludedBuildItems).toEqual([item.key]);

    useSettingsStore.getState().setBuildItemExcluded(item.key, false);
    expect(useSettingsStore.getState().excludedBuildItems).toEqual([]);
  });

  it('clamps the item count between 1 and 6 and de-duplicates exclusions', () => {
    const settings = useSettingsStore.getState();
    settings.setItemCount(99);
    expect(useSettingsStore.getState().itemCount).toBe(6);
    settings.setItemCount(-3);
    expect(useSettingsStore.getState().itemCount).toBe(1);
    settings.setItemCount(Number.NaN);
    expect(useSettingsStore.getState().itemCount).toBe(6);
    settings.setItemCount(3.4);
    expect(useSettingsStore.getState().itemCount).toBe(3);

    settings.excludeItem(item.key);
    settings.excludeItem(item.key);
    expect(useSettingsStore.getState().excludedItems).toEqual([item.key]);
    expect(settings.toggleItemExcluded(item.key)).toBe(false);
    expect(useSettingsStore.getState().excludedItems).toEqual([]);
    expect(settings.toggleItemExcluded(item.key)).toBe(true);
    expect(useSettingsStore.getState().excludedItems).toEqual([item.key]);

    settings.excludeHero(hero.key);
    settings.excludeHero(hero.key);
    expect(useSettingsStore.getState().excludedHeroes).toEqual([hero.key]);
    expect(settings.toggleHeroExcluded(hero.key)).toBe(false);
    settings.clearExcludedItems();
    expect(useSettingsStore.getState().excludedItems).toEqual([]);
  });

  it('rehydrates persisted values, sanitising corrupted data', async () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        state: {
          language: 'de',
          sound: false,
          animations: false,
          itemCount: 42,
          excludedItems: [item.key, 7, null],
          excludedHeroes: 'not-an-array',
        },
        version: 1,
      }),
    );

    await useSettingsStore.persist.rehydrate();
    const state = useSettingsStore.getState();
    expect(state.itemCount).toBe(6);
    expect(state.sound).toBe(false);
    expect(state.animations).toBe(false);
    expect(state.excludedItems).toEqual([item.key]);
    expect(state.excludedHeroes).toEqual([]);
  });

  it('resetSettings restores defaults and keeps favorites and history untouched', async () => {
    await useFavoritesStore.getState().add(itemFavorite());
    await useHistoryStore.getState().add(historyEntry(1_000));

    const settings = useSettingsStore.getState();
    settings.setLanguage('en');
    settings.setItemCount(2);
    settings.excludeItem(item.key);
    settings.resetSettings();

    const state = useSettingsStore.getState();
    expect(state.language).toBe('ru');
    expect(state.itemCount).toBe(6);
    expect(state.excludedItems).toEqual([]);
    expect(state.excludedHeroes).toEqual([]);
    expect(useFavoritesStore.getState().favorites).toHaveLength(1);
    expect(useHistoryStore.getState().entries).toHaveLength(1);

    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) as string) as { state: Record<string, unknown> };
    expect(saved.state.itemCount).toBe(6);
    expect(saved.state.excludedItems).toEqual([]);
  });
});
