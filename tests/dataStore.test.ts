import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import seed from '../server/src/data/seed-db.json';
import type { DotaDatabase } from '../shared/types';
import { isValidDatabase, publishedDataUrl } from '../src/lib/api';
import { useDataStore } from '../src/store/useDataStore';

const db = seed as unknown as DotaDatabase;
const CACHE_KEY = 'dota-random-db-cache-v1';

function jsonResponse(payload: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => payload,
  } as Response;
}

function resetStore(): void {
  useDataStore.setState({
    db: null,
    loading: false,
    hydrated: false,
    syncing: false,
    fromCache: false,
    error: null,
  });
}

function withVersion(version: string): DotaDatabase {
  return { ...db, meta: { ...db.meta, version } };
}

beforeEach(() => {
  localStorage.clear();
  resetStore();
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('static database loader (api.ts)', () => {
  it('validates the database shape', () => {
    expect(isValidDatabase(db)).toBe(true);
    expect(isValidDatabase(null)).toBe(false);
    expect(isValidDatabase({})).toBe(false);
    expect(isValidDatabase({ ...db, items: [] })).toBe(false);
    expect(isValidDatabase({ ...db, heroes: [] })).toBe(false);
    expect(isValidDatabase({ ...db, meta: { ...db.meta, version: 123 } })).toBe(false);
  });

  it('reconciles 7.41/7.42 removed shop and neutral items before they enter pools', async () => {
    const latestSnapshot = structuredClone(db) as DotaDatabase;
    latestSnapshot.items = [
      {
        ...latestSnapshot.items[0],
        key: 'cornucopia',
        id: 1125,
        name: 'Cornucopia',
        nameEn: 'Cornucopia',
        nameRu: 'Cornucopia',
        isNeutral: false,
        neutralTier: -1,
        available: true,
        availabilityStatus: 'shop',
      },
      {
        ...latestSnapshot.items[0],
        key: 'pocket_roshan',
        id: 1032,
        name: 'Pocket Roshan',
        nameEn: 'Pocket Roshan',
        nameRu: 'Pocket Roshan',
        isNeutral: false,
        neutralTier: -1,
        available: true,
        availabilityStatus: 'shop',
      },
      {
        ...latestSnapshot.items[0],
        key: 'flying_courier',
        id: 286,
        name: 'Flying Courier',
        nameEn: 'Flying Courier',
        nameRu: 'Flying Courier',
        isNeutral: false,
        neutralTier: -1,
        available: true,
        availabilityStatus: 'shop',
      },
      {
        ...latestSnapshot.items[0],
        key: 'whisper_of_the_dread',
        id: 1158,
        name: 'Whisper of the Dread',
        nameEn: 'Whisper of the Dread',
        nameRu: 'Whisper of the Dread',
        isNeutral: false,
        neutralTier: -1,
        available: true,
        availabilityStatus: 'shop',
      },
    ];
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(latestSnapshot)));

    await useDataStore.getState().load();
    const reconciled = useDataStore.getState().db;
    expect(reconciled?.items.find((item) => item.key === 'cornucopia')).toMatchObject({
      available: false,
      availabilityStatus: 'removed',
    });
    expect(reconciled?.items.find((item) => item.key === 'pocket_roshan')).toMatchObject({
      available: false,
      availabilityStatus: 'service-unavailable',
    });
    expect(reconciled?.items.find((item) => item.key === 'flying_courier')).toMatchObject({
      available: false,
      availabilityStatus: 'service-unavailable',
    });
    expect(reconciled?.items.find((item) => item.key === 'whisper_of_the_dread')).toMatchObject({
      available: false,
      availabilityStatus: 'neutral-removed',
      isNeutral: true,
      neutralTier: 0,
      removedInPatch: '7.41',
      neutralRemovedInPatch: '7.41',
    });
    expect(reconciled?.meta.counts.items).toBe(0);
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) as string) as { db: DotaDatabase };
    expect(cached.db.items.every((item) => !item.available)).toBe(true);
  });

  it('resolves the published JSON path for localhost and GitHub Pages sub-paths', () => {
    expect(publishedDataUrl()).toBe('http://localhost/data/dota-db.json');

    vi.stubGlobal('document', { baseURI: 'https://octocat.github.io/dota-random/' });
    expect(publishedDataUrl()).toBe('https://octocat.github.io/dota-random/data/dota-db.json');
    expect(publishedDataUrl(true)).toMatch(/^https:\/\/octocat\.github\.io\/dota-random\/data\/dota-db\.json\?t=\d+$/);

    vi.stubGlobal('document', { baseURI: 'https://dota-random.example.com/' });
    expect(publishedDataUrl()).toBe('https://dota-random.example.com/data/dota-db.json');
  });
});

