import { create } from 'zustand';
import type { DotaDatabase } from '../../shared/types';
import { fetchPublishedDatabase, isValidDatabase } from '../lib/api';

/**
 * Holds the Dota 2 database. Works fully client-side: the published snapshot is
 * fetched as a static JSON file and mirrored to LocalStorage so the app keeps
 * working offline when the network (or the static host) is unreachable.
 */

const CACHE_KEY = 'dota-random-db-cache-v1';

interface CachedDatabase {
  cachedAt: number;
  db: DotaDatabase;
}

function readCache(): CachedDatabase | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedDatabase>;
    if (parsed && typeof parsed.cachedAt === 'number' && isValidDatabase(parsed.db)) {
      return parsed as CachedDatabase;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCache(db: DotaDatabase): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const payload: CachedDatabase = { cachedAt: Date.now(), db };
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Storage quota exceeded — the in-memory database still works for this session.
  }
}

/** Revalidate item pool flags and retirements against the latest known patch notes. */
function reconcileKnownPatchItemStatus(db: DotaDatabase): DotaDatabase {
  const retiredShop: Record<string, '7.41' | '7.42'> = {
    cornucopia: '7.41',
    eternal_shroud: '7.41',
    javelin: '7.42',
    helm_of_the_overlord: '7.42',
    angels_demise: '7.42', // Khanda internal key
  };
  const unavailableShop = new Set(['pocket_roshan', 'flying_courier', 'courier']);
  const retiredNeutral: Record<string, '7.41' | '7.42'> = {
    whisper_of_the_dread: '7.41',
    dagger_of_ristul: '7.42',
    duelist_gloves: '7.42',
    occult_bracelet: '7.42',
    essence_ring: '7.42',
    medallion_of_courage: '7.42',
    poor_mans_shield: '7.42',
    searing_signet: '7.42',
    cloak_of_flames: '7.42',
    flayers_bota: '7.42',
    giant_maul: '7.42',
    unrelenting_eye: '7.42',
    spider_legs: '7.42',
    stygian_desolator: '7.42',
  };

  let changed = false;
  const items = db.items.map((item) => {
    const shopPatch = retiredShop[item.key];
    const neutralPatch = retiredNeutral[item.key];
    const knownRetired = shopPatch || neutralPatch;
    const knownUnavailable = unavailableShop.has(item.key);
    const availabilityStatus = knownRetired
      ? neutralPatch
        ? 'neutral-removed'
        : 'removed'
      : knownUnavailable
        ? 'service-unavailable'
      : item.available
        ? item.isNeutral
          ? 'neutral'
          : 'shop'
        : item.service
          ? 'service-unavailable'
          : item.availabilityStatus;
    const shouldBeAvailable = !knownRetired && !knownUnavailable && item.available;
    const isNeutral = Boolean(neutralPatch || item.isNeutral);
    const neutralTier = neutralPatch && item.neutralTier < 1 ? 0 : item.neutralTier;
    const next = {
      ...item,
      isNeutral,
      neutralTier,
      available: shouldBeAvailable,
      availabilityStatus,
      ...(shopPatch
        ? { removedInPatch: shopPatch, neutralRemovedInPatch: undefined }
        : neutralPatch
          ? { removedInPatch: neutralPatch, neutralRemovedInPatch: neutralPatch }
          : {}),
      ...(!shouldBeAvailable ? { unavailableReason: item.service ? 'service' : 'unavailable' } : {}),
    };
    if (
      next.available !== item.available ||
      next.availabilityStatus !== item.availabilityStatus ||
      next.isNeutral !== item.isNeutral ||
      next.neutralTier !== item.neutralTier ||
      next.removedInPatch !== item.removedInPatch ||
      next.neutralRemovedInPatch !== item.neutralRemovedInPatch ||
      ((knownRetired || knownUnavailable) && item.available)
    ) changed = true;
    return next;
  });

  const existingKeys = new Set(items.map((item) => item.key));
  const unavailableRows = [
    { key: 'pocket_roshan', id: 1032, name: 'Pocket Roshan' },
    { key: 'flying_courier', id: 286, name: 'Flying Courier' },
    { key: 'courier', id: 45, name: 'Animal Courier' },
  ];
  for (const unavailable of unavailableRows) {
    if (existingKeys.has(unavailable.key)) continue;
    items.push({
      key: unavailable.key,
      id: unavailable.id,
      name: unavailable.name,
      nameRu: unavailable.name,
      nameEn: unavailable.name,
      cost: null,
      category: 'other',
      isNeutral: false,
      neutralTier: -1,
      image: null,
      description: '',
      descriptionEn: '',
      lore: '',
      loreEn: '',
      notes: [],
      notesEn: [],
      components: [],
      attribs: [],
      behavior: [],
      manaCost: false,
      cooldown: false,
      charges: false,
      available: false,
      service: true,
      availabilityStatus: 'service-unavailable',
      unavailableReason: 'service',
    });
    existingKeys.add(unavailable.key);
    changed = true;
  }
  const retiredRows: Array<{ key: string; id: number; name: string; patch: '7.41' | '7.42'; neutral: boolean }> = [
    { key: 'cornucopia', id: 1125, name: 'Cornucopia', patch: '7.41', neutral: false },
    { key: 'eternal_shroud', id: 692, name: 'Eternal Shroud', patch: '7.41', neutral: false },
    { key: 'javelin', id: 7, name: 'Javelin', patch: '7.42', neutral: false },
    { key: 'helm_of_the_overlord', id: 635, name: 'Helm of the Overlord', patch: '7.42', neutral: false },
    { key: 'angels_demise', id: 1808, name: 'Khanda', patch: '7.42', neutral: false },
    { key: 'whisper_of_the_dread', id: 1158, name: 'Whisper of the Dread', patch: '7.41', neutral: true },
    { key: 'dagger_of_ristul', id: 1077, name: 'Dagger of Ristul', patch: '7.42', neutral: true },
    { key: 'duelist_gloves', id: 2097, name: 'Duelist Gloves', patch: '7.42', neutral: true },
    { key: 'occult_bracelet', id: 947, name: 'Occult Bracelet', patch: '7.42', neutral: true },
    { key: 'essence_ring', id: 359, name: 'Essence Ring', patch: '7.42', neutral: true },
    { key: 'medallion_of_courage', id: 187, name: 'Medallion of Courage', patch: '7.42', neutral: true },
    { key: 'poor_mans_shield', id: 71, name: "Poor Man's Shield", patch: '7.42', neutral: true },
    { key: 'searing_signet', id: 1604, name: 'Searing Signet', patch: '7.42', neutral: true },
    { key: 'cloak_of_flames', id: 574, name: 'Cloak of Flames', patch: '7.42', neutral: true },
    { key: 'flayers_bota', id: 1721, name: "Flayer's Bota", patch: '7.42', neutral: true },
    { key: 'giant_maul', id: 1643, name: "Giant's Maul", patch: '7.42', neutral: true },
    { key: 'unrelenting_eye', id: 1598, name: 'Unrelenting Eye', patch: '7.42', neutral: true },
    { key: 'spider_legs', id: 326, name: 'Spider Legs', patch: '7.42', neutral: true },
    { key: 'stygian_desolator', id: 292, name: 'Stygian Desolator', patch: '7.42', neutral: true },
  ];
  for (const retired of retiredRows) {
    if (existingKeys.has(retired.key)) continue;
    items.push({
      key: retired.key,
      id: retired.id,
      name: retired.name,
      nameRu: retired.name,
      nameEn: retired.name,
      cost: null,
      category: retired.neutral ? 'neutral' : 'other',
      isNeutral: retired.neutral,
      neutralTier: retired.neutral ? 0 : -1,
      image: null,
      description: '',
      descriptionEn: '',
      lore: '',
      loreEn: '',
      notes: [],
      notesEn: [],
      components: [],
      attribs: [],
      behavior: [],
      manaCost: false,
      cooldown: false,
      charges: false,
      available: false,
      service: false,
      availabilityStatus: retired.neutral ? 'neutral-removed' : 'removed',
      removedInPatch: retired.patch,
      ...(retired.neutral ? { neutralRemovedInPatch: retired.patch } : {}),
      unavailableReason: 'unavailable',
    });
    changed = true;
  }

  if (!changed) return db;
  const available = items.filter((item) => item.available);
  const regularItems = available.filter((item) => !item.isNeutral).length;
  const neutralItems = available.filter((item) => item.isNeutral).length;
  return {
    ...db,
    items,
    meta: {
      ...db.meta,
      counts: {
        ...db.meta.counts,
        items: available.length,
        regularItems,
        neutralItems,
        itemsInPool: available.length,
      },
      version: `${db.meta.version}-patchstatus1`,
    },
  };
}

