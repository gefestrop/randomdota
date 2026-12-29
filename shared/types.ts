/** Shared contracts for the static Dota Random site and its build-time data sync. */

export type ItemCategory =
  | 'consumable'
  | 'component'
  | 'common'
  | 'rare'
  | 'epic'
  | 'artifact'
  | 'secret_shop'
  | 'neutral'
  | 'other';

export type ItemAvailabilityStatus = 'shop' | 'neutral' | 'removed' | 'neutral-removed' | 'service-unavailable';

export type HeroAttribute = 'str' | 'agi' | 'int' | 'all';
export type AttackType = 'Melee' | 'Ranged';
export type HeroRole =
  | 'Carry'
  | 'Escape'
  | 'Nuker'
  | 'Initiator'
  | 'Durable'
  | 'Disabler'
  | 'Pusher'
  | 'Support';

export interface ItemAttribute {
  key: string;
  value: string;
  display?: string;
}

export interface Item {
  key: string;
  id: number;
  name: string;
  nameRu: string;
  nameEn: string;
  cost: number | null;
  category: ItemCategory;
  isNeutral: boolean;
  neutralTier: number;
  image: string | null;
  description: string;
  descriptionEn: string;
  lore: string;
  loreEn: string;
  notes: string[];
  notesEn: string[];
  components: string[];
  attribs: ItemAttribute[];
  behavior: string[];
  manaCost: number | false | null;
  cooldown: number | false | null;
  charges: number | false | null;
  /** Whether the item participates in user-facing generation pools. */
  available: boolean;
  /** Service / legacy record kept only for change tracking. */
  service: boolean;
  /** Why an item is not available for generation (if applicable). */
  unavailableReason?: string;
  /** Latest gameplay patch that removed this item entirely or from its neutral pool. */
  removedInPatch?: '7.41' | '7.42';
  /** Latest gameplay patch that cycled this item out of the neutral pool. */
  neutralRemovedInPatch?: '7.41' | '7.42';
  /** User-facing pool status; only `shop` and `neutral` participate in rolls. */
  availabilityStatus: ItemAvailabilityStatus;
}

export interface HeroStats {
  baseHealth: number;
  baseMana: number;
  baseArmor: number;
  baseAttackMin: number;
  baseAttackMax: number;
  moveSpeed: number;
  attackRange: number;
  str: number;
  agi: number;
  int: number;
  strGain: number;
  agiGain: number;
  intGain: number;
}

export interface Hero {
  key: string;
  id: number;
  name: string;
  nameEn: string;
  primaryAttr: HeroAttribute;
  attackType: AttackType;
  roles: HeroRole[];
  complexity: 1 | 2 | 3;
  image: string;
  icon: string;
  stats: HeroStats;
  available: boolean;
}

export interface SyncSourceStatus {
  id: string;
  label: string;
  url: string;
  ok: boolean;
  lastSuccessAt: string | null;
  lastError: string | null;
  latencyMs: number | null;
  records: number | null;
}

export interface EntityRef {
  key: string;
  id: number;
  name: string;
}

export interface SyncChanges {
  baseline: boolean;
  detectedAt: string;
  addedItems: EntityRef[];
  removedItems: EntityRef[];
  addedHeroes: EntityRef[];
  removedHeroes: EntityRef[];
}

export interface SyncLogEntry {
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  durationMs: number;
  versionBefore: string | null;
  versionAfter: string;
  addedItems: number;
  removedItems: number;
  addedHeroes: number;
  removedHeroes: number;
  error?: string;
}

export interface DataCounts {
  items: number;
  heroes: number;
  regularItems: number;
  neutralItems: number;
  itemsInPool: number;
  heroesInPool: number;
  localizedItems: number;
}

export interface DotaMeta {
  schemaVersion: number;
  version: string;
  generatedAt: string;
  lastSyncAt: string;
  lastAttemptAt: string;
  nextSyncAt: string;
  syncIntervalMs: number;
  lastSyncOk: boolean;
  lastError: string | null;
  counts: DataCounts;
  sources: SyncSourceStatus[];
  changes: SyncChanges;
  syncHistory: SyncLogEntry[];
  source: 'live' | 'cache';
}

export interface DotaDatabase {
  meta: DotaMeta;
  items: Item[];
  heroes: Hero[];
}

export interface SyncResponse {
  success: boolean;
  meta: DotaMeta;
}

export interface HealthResponse {
  ok: boolean;
  version: string;
  lastSyncAt: string;
  lastSyncOk: boolean;
  counts: DataCounts;
}

