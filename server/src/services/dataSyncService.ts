import { promises as fs } from 'node:fs';
import path from 'node:path';
import type {
  DotaDatabase,
  DotaMeta,
  Item,
  Hero,
  SyncLogEntry,
  SyncResponse,
  SyncSourceStatus,
} from '../../../shared/types';
import seedDatabase from '../data/seed-db.json' with { type: 'json' };
import {
  buildMeta,
  computeChanges,
  computeVersion,
  hasChanges,
  mergeHeroes,
  mergeItems,
  type RawFeedHero,
  type RawFeedItem,
  type RawOdHero,
  type RawOdItem,
} from './merge';

export const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export const SOURCES = {
  dotaItems: {
    id: 'dota-items',
    label: 'Valve Data Feed · предметы',
    url: 'https://www.dota2.com/datafeed/itemlist?language=russian',
  },
  dotaHeroes: {
    id: 'dota-heroes',
    label: 'Valve Data Feed · герои',
    url: 'https://www.dota2.com/datafeed/herolist?language=russian',
  },
  openDotaItems: {
    id: 'opendota-items',
    label: 'OpenDota · constants/items',
    url: 'https://api.opendota.com/api/constants/items',
  },
  openDotaHeroes: {
    id: 'opendota-heroes',
    label: 'OpenDota · constants/heroes',
    url: 'https://api.opendota.com/api/constants/heroes',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

export interface DataSyncOptions {
  dataDir: string;
  syncIntervalMs?: number;
  fetchImpl?: typeof fetch;
  retryDelayMs?: number;
  requestTimeoutMs?: number;
  logger?: Pick<Console, 'info' | 'warn' | 'error'>;
  autoStartTimer?: boolean;
}

interface FeedPayload<T> {
  result?: { data?: T };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function isDotaDatabase(value: unknown): value is DotaDatabase {
  if (!value || typeof value !== 'object') return false;
  const db = value as Partial<DotaDatabase>;
  return Boolean(db.meta && Array.isArray(db.items) && Array.isArray(db.heroes) && db.items.length > 0 && db.heroes.length > 0);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cloneMeta(meta: DotaMeta): DotaMeta {
  return JSON.parse(JSON.stringify(meta)) as DotaMeta;
}

/**
 * Keeps the Dota 2 item/hero database in sync with Valve Data Feed and OpenDota.
 * The last successful database is kept on disk, so an API outage never breaks the app.
 */
export class DataSyncService {
  private readonly dataDir: string;
  private readonly dbFile: string;
  private readonly backupFile: string;
  private readonly syncIntervalMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly retryDelayMs: number;
  private readonly requestTimeoutMs: number;
  private readonly logger: Pick<Console, 'info' | 'warn' | 'error'>;
  private readonly autoStartTimer: boolean;

  private db: DotaDatabase | null = null;
  private syncing: Promise<SyncResponse> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private initialized = false;
  private stopped = false;

  constructor(options: DataSyncOptions) {
    this.dataDir = options.dataDir;
    this.dbFile = path.join(options.dataDir, 'dota-db.json');
    this.backupFile = path.join(options.dataDir, 'dota-db.backup.json');
    this.syncIntervalMs = options.syncIntervalMs ?? SYNC_INTERVAL_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.retryDelayMs = options.retryDelayMs ?? 700;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 20_000;
    this.logger = options.logger ?? console;
    this.autoStartTimer = options.autoStartTimer ?? true;
  }

  /** Loads cache from disk (or bundled seed) and starts the background schedule. */
  async start(): Promise<void> {
    await this.init();
    this.stopped = false;
    if (!this.autoStartTimer) return;
    const meta = this.requireDb().meta;
    const dueAt = Date.parse(meta.lastAttemptAt || meta.lastSyncAt || '0') + this.syncIntervalMs;
    if (!Number.isFinite(dueAt) || dueAt <= Date.now()) {
      void this.sync('schedule').catch(() => undefined);
    } else {
      this.scheduleAt(dueAt);
    }
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    await fs.mkdir(this.dataDir, { recursive: true });

    const main = await this.readDatabaseFile(this.dbFile);
    if (main) {
      this.db = main;
      this.initialized = true;
      return;
    }

    const backup = await this.readDatabaseFile(this.backupFile);
    if (backup) {
      this.logger.warn('[DataSync] Основная база повреждена, используется резервная копия.');
      this.db = backup;
      this.initialized = true;
      await this.persist();
      return;
    }

    const seed = seedDatabase as unknown as DotaDatabase;
    if (isDotaDatabase(seed)) {
      this.db = JSON.parse(JSON.stringify(seed)) as DotaDatabase;
      this.logger.info('[DataSync] Файл кэша не найден, загружена встроенная база.');
      this.initialized = true;
      await this.persist();
      return;
    }

    this.initialized = true;
    this.db = null;
  }

  private requireDb(): DotaDatabase {
    if (!this.db) {
      throw new Error('База Dota 2 ещё не загружена. Выполните синхронизацию.');
    }
    return this.db;
  }

  private async readDatabaseFile(file: string): Promise<DotaDatabase | null> {
    try {
      const raw = await fs.readFile(file, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      return isDotaDatabase(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private async persist(): Promise<void> {
    if (!this.db) return;
    await fs.mkdir(this.dataDir, { recursive: true });
    const tmpFile = `${this.dbFile}.tmp`;
    const payload = JSON.stringify(this.db);
    await fs.writeFile(tmpFile, payload, 'utf8');
    try {
      await fs.copyFile(this.dbFile, this.backupFile);
    } catch {
      // First write — there is no previous version yet.
    }
    await fs.rename(tmpFile, this.dbFile);
  }

  private scheduleAt(timestamp: number): void {
    if (this.stopped || !this.autoStartTimer) return;
    if (this.timer) clearTimeout(this.timer);
    const delay = Math.max(1000, Math.min(timestamp - Date.now(), 2_147_000_000));
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.sync('schedule')
        .catch(() => undefined)
        .finally(() => {
          if (this.stopped) return;
          const next = this.db ? Date.parse(this.db.meta.nextSyncAt) : NaN;
          if (Number.isFinite(next)) this.scheduleAt(next);
          else this.scheduleAt(Date.now() + this.syncIntervalMs);
        });
    }, delay);
    this.timer.unref?.();
  }

  /** Returns the current database (only items/heroes available for generation). */
  getPublicDatabase(): DotaDatabase {
    const db = this.requireDb();
    const items = db.items.filter((item) => item.available);
    const heroes = db.heroes.filter((hero) => hero.available);
    const meta = cloneMeta(db.meta);
    meta.nextSyncAt = new Date(Date.parse(meta.lastAttemptAt) + this.syncIntervalMs).toISOString();
    return { meta, items, heroes };
  }

  getItems(): Item[] {
    return this.requireDb().items.filter((item) => item.available);
  }

  getHeroes(): Hero[] {
    return this.requireDb().heroes.filter((hero) => hero.available);
  }

  getMeta(): DotaMeta {
    const db = this.requireDb();
    const meta = cloneMeta(db.meta);
    meta.nextSyncAt = new Date(Date.parse(meta.lastAttemptAt) + this.syncIntervalMs).toISOString();
    return meta;
  }

  isSyncing(): boolean {
    return this.syncing !== null;
  }

  /** Fetches fresh data from all sources. Concurrent calls share one request. */
  sync(_trigger: 'manual' | 'schedule' | 'startup' = 'manual'): Promise<SyncResponse> {
    if (this.syncing) return this.syncing;
    this.syncing = this.performSync().finally(() => {
      this.syncing = null;
    });
    return this.syncing;
  }

  private nextSourceStatuses(previous: SyncSourceStatus[] | undefined, now: string): Record<SourceKey, SyncSourceStatus> {
    const result = {} as Record<SourceKey, SyncSourceStatus>;
    (Object.keys(SOURCES) as SourceKey[]).forEach((key) => {
      const source = SOURCES[key];
      const prev = previous?.find((item) => item.id === source.id);
      result[key] = {
        id: source.id,
        label: source.label,
        url: source.url,
        ok: prev?.ok ?? false,
        lastSuccessAt: prev?.lastSuccessAt ?? null,
        lastError: prev?.lastError ?? null,
        latencyMs: prev?.latencyMs ?? null,
        records: prev?.records ?? null,
      };
    });
    void now;
    return result;
  }

  private async performSync(): Promise<SyncResponse> {
    await this.init();
    const startedAt = new Date().toISOString();
    const previousDb = this.db;
    const previousMeta = previousDb?.meta ?? null;
    const statuses = this.nextSourceStatuses(previousMeta?.sources, startedAt);
    const startedMs = Date.now();

    try {
      const [feedItemsRaw, feedHeroesRaw, odItemsRaw, odHeroesRaw] = await Promise.all([
        this.fetchSource<FeedPayload<{ itemabilities?: RawFeedItem[] }>>('dotaItems', statuses),
        this.fetchSource<FeedPayload<{ heroes?: RawFeedHero[] }>>('dotaHeroes', statuses),
        this.fetchSource<Record<string, RawOdItem>>('openDotaItems', statuses),
        this.fetchSource<Record<string, RawOdHero>>('openDotaHeroes', statuses),
      ]);

      const feedItems = feedItemsRaw?.result?.data?.itemabilities;
      const feedHeroes = feedHeroesRaw?.result?.data?.heroes;
      if (!Array.isArray(feedItems) || feedItems.length < 100) {
        throw new Error('Valve Data Feed вернул пустой список предметов');
      }
      if (!Array.isArray(feedHeroes) || feedHeroes.length < 50) {
        throw new Error('Valve Data Feed вернул пустой список героев');
      }
      if (!odItemsRaw || Object.keys(odItemsRaw).length < 100) {
        throw new Error('OpenDota вернула пустой список предметов');
      }
      if (!odHeroesRaw || Object.keys(odHeroesRaw).length < 50) {
        throw new Error('OpenDota вернула пустой список героев');
      }

      const { items, localizedItems } = mergeItems(feedItems, odItemsRaw);
      const heroes = mergeHeroes(feedHeroes, odHeroesRaw);
      const versionAfter = computeVersion(items, heroes);
      const finishedAt = new Date().toISOString();
      const durationMs = Date.now() - startedMs;
      const versionBefore = previousMeta?.version ?? null;

      const baseline = !previousDb;
      const freshChanges = computeChanges(previousDb?.items ?? [], previousDb?.heroes ?? [], items, heroes, baseline, finishedAt);
      const changes = hasChanges(freshChanges) || !previousMeta ? freshChanges : previousMeta.changes;
      const logEntry: SyncLogEntry = {
        startedAt,
        finishedAt,
        ok: true,
        durationMs,
        versionBefore,
        versionAfter,
        addedItems: freshChanges.addedItems.length,
        removedItems: freshChanges.removedItems.length,
        addedHeroes: freshChanges.addedHeroes.length,
        removedHeroes: freshChanges.removedHeroes.length,
      };

      const meta = buildMeta({
        version: versionAfter,
        previousMeta,
        items,
        heroes,
        localizedItems,
        now: finishedAt,
        lastSyncAt: finishedAt,
        lastAttemptAt: finishedAt,
        lastSyncOk: true,
        lastError: null,
        syncIntervalMs: this.syncIntervalMs,
        sources: Object.values(statuses),
        changes,
        syncHistory: [logEntry, ...(previousMeta?.syncHistory ?? [])],
        source: 'live',
      });

      this.db = { meta, items, heroes };
      await this.persist();
      this.logger.info(`[DataSync] База обновлена: ${items.filter((i) => i.available).length} предметов, ${heroes.length} героев, версия ${versionAfter}.`);
      return { success: true, meta };
    } catch (error) {
      const finishedAt = new Date().toISOString();
      const durationMs = Date.now() - startedMs;
      const message = errorMessage(error);
      this.logger.warn(`[DataSync] Синхронизация не удалась, используется сохранённая база: ${message}`);

      const fallbackItems = previousDb?.items ?? [];
      const fallbackHeroes = previousDb?.heroes ?? [];
      const version = previousMeta?.version ?? 'unavailable';
      const errorLog: SyncLogEntry = {
        startedAt,
        finishedAt,
        ok: false,
        durationMs,
        versionBefore: previousMeta?.version ?? null,
        versionAfter: version,
        addedItems: 0,
        removedItems: 0,
        addedHeroes: 0,
        removedHeroes: 0,
        error: message,
      };

      const sources = Object.values(statuses);
      const failures = sources.filter((s) => !s.ok && s.lastError).map((s) => s.lastError);
      const meta = buildMeta({
        version,
        previousMeta,
        items: fallbackItems,
        heroes: fallbackHeroes,
        localizedItems: previousMeta?.counts.localizedItems ?? 0,
        now: finishedAt,
        lastSyncAt: previousMeta?.lastSyncAt ?? finishedAt,
        lastAttemptAt: finishedAt,
        lastSyncOk: false,
        lastError: failures.length ? failures.join('; ') : message,
        syncIntervalMs: this.syncIntervalMs,
        sources,
        changes: previousMeta?.changes ?? {
          baseline: true,
          detectedAt: finishedAt,
          addedItems: [],
          removedItems: [],
          addedHeroes: [],
          removedHeroes: [],
        },
        syncHistory: [errorLog, ...(previousMeta?.syncHistory ?? [])],
        source: 'cache',
      });

      if (previousDb) {
        this.db = { meta, items: previousDb.items, heroes: previousDb.heroes };
        try {
          await this.persist();
        } catch (persistError) {
          this.logger.warn(`[DataSync] Не удалось сохранить метаданные: ${errorMessage(persistError)}`);
        }
      }

      return { success: false, meta };
    }
  }

  private async fetchSource<T>(key: SourceKey, statuses: Record<SourceKey, SyncSourceStatus>): Promise<T> {
    const source = SOURCES[key];
    const status = statuses[key];
    const attempts = 2;
    let lastError: unknown;
    const started = Date.now();

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
      try {
        const response = await this.fetchImpl(source.url, {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'DotaRandom/1.0 (data sync)',
          },
        });
        clearTimeout(timeout);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
        }
        const data = (await response.json()) as T;
        status.ok = true;
        status.lastSuccessAt = new Date().toISOString();
        status.lastError = null;
        status.latencyMs = Date.now() - started;
        status.records = this.countRecords(data);
        return data;
      } catch (error) {
        clearTimeout(timeout);
        lastError = error;
        if (attempt < attempts) await sleep(this.retryDelayMs);
      }
    }

    status.ok = false;
    status.latencyMs = Date.now() - started;
    status.lastError = `${source.label}: ${errorMessage(lastError)}`;
    throw new Error(status.lastError);
  }

  private countRecords(data: unknown): number | null {
    if (!data || typeof data !== 'object') return null;
    const maybeFeed = data as FeedPayload<{ itemabilities?: unknown[]; heroes?: unknown[] }>;
    const nested = maybeFeed.result?.data;
    if (nested) {
      if (Array.isArray(nested.itemabilities)) return nested.itemabilities.length;
      if (Array.isArray(nested.heroes)) return nested.heroes.length;
    }
    return Object.keys(data as Record<string, unknown>).length;
  }
}