describe('data store (static snapshot + LocalStorage cache)', () => {
  it('loads the published snapshot, caches it and reports live data', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse(db));
    vi.stubGlobal('fetch', fetchMock);

    await useDataStore.getState().load();
    const state = useDataStore.getState();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost/data/dota-db.json');
    expect(state.db?.meta.version).toMatch(new RegExp(`^${db.meta.version}(?:-patchstatus1)?$`));
    expect(state.db?.meta.source).toBe('live');
    expect(state.fromCache).toBe(false);
    expect(state.hydrated).toBe(true);
    expect(state.error).toBeNull();

    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) as string) as { cachedAt: number; db: DotaDatabase };
    expect(typeof cached.cachedAt).toBe('number');
    expect(cached.db.meta.version).toMatch(new RegExp(`^${db.meta.version}(?:-patchstatus1)?$`));
  });

  it('does not request the snapshot twice for concurrent or repeated load calls', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(db));
    vi.stubGlobal('fetch', fetchMock);

    await Promise.all([useDataStore.getState().load(), useDataStore.getState().load()]);
    await useDataStore.getState().load();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to the LocalStorage cache when the published snapshot is unreachable', async () => {
    const cachedDb = withVersion('cached-version');
    localStorage.setItem(CACHE_KEY, JSON.stringify({ cachedAt: Date.now(), db: cachedDb }));
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));

    await useDataStore.getState().load();
    const state = useDataStore.getState();
    expect(state.db?.meta.version).toBe('cached-version');
    expect(state.db?.meta.source).toBe('cache');
    expect(state.fromCache).toBe(true);
    expect(state.hydrated).toBe(true);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('reports load-failed when neither the snapshot nor a cache is available, and recovers on retry', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(jsonResponse(db));
    vi.stubGlobal('fetch', fetchMock);

    await useDataStore.getState().load();
    expect(useDataStore.getState().db).toBeNull();
    expect(useDataStore.getState().error).toBe('load-failed');
    expect(useDataStore.getState().hydrated).toBe(true);

    // The boot gate calls load() again once hydrated without a database.
    await useDataStore.getState().load();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(useDataStore.getState().db?.meta.version).toMatch(new RegExp(`^${db.meta.version}(?:-patchstatus1)?$`));
    expect(useDataStore.getState().error).toBeNull();
  });

  it('rejects HTTP errors and malformed payloads without overwriting a valid cache', async () => {
    const cachedDb = withVersion('cached-version');
    localStorage.setItem(CACHE_KEY, JSON.stringify({ cachedAt: Date.now(), db: cachedDb }));
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ nope: true }, false, 404)));

    await useDataStore.getState().load();
    const state = useDataStore.getState();
    expect(state.db?.meta.version).toBe('cached-version');
    expect(state.fromCache).toBe(true);
    expect(state.error).toBeNull();

    // A malformed payload with no cache must fail cleanly.
    localStorage.clear();
    resetStore();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ items: [], heroes: [] })));
    await useDataStore.getState().load();
    expect(useDataStore.getState().error).toBe('load-failed');
    expect(localStorage.getItem(CACHE_KEY)).toBeNull();
  });

  it('refresh() bypasses the HTTP cache and detects whether the published version changed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(db)));
    await useDataStore.getState().load();

    const requests: string[] = [];
    const newer = withVersion('newer-version');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return jsonResponse(newer);
    });
    vi.stubGlobal('fetch', fetchMock);

    const changed = await useDataStore.getState().refresh();
    expect(changed).toEqual({ ok: true, changed: true });
    expect(requests[0]).toMatch(/^http:\/\/localhost\/data\/dota-db\.json\?t=\d+$/);
    expect(useDataStore.getState().db?.meta.version).toMatch(/^newer-version(?:-patchstatus1)?$/);
    expect(useDataStore.getState().syncing).toBe(false);

    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) as string) as { db: DotaDatabase };
    expect(cached.db.meta.version).toMatch(/^newer-version(?:-patchstatus1)?$/);

    // Same version on the next refresh → no changes, and the cache is updated.
    const same = await useDataStore.getState().refresh();
    expect(same).toEqual({ ok: true, changed: false });
  });

  it('refresh() keeps the current database and reports sync-failed on network errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(db)));
    await useDataStore.getState().load();

    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    const result = await useDataStore.getState().refresh();
    expect(result).toEqual({ ok: false, changed: false, error: 'sync-failed' });
    expect(useDataStore.getState().db?.meta.version).toMatch(new RegExp(`^${db.meta.version}(?:-patchstatus1)?$`));
    expect(useDataStore.getState().syncing).toBe(false);
  });
});