/** Marks a database as served from the offline cache so the UI can show it. */
function markCacheSource(db: DotaDatabase): DotaDatabase {
  if (db.meta.source === 'cache') return db;
  return { ...db, meta: { ...db.meta, source: 'cache' } };
}

export interface RefreshResult {
  ok: boolean;
  changed: boolean;
  error?: string;
}

interface DataState {
  db: DotaDatabase | null;
  loading: boolean;
  hydrated: boolean;
  syncing: boolean;
  fromCache: boolean;
  error: string | null;
  load: () => Promise<void>;
  refresh: () => Promise<RefreshResult>;
}

let loadPromise: Promise<void> | null = null;

export const useDataStore = create<DataState>((set, get) => ({
  db: null,
  loading: false,
  hydrated: false,
  syncing: false,
  fromCache: false,
  error: null,
  load: () => {
    if (get().hydrated && get().db) return Promise.resolve();
    if (loadPromise) return loadPromise;
    set({ loading: true, error: null });

    // Show the cached snapshot immediately while the fresh one is being fetched.
    const cached = readCache();
    if (cached) {
      set({ db: markCacheSource(cached.db), fromCache: true, hydrated: true });
    }

    loadPromise = fetchPublishedDatabase()
      .then((published) => {
        const reconciled = reconcileKnownPatchItemStatus(published);
        writeCache(reconciled);
        set({ db: reconciled, fromCache: false, hydrated: true, loading: false, error: null });
      })
      .catch(() => {
        const fallback = get().db ?? (cached ? markCacheSource(cached.db) : null);
        if (fallback) {
          set({ db: fallback, fromCache: true, hydrated: true, loading: false, error: null });
        } else {
          set({ loading: false, hydrated: true, error: 'load-failed' });
        }
      })
      .finally(() => {
        loadPromise = null;
      });

    return loadPromise;
  },
  refresh: async () => {
    if (get().syncing) return { ok: false, changed: false, error: 'sync-in-progress' };
    set({ syncing: true });
    try {
      // Bypass the HTTP cache to pick up a freshly deployed data snapshot.
      const published = await fetchPublishedDatabase({ bustCache: true });
      const previousVersion = get().db?.meta.version;
      const reconciled = reconcileKnownPatchItemStatus(published);
      writeCache(reconciled);
      set({ db: reconciled, syncing: false, fromCache: false, error: null, hydrated: true });
      return { ok: true, changed: reconciled.meta.version !== previousVersion };
    } catch {
      set({ syncing: false });
      return { ok: false, changed: false, error: 'sync-failed' };
    }
  },
}));
