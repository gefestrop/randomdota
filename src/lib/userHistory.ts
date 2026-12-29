import { create } from 'zustand';
import type { HistoryEntry } from '../../shared/types';
import { readCollection, writeCollection } from './localCollection';

const MAX_HISTORY = 80;

interface HistoryState {
  entries: HistoryEntry[];
  hydrated: boolean;
  hydrating: boolean;
  hydrate: () => Promise<void>;
  add: (entry: Omit<HistoryEntry, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => Promise<HistoryEntry>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
}

let hydratePromise: Promise<void> | null = null;
let historyCounter = 0;

function newHistoryId(): string {
  historyCounter += 1;
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `history-${Date.now()}-${historyCounter}-${random}`;
}

function sortEntries(entries: HistoryEntry[]): HistoryEntry[] {
  return [...entries].sort((a, b) => b.createdAt - a.createdAt);
}

function persist(entries: HistoryEntry[]): void {
  writeCollection('history', entries);
}

/**
 * Generation history (items, heroes, builds, challenges).
 * Persisted in LocalStorage under `dota-random:collection:history:v1` (last 80 entries).
 */
export const useHistoryStore = create<HistoryState>((set, get) => ({
  entries: [],
  hydrated: false,
  hydrating: false,
  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (hydratePromise) return hydratePromise;
    set({ hydrating: true });
    hydratePromise = Promise.resolve()
      .then(() => {
        const records = readCollection<HistoryEntry>('history');
        const existing = get().entries;
        const merged = new Map<string, HistoryEntry>();
        for (const entry of [...records, ...existing]) {
          if (!entry || typeof entry.id !== 'string') continue;
          const current = merged.get(entry.id);
          if (!current || entry.createdAt > current.createdAt) merged.set(entry.id, entry);
        }
        const next = sortEntries([...merged.values()]).slice(0, MAX_HISTORY);
        set({ entries: next, hydrated: true, hydrating: false });
        persist(next);
      })
      .catch(() => set({ hydrated: true, hydrating: false }))
      .finally(() => {
        hydratePromise = null;
      });
    return hydratePromise;
  },
  add: async (input) => {
    const entry: HistoryEntry = {
      ...input,
      id: input.id ?? newHistoryId(),
      createdAt: input.createdAt ?? Date.now(),
    };
    const next = sortEntries([entry, ...get().entries.filter((item) => item.id !== entry.id)]).slice(0, MAX_HISTORY);
    set({ entries: next });
    persist(next);
    return entry;
  },
  remove: async (id) => {
    const next = get().entries.filter((entry) => entry.id !== id);
    set({ entries: next });
    persist(next);
  },
  clear: async () => {
    set({ entries: [] });
    persist([]);
  },
}));