/* ----------------------------- User domain ----------------------------- */

export type FavoriteType = 'item' | 'hero' | 'build' | 'challenge';

export interface ItemLite {
  key: string;
  id: number;
  nameEn: string;
  nameRu: string;
  image: string | null;
  cost: number | null;
  category: ItemCategory;
  isNeutral: boolean;
  neutralTier: number;
}

export interface HeroLite {
  id: number;
  key: string;
  nameEn: string;
  image: string;
  icon: string;
  primaryAttr: HeroAttribute;
  attackType: AttackType;
  complexity: 1 | 2 | 3;
  roles: HeroRole[];
}

export interface BuildSnapshot {
  id: string;
  createdAt: number;
  hero: HeroLite;
  items: ItemLite[];
  neutral: ItemLite | null;
  totalCost: number;
  mode: BuildMode;
  modeLabel?: string;
}

export type BuildMode = 'free' | 'budget' | 'luxury' | 'same-category';

export type PriceMode = 'any' | 'cheap' | 'expensive';
export type ChallengeCategoryMode = 'any' | 'random' | ItemCategory;

export interface ChallengeConstraints {
  attribute: HeroAttribute | 'any';
  complexity: 0 | 1 | 2 | 3;
  priceMode: PriceMode;
  categoryMode: ChallengeCategoryMode;
  fullInventory: boolean;
  includeNeutral: boolean;
  strictUnique: boolean;
}

export interface ChallengeRule {
  id: string;
  labelRu: string;
  labelEn: string;
}

export interface ChallengeResult {
  id: string;
  createdAt: number;
  titleRu: string;
  titleEn: string;
  constraints: ChallengeConstraints;
  resolvedCategory: ItemCategory | null;
  difficulty: 'easy' | 'medium' | 'hard';
  hero: HeroLite;
  items: ItemLite[];
  neutral: ItemLite | null;
  totalCost: number;
  rules: ChallengeRule[];
}

export interface ItemFavoriteSnapshot {
  item: ItemLite;
}

export interface HeroFavoriteSnapshot {
  hero: HeroLite;
}

export interface BuildFavoriteSnapshot {
  build: BuildSnapshot;
}

export interface ChallengeFavoriteSnapshot {
  challenge: ChallengeResult;
}

export type FavoriteSnapshot =
  | ItemFavoriteSnapshot
  | HeroFavoriteSnapshot
  | BuildFavoriteSnapshot
  | ChallengeFavoriteSnapshot;

export interface FavoriteRecord {
  id: string;
  type: FavoriteType;
  refId: string;
  createdAt: number;
  snapshot: FavoriteSnapshot;
}

export interface ItemHistorySettings {
  count: number;
  category: ItemCategory | 'all';
  includeNeutral: boolean;
  noDuplicates: boolean;
}

export interface HeroHistorySettings {
  attribute: HeroAttribute | 'any';
  complexity: 0 | 1 | 2 | 3;
}

export interface BuildHistorySettings {
  attribute: HeroAttribute | 'any';
  complexity: 0 | 1 | 2 | 3;
  category: ItemCategory | 'all';
  mode: BuildMode;
  includeNeutral: boolean;
  requireBoots?: boolean;
}

export type HistoryPayload =
  | {
      mode: 'items';
      items: string[];
      neutral: string | null;
      pinned: string[];
      settings: ItemHistorySettings;
    }
  | {
      mode: 'hero';
      heroId: number;
      settings: HeroHistorySettings;
    }
  | {
      mode: 'build';
      heroId: number;
      items: string[];
      neutral: string | null;
      pinned: string[];
      settings: BuildHistorySettings;
    }
  | {
      mode: 'challenge';
      challenge: ChallengeResult;
    };

export interface HistoryEntry {
  id: string;
  createdAt: number;
  type: 'items' | 'hero' | 'build' | 'challenge';
  titleRu: string;
  titleEn: string;
  subtitleRu: string;
  subtitleEn: string;
  payload: HistoryPayload;
}

export type GeneratorMode = 'items' | 'hero' | 'build';

export const CATEGORY_KEYS: ItemCategory[] = [
  'consumable',
  'component',
  'common',
  'rare',
  'epic',
  'artifact',
  'secret_shop',
  'neutral',
  'other',
];

export const BUILD_CATEGORIES: ItemCategory[] = [
  'common',
  'rare',
  'epic',
  'artifact',
  'secret_shop',
  'consumable',
];

export const PRICE_CHEAP_MAX = 2500;
export const PRICE_EXPENSIVE_MIN = 4000;
