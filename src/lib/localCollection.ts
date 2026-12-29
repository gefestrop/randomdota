/**
 * LocalStorage-backed collections for user data (favorites and history).
 * Everything is stored client-side, so the app works on static hosting
 * (GitHub Pages) without any backend or IndexedDB dependency.
 */

export type CollectionName = 'favorites' | 'history';

const PREFIX = 'dota-random:collection:';
const VERSION = 'v1';

function storageKey(name: CollectionName): string {
  return `${PREFIX}${name}:${VERSION}`;
}

function storageAvailable(): boolean {
  return typeof localStorage !== 'undefined';
}

/** Reads a JSON array collection; returns an empty list on missing/corrupt data. */
export function readCollection<T>(name: CollectionName): T[] {
  if (!storageAvailable()) return [];
  try {
    const raw = localStorage.getItem(storageKey(name));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/** Persists the whole collection atomically. Storage errors (quota, private mode) are swallowed. */
export function writeCollection<T>(name: CollectionName, records: readonly T[]): void {
  if (!storageAvailable()) return;
  try {
    localStorage.setItem(storageKey(name), JSON.stringify(records));
  } catch {
    // Storage quota exceeded — the in-memory state stays usable for this session.
  }
}

/** Removes a collection from storage. */
export function clearCollectionStorage(name: CollectionName): void {
  if (!storageAvailable()) return;
  try {
    localStorage.removeItem(storageKey(name));
  } catch {
    // Ignore storage failures.
  }
}
