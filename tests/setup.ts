/**
 * Vitest setup: browser-like globals needed by the client stores.
 * A tiny LocalStorage shim is installed when the runtime does not provide a
 * working one, so the persisted settings, favorites and history stores can be
 * imported in tests.
 */

class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

const memoryStorage = new MemoryStorage();

function hasWorkingLocalStorage(): boolean {
  try {
    if (typeof globalThis.localStorage === 'undefined') return false;
    const probe = '__dota_random_probe__';
    globalThis.localStorage.setItem(probe, '1');
    globalThis.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

if (!hasWorkingLocalStorage()) {
  // Node 22+ may expose a localStorage global behind --localstorage-file but
  // omit the browser Storage constructor. The tests spy on Storage.prototype,
  // so provide both the constructor and a matching instance in that runtime.
  if (typeof globalThis.Storage === 'undefined') {
    Object.defineProperty(globalThis, 'Storage', {
      value: MemoryStorage,
      configurable: true,
      writable: true,
    });
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: memoryStorage,
    configurable: true,
    writable: true,
  });
}
