import type { DotaDatabase } from '../../shared/types';

/**
 * Static data loader for GitHub Pages / any static hosting.
 *
 * The published database snapshot lives next to the app as `data/dota-db.json`
 * (copied from `server/src/data/seed-db.json` at build time, refreshed from the
 * live Valve / OpenDota feeds by `npm run sync`). No backend is required at runtime.
 */

const DATA_FILE = 'data/dota-db.json';
const REQUEST_TIMEOUT_MS = 15_000;

export class DataLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataLoadError';
  }
}

/** Validates that a parsed payload looks like a usable Dota Random database. */
export function isValidDatabase(value: unknown): value is DotaDatabase {
  if (!value || typeof value !== 'object') return false;
  const db = value as Partial<DotaDatabase>;
  return Boolean(
    db.meta &&
      typeof db.meta === 'object' &&
      typeof db.meta.version === 'string' &&
      db.meta.counts &&
      Array.isArray(db.meta.sources) &&
      db.meta.changes &&
      Array.isArray(db.items) &&
      db.items.length > 0 &&
      Array.isArray(db.heroes) &&
      db.heroes.length > 0,
  );
}

/**
 * Resolves the data file against the document base URL so the app keeps working
 * from a GitHub Pages project sub-path (e.g. `/dota-random/`) as well as locally.
 */
export function publishedDataUrl(bustCache = false): string {
  const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://localhost/';
  const url = new URL(DATA_FILE, base);
  if (bustCache) url.searchParams.set('t', String(Date.now()));
  return url.toString();
}

/** Fetches the published static database snapshot. */
export async function fetchPublishedDatabase(options: { bustCache?: boolean } = {}): Promise<DotaDatabase> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(publishedDataUrl(Boolean(options.bustCache)), {
      signal: controller.signal,
      cache: options.bustCache ? 'no-store' : 'default',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new DataLoadError(`Request failed with status ${response.status}`);
    }
    const parsed: unknown = await response.json();
    if (!isValidDatabase(parsed)) {
      throw new DataLoadError('Published database is malformed');
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}
