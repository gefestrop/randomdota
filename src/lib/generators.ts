import {
  BUILD_CATEGORIES,
  PRICE_CHEAP_MAX,
  PRICE_EXPENSIVE_MIN,
  type BuildMode,
  type ChallengeConstraints,
  type ChallengeResult,
  type ChallengeRule,
  type Hero,
  type HeroAttribute,
  type Item,
  type ItemCategory,
  type PriceMode,
} from '../../shared/types';
import { getT, translate } from './i18n';
import { makeId } from './entities';

/* ------------------------------- RNG utils ------------------------------- */

export type Rng = () => number;

export type GeneratorErrorCode = 'not-enough-items' | 'not-enough-heroes' | 'invalid-config' | 'all-pinned';

export class GeneratorError extends Error {
  code: GeneratorErrorCode;
  constructor(code: GeneratorErrorCode) {
    super(code);
    this.name = 'GeneratorError';
    this.code = code;
  }
}

export function randomInt(maxExclusive: number, rng: Rng = Math.random): number {
  if (maxExclusive <= 0) return 0;
  const value = Math.floor(rng() * maxExclusive);
  return Math.max(0, Math.min(maxExclusive - 1, value));
}

export function pickOne<T>(values: readonly T[], rng: Rng = Math.random): T | undefined {
  if (values.length === 0) return undefined;
  return values[randomInt(values.length, rng)];
}

export function shuffle<T>(values: readonly T[], rng: Rng = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

export function toGeneratorErrorCode(error: unknown): GeneratorErrorCode {
  return error instanceof GeneratorError ? error.code : 'invalid-config';
}

/* ------------------------------- Item pools ------------------------------- */

export interface ItemPoolFilter {
  category?: ItemCategory | 'all';
  excluded?: readonly string[];
  priceMode?: PriceMode;
  excludedBuildItems?: readonly string[];
}

export function getNeutralPool(items: readonly Item[], excluded: readonly string[] = []): Item[] {
  const excludedSet = new Set(excluded);
  return items.filter((item) => item.available && item.isNeutral && !excludedSet.has(item.key));
}

export function getRegularItemPool(
  items: readonly Item[],
  { category = 'all', excluded = [], priceMode = 'any' }: ItemPoolFilter = {},
): Item[] {
  const excludedSet = new Set(excluded);
  return items.filter((item) => {
    if (!item.available || item.isNeutral || item.category === 'neutral') return false;
    if (category !== 'all' && item.category !== category) return false;
    if (excludedSet.has(item.key)) return false;
    const cost = item.cost ?? 0;
    if (priceMode === 'cheap' && cost > PRICE_CHEAP_MAX) return false;
    if (priceMode === 'expensive' && cost < PRICE_EXPENSIVE_MIN) return false;
    return true;
  });
}

/** Full-build inventory excludes standalone components; those remain in the item catalog/generator. */
export function getBuildItemPool(
  items: readonly Item[],
  filter: ItemPoolFilter = {},
): Item[] {
  const { category = 'all', excludedBuildItems = [], ...rest } = filter;
  const pool = getRegularItemPool(items, rest);
  const excludedFromBuild = new Set([
    'ward_dispenser', 'ultimate_scepter_roshan', 'ultimate_scepter_2', 'ultimate_scepter', 'aghanims_shard', 'aghanims_shard_roshan',
    'boots_of_elves', 'arcane_boots', 'armlet', 'belt_of_strength', 'blade_of_alacrity', 'blades_of_attack', 'blink', 'blitz_knuckles',
    'royale_with_cheese', 'blood_grenade', 'boots', 'travel_boots', 'bottle', 'bracer', 'broadsword', 'buckler', 'caster_rapier',
    'chainmail', 'chasm_stone', 'cheese', 'circlet', 'clarity', 'claymore', 'cloak', 'crown', 'lesser_crit', 'dagon', 'dagon_4',
    'dagon_3', 'dagon_2', 'demon_edge', 'diadem', 'diffusal_blade', 'dragon_lance', 'ancient_janggo', 'dust', 'eagle', 'enchanted_mango',
    'energy_booster', 'echo_sabre', 'cyclone', 'faerie_fire', 'falcon_blade', 'fluffy_hat', 'force_staff', 'gauntlets', 'ghost', 'gloves',
    'great_famango', 'greater_famango', 'headdress', 'famango', 'flask', 'heavens_halberd', 'helm_of_iron_will', 'hyperstone', 'infused_raindrop',
    'branches', 'kaya', 'maelstrom', 'magic_stick', 'magic_wand', 'mantle', 'mekansm', 'meteor_hammer', 'mithril_hammer', 'lifesteal',
    'mystic_staff', 'null_talisman', 'oblivion_staff', 'ward_observer', 'ogre_axe', 'blight_stone', 'orb_of_frost', 'orb_of_venom', 'orchid',
    'pavise', 'pers', 'phase_boots', 'phylactery', 'platemail', 'point_booster', 'quarterstaff', 'quelling_blade', 'reaver', 'refresher_shard',
    'ring_of_basilius', 'ring_of_health', 'ring_of_protection', 'ring_of_regen', 'ring_of_tarrasque', 'robe', 'rod_of_atos', 'relic', 'sobi_mask',
    'sange', 'ward_sentry', 'shadow_amulet', 'invis_sword', 'shawl', 'basher', 'slippers', 'smoke_of_deceit', 'soul_booster', 'soul_ring',
    'specialists_array', 'splintmail', 'staff_of_wizardry', 'stout_shield', 'talisman_of_evasion', 'tango', 'tpscroll', 'tango_single',
    'tiara_of_selemene', 'tome_of_knowledge', 'trident', 'ultimate_orb', 'urn_of_shadows', 'vanguard', 'veil_of_discord', 'vitality_booster',
    'vladmir', 'void_stone', 'voodoo_mask', 'wind_lace', 'witch_blade', 'wizard_hat', 'wraith_band', 'wraith_pact', 'yasha',
    ...excludedBuildItems,
  ]);
  return pool.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (item.category === 'component' && !isBootItem(item) && item.key !== 'bloodslinger') return false;
    if (excludedFromBuild.has(item.key)) return false;
    return true;
  });
}

/** Pool for the item generator: the "neutral" category picks from neutral artifacts. */
export function getItemPool(items: readonly Item[], filter: ItemPoolFilter = {}): Item[] {
  const category = filter.category ?? 'all';
  if (category === 'neutral') return getNeutralPool(items, filter.excluded);
  return getRegularItemPool(items, filter);
}

/* ---------------------------- Item generation ---------------------------- */

export interface GenerateItemsInput extends ItemPoolFilter {
  items: readonly Item[];
  count: number;
  neutralSlot?: boolean;
  noDuplicates?: boolean;
  pinned?: readonly string[];
  pinnedNeutral?: string | null;
  rng?: Rng;
}

export interface ItemsRoll {
  slots: string[];
  neutral: string | null;
  pinned: string[];
  poolSize: number;
  totalCost: number;
  category: ItemCategory | 'all';
}

export function sumItemsCost(items: readonly Item[], keys: readonly string[], neutral: string | null): number {
  const byKey = new Map(items.map((item) => [item.key, item]));
  let total = 0;
  for (const key of keys) total += byKey.get(key)?.cost ?? 0;
  if (neutral) total += byKey.get(neutral)?.cost ?? 0;
  return total;
}

export function generateItems(input: GenerateItemsInput): ItemsRoll {
  const {
    items,
    neutralSlot = false,
    noDuplicates = true,
    excluded = [],
    pinned = [],
    pinnedNeutral = null,
    rng = Math.random,
  } = input;
  const category = input.category ?? 'all';
  const count = Math.round(input.count);

  if (!Number.isFinite(count) || count < 1 || count > 6) throw new GeneratorError('invalid-config');

  const pool = getItemPool(items, { category, excluded });
  if (pool.length === 0) throw new GeneratorError('not-enough-items');

  const poolKeys = new Set(pool.map((item) => item.key));
  const validPins = unique(pinned)
    .filter((key) => poolKeys.has(key))
    .slice(0, count);

  if (validPins.length >= count) throw new GeneratorError('all-pinned');
  if (noDuplicates && pool.length < count) throw new GeneratorError('not-enough-items');

  const available = pool.filter((item) => !validPins.includes(item.key));
  const slots: string[] = [...validPins];
  const drawn = noDuplicates ? shuffle(available, rng) : [];
  while (slots.length < count) {
    if (noDuplicates) {
      const next = drawn.shift();
      if (!next) throw new GeneratorError('not-enough-items');
      slots.push(next.key);
    } else {
      const next = pickOne(pool, rng);
      if (!next) throw new GeneratorError('not-enough-items');
      slots.push(next.key);
    }
  }

  let neutral: string | null = null;
  if (neutralSlot) {
    const neutralPool = getNeutralPool(items, excluded);
    const keepPinnedNeutral = pinnedNeutral && neutralPool.some((item) => item.key === pinnedNeutral) ? pinnedNeutral : null;
    neutral = keepPinnedNeutral ?? pickOne(neutralPool, rng)?.key ?? null;
  }

  return {
    slots,
    neutral,
    pinned: validPins,
    poolSize: pool.length,
    totalCost: sumItemsCost(items, slots, neutral),
    category,
  };
}

export interface RerollItemSlotInput extends GenerateItemsInput {
  slots: readonly string[];
  neutral: string | null;
  index: number;
}

export function rerollItemSlot(input: RerollItemSlotInput): ItemsRoll {
  const {
    items,
    neutralSlot = false,
    noDuplicates = true,
    excluded = [],
    pinned = [],
    rng = Math.random,
    index,
  } = input;
  const category = input.category ?? 'all';
  const slots = [...input.slots];

  if (!Number.isInteger(index) || index < 0 || index >= slots.length) throw new GeneratorError('invalid-config');
  const current = slots[index];
  if (pinned.includes(current)) throw new GeneratorError('all-pinned');

  const pool = getItemPool(items, { category, excluded });
  const poolKeys = new Set(pool.map((item) => item.key));
  const takenByOthers = new Set(slots.filter((_, slotIndex) => slotIndex !== index));

  let candidates = pool.filter((item) => {
    if (item.key === current) return false;
    if (noDuplicates && takenByOthers.has(item.key)) return false;
    return true;
  });

  if (candidates.length === 0) {
    if (noDuplicates) throw new GeneratorError('not-enough-items');
    // The pool only has the current item (all others are used elsewhere and duplicates are allowed).
    candidates = pool.filter((item) => item.key === current);
    if (candidates.length === 0) throw new GeneratorError('not-enough-items');
  }

  const next = pickOne(candidates, rng);
  if (!next) throw new GeneratorError('not-enough-items');
  slots[index] = next.key;

  let neutral = input.neutral;
  if (neutralSlot && (!neutral || !items.some((item) => item.key === neutral && item.available && item.isNeutral))) {
    neutral = pickOne(getNeutralPool(items, excluded), rng)?.key ?? null;
  }
  if (!neutralSlot) neutral = null;

  return {
    slots,
    neutral,
    pinned: unique(pinned).filter((key) => poolKeys.has(key)),
    poolSize: pool.length,
    totalCost: sumItemsCost(items, slots, neutral),
    category,
  };
}

export function rerollNeutralSlot(
  items: readonly Item[],
  excluded: readonly string[],
  current: string | null,
  rng: Rng = Math.random,
): string | null {
  const pool = getNeutralPool(items, excluded);
  if (pool.length === 0) return null;
  const candidates = pool.filter((item) => item.key !== current);
  return pickOne(candidates.length > 0 ? candidates : pool, rng)?.key ?? null;
}

/* ---------------------------- Hero generation ---------------------------- */

export interface HeroFilter {
  attribute?: HeroAttribute | 'any';
  complexity?: 0 | 1 | 2 | 3;
  excluded?: readonly string[];
}

export function getHeroPool(
  heroes: readonly Hero[],
  { attribute = 'any', complexity = 0, excluded = [] }: HeroFilter = {},
): Hero[] {
  const excludedSet = new Set(excluded);
  return heroes.filter((hero) => {
    if (!hero.available) return false;
    if (excludedSet.has(hero.key)) return false;
    if (attribute !== 'any' && hero.primaryAttr !== attribute) return false;
    if (complexity !== 0 && hero.complexity !== complexity) return false;
    return true;
  });
}

export interface RollHeroInput extends HeroFilter {
  heroes: readonly Hero[];
  currentHeroId?: number | null;
  rng?: Rng;
}

export function rollHero({ heroes, currentHeroId = null, rng = Math.random, ...filter }: RollHeroInput): Hero {
  const pool = getHeroPool(heroes, filter);
  if (pool.length === 0) throw new GeneratorError('not-enough-heroes');
  const candidates = currentHeroId !== null && pool.length > 1 ? pool.filter((hero) => hero.id !== currentHeroId) : pool;
  const picked = pickOne(candidates.length > 0 ? candidates : pool, rng);
  if (!picked) throw new GeneratorError('not-enough-heroes');
  return picked;
}

/* ---------------------------- Build generation --------------------------- */

export interface GenerateBuildInput {
  items: readonly Item[];
  heroes: readonly Hero[];
  mode?: BuildMode;
  attribute?: HeroAttribute | 'any';
  complexity?: 0 | 1 | 2 | 3;
  category?: ItemCategory | 'all';
  includeNeutral?: boolean;
  requireBoots?: boolean;
  excludedItems?: readonly string[];
  excludedBuildItems?: readonly string[];
  excludedHeroes?: readonly string[];
  pinnedHeroId?: number | null;
  pinnedItems?: readonly string[];
  pinnedNeutral?: string | null;
  previousItems?: readonly string[];
  previousNeutral?: string | null;
  lockedCategory?: ItemCategory | null;
  reroll?: boolean;
  rng?: Rng;
}

export interface BuildRoll {
  heroId: number;
  items: string[];
  neutral: string | null;
  pinnedItems: string[];
  pinnedNeutral: string | null;
  resolvedCategory: ItemCategory | null;
  totalCost: number;
  poolSize: number;
}

interface BuildContext {
  pool: Item[];
  bootPool: Item[];
  neutralPool: Item[];
  resolvedCategory: ItemCategory | null;
  pins: string[];
}

function resolveBuildContext(input: GenerateBuildInput): BuildContext {
  const {
    items,
    mode = 'free',
    category = 'all',
    excludedItems = [],
    pinnedItems = [],
    rng = Math.random,
  } = input;

  let priceMode: PriceMode = 'any';
  let poolCategory: ItemCategory | 'all' = category;
  let resolvedCategory: ItemCategory | null = null;

  if (mode === 'budget') {
    priceMode = 'cheap';
  } else if (mode === 'luxury') {
    priceMode = 'expensive';
  } else if (mode === 'same-category') {
    if (input.lockedCategory) {
      resolvedCategory = input.lockedCategory === 'component' ? null : input.lockedCategory;
    } else {
      const firstPinned = unique(pinnedItems)
        .map((key) => items.find((item) => item.key === key))
        .find((item): item is Item => Boolean(item && BUILD_CATEGORIES.includes(item.category)));
      if (firstPinned) {
        resolvedCategory = firstPinned.category;
      } else {
        const options = BUILD_CATEGORIES.filter(
          (cat) =>
            getBuildItemPool(items, {
              category: cat,
              excluded: excludedItems,
              excludedBuildItems: input.excludedBuildItems,
            }).length >= 6,
        );
        if (options.length === 0) throw new GeneratorError('invalid-config');
        resolvedCategory = pickOne(options, rng) ?? null;
      }
    }
    poolCategory = resolvedCategory ?? 'all';
  }

  const pool = getBuildItemPool(items, {
    category: poolCategory,
    excluded: excludedItems,
    priceMode,
    excludedBuildItems: input.excludedBuildItems,
  });
  const bootPool = pool.filter(isBootItem);
  const itemPool = input.requireBoots ? pool.filter((item) => !isBootItem(item)) : pool;
  const poolKeys = new Set(pool.map((item) => item.key));
  const pins = unique(pinnedItems)
    .filter((key) => poolKeys.has(key))
    .filter((key) => !input.requireBoots || !isBootItem(items.find((item) => item.key === key)!))
    .slice(0, 6);

  return {
    pool: itemPool,
    bootPool,
    neutralPool: getNeutralPool(items, excludedItems),
    resolvedCategory: mode === 'same-category' ? resolvedCategory : null,
    pins,
  };
}

export function isBootItem(item: Pick<Item, 'key' | 'nameEn'>): boolean {
  const identity = `${item.key} ${item.nameEn}`.toLowerCase();
  return /\bboots?\b|\bsabatons?\b/.test(identity) || identity.includes('boot_of_travel');
}

export function generateBuild(input: GenerateBuildInput): BuildRoll {
  const {
    heroes = [],
    attribute = 'any',
    complexity = 0,
    includeNeutral = true,
    requireBoots = false,
    excludedHeroes = [],
    pinnedHeroId = null,
    pinnedNeutral = null,
    previousItems = [],
    previousNeutral = null,
    reroll = false,
    rng = Math.random,
  } = input;

  const ctx = resolveBuildContext(input);
  if (ctx.pool.length < (requireBoots ? 5 : 6) || (requireBoots && ctx.bootPool.length === 0)) throw new GeneratorError('not-enough-items');

  // Hero: a pinned hero is kept as-is; otherwise roll within the filters.
  let hero: Hero | undefined;
  if (pinnedHeroId !== null && pinnedHeroId !== undefined) {
    hero = heroes.find((candidate) => candidate.id === pinnedHeroId && candidate.available);
  }
  if (!hero) {
    hero = rollHero({ heroes, attribute, complexity, excluded: excludedHeroes, rng });
  }

  const slots: (string | null)[] = Array.from({ length: 6 }, () => null);
  let remainingPins = [...ctx.pins];

  // The leftmost slot is reserved for a random boot whenever the option is on.
  // A pinned non-boot in slot zero cannot override that invariant.
  if (requireBoots) {
    const previousBoot = previousItems[0] ? ctx.bootPool.find((item) => item.key === previousItems[0]) : undefined;
    const requestedPinnedBoot = input.pinnedItems?.map((key) => ctx.bootPool.find((item) => item.key === key)).find(Boolean);
    const pinnedBoot = requestedPinnedBoot ?? (previousBoot && input.pinnedItems?.includes(previousBoot.key) ? previousBoot : undefined);
    const boot = pinnedBoot ?? (reroll && previousBoot && ctx.bootPool.length > 1
      ? pickOne(ctx.bootPool.filter((item) => item.key !== previousBoot.key), rng)
      : pickOne(ctx.bootPool, rng));
    if (!boot) throw new GeneratorError('not-enough-items');
    slots[0] = boot.key;
    remainingPins = remainingPins.filter((key) => key !== boot.key);
  }

  // Keep pinned items in their existing slots when rerolling.
  previousItems.slice(0, 6).forEach((key, slotIndex) => {
    if (slots[slotIndex] === null && remainingPins.includes(key)) {
      slots[slotIndex] = key;
      remainingPins = remainingPins.filter((pin) => pin !== key);
    }
  });
  for (const pin of remainingPins) {
    const free = slots.findIndex((slot, slotIndex) => slot === null && !(requireBoots && slotIndex === 0));
    if (free >= 0) slots[free] = pin;
  }

  const pinnedOnBoard = slots.filter((slot): slot is string => slot !== null);
  if (reroll && pinnedOnBoard.length >= 6) throw new GeneratorError('all-pinned');

  const used = new Set(pinnedOnBoard);
  const candidates = shuffle(
    ctx.pool.filter((item) => !used.has(item.key)),
    rng,
  );
  for (let slotIndex = 0; slotIndex < 6; slotIndex += 1) {
    if (slots[slotIndex] === null) {
      const next = candidates.shift();
      if (!next) throw new GeneratorError('not-enough-items');
      slots[slotIndex] = next.key;
    }
  }
  const chosenItems = slots as string[];

  let neutral: string | null = null;
  let pinnedNeutralOut: string | null = null;
  if (includeNeutral) {
    const neutralKeys = new Set(ctx.neutralPool.map((item) => item.key));
    if (pinnedNeutral && neutralKeys.has(pinnedNeutral)) {
      neutral = pinnedNeutral;
      pinnedNeutralOut = pinnedNeutral;
    } else {
      let neutralCandidates = ctx.neutralPool;
      if (reroll && previousNeutral && ctx.neutralPool.length > 1) {
        neutralCandidates = ctx.neutralPool.filter((item) => item.key !== previousNeutral);
      }
      neutral = pickOne(neutralCandidates.length > 0 ? neutralCandidates : ctx.neutralPool, rng)?.key ?? null;
    }
  }

  return {
    heroId: hero.id,
    items: chosenItems,
    neutral,
    pinnedItems: ctx.pins,
    pinnedNeutral: pinnedNeutralOut,
    resolvedCategory: ctx.resolvedCategory,
    totalCost: sumItemsCost(input.items, chosenItems, neutral),
    poolSize: ctx.pool.length,
  };
}

export interface RerollBuildItemInput extends GenerateBuildInput {
  build: BuildRoll;
  index: number;
}

export function rerollBuildItem(input: RerollBuildItemInput): BuildRoll {
  const { items, build, index, pinnedItems = [], includeNeutral = true, requireBoots = false, rng = Math.random } = input;
  const current = build.items[index];
  if (current === undefined) throw new GeneratorError('invalid-config');
  if (pinnedItems.includes(current)) throw new GeneratorError('all-pinned');
  if (requireBoots && index !== 0 && isBootItem(items.find((item) => item.key === current)!)) throw new GeneratorError('invalid-config');

  const ctx = resolveBuildContext({ ...input, lockedCategory: build.resolvedCategory });
  const takenByOthers = new Set(build.items.filter((_, slotIndex) => slotIndex !== index));
  const sourcePool = requireBoots && index === 0 ? ctx.bootPool : ctx.pool;
  const candidates = sourcePool.filter((item) => item.key !== current && !takenByOthers.has(item.key));
  if (candidates.length === 0) throw new GeneratorError('not-enough-items');

  const next = pickOne(candidates, rng);
  if (!next) throw new GeneratorError('not-enough-items');

  const nextItems = [...build.items];
  nextItems[index] = next.key;

  const neutral = includeNeutral ? build.neutral : null;
  const poolKeys = new Set(ctx.pool.map((item) => item.key));

  return {
    ...build,
    items: nextItems,
    neutral,
    pinnedItems: unique(pinnedItems).filter((key) => poolKeys.has(key)),
    totalCost: sumItemsCost(items, nextItems, neutral),
  };
}

export function rerollBuildNeutral(
  items: readonly Item[],
  excludedItems: readonly string[],
  current: string | null,
  rng: Rng = Math.random,
): string | null {
  const pool = getNeutralPool(items, excludedItems);
  if (pool.length === 0) return null;
  const candidates = pool.filter((item) => item.key !== current);
  return pickOne(candidates.length > 0 ? candidates : pool, rng)?.key ?? null;
}

/* ------------------------------ Challenges ------------------------------- */

export const DEFAULT_CHALLENGE_CONSTRAINTS: ChallengeConstraints = {
  attribute: 'any',
  complexity: 0,
  priceMode: 'any',
  categoryMode: 'any',
  fullInventory: true,
  includeNeutral: true,
  strictUnique: true,
};

export type ChallengePresetId = 'random' | 'cheap' | 'expensive' | 'category' | 'noNeutral' | 'short';

export interface ChallengePreset {
  id: ChallengePresetId;
  titleKey:
    | 'challenges.preset.random'
    | 'challenges.preset.cheap'
    | 'challenges.preset.expensive'
    | 'challenges.preset.category'
    | 'challenges.preset.noNeutral'
    | 'challenges.preset.short';
  descKey:
    | 'challenges.preset.randomDesc'
    | 'challenges.preset.cheapDesc'
    | 'challenges.preset.expensiveDesc'
    | 'challenges.preset.categoryDesc'
    | 'challenges.preset.noNeutralDesc'
    | 'challenges.preset.shortDesc';
  constraints: ChallengeConstraints;
}

export const CHALLENGE_PRESETS: ChallengePreset[] = [
  {
    id: 'random',
    titleKey: 'challenges.preset.random',
    descKey: 'challenges.preset.randomDesc',
    constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS },
  },
  {
    id: 'cheap',
    titleKey: 'challenges.preset.cheap',
    descKey: 'challenges.preset.cheapDesc',
    constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, priceMode: 'cheap' },
  },
  {
    id: 'expensive',
    titleKey: 'challenges.preset.expensive',
    descKey: 'challenges.preset.expensiveDesc',
    constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, priceMode: 'expensive' },
  },
  {
    id: 'category',
    titleKey: 'challenges.preset.category',
    descKey: 'challenges.preset.categoryDesc',
    constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, categoryMode: 'random' },
  },
  {
    id: 'noNeutral',
    titleKey: 'challenges.preset.noNeutral',
    descKey: 'challenges.preset.noNeutralDesc',
    constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, includeNeutral: false },
  },
  {
    id: 'short',
    titleKey: 'challenges.preset.short',
    descKey: 'challenges.preset.shortDesc',
    constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, fullInventory: false, attribute: 'str' },
  },
];

/** Builds a fresh random but always solvable rule set for the "random challenge" button. */
export function randomChallengeConstraints(rng: Rng = Math.random): ChallengeConstraints {
  const priceMode = pickOne<PriceMode>(['any', 'any', 'cheap', 'expensive'], rng) ?? 'any';
  const categoryMode: ChallengeConstraints['categoryMode'] =
    rng() < 0.65 ? 'any' : rng() < 0.6 ? 'random' : (pickOne(BUILD_CATEGORIES, rng) ?? 'any');
  const fullInventory = rng() < 0.8;
  const includeNeutral = rng() < 0.8;
  const attribute: ChallengeConstraints['attribute'] = rng() < 0.7 ? 'any' : (pickOne<HeroAttribute>(['str', 'agi', 'int', 'all'], rng) ?? 'any');
  const complexity: ChallengeConstraints['complexity'] = rng() < 0.75 ? 0 : (pickOne<1 | 2 | 3>([1, 2, 3], rng) ?? 0);
  return {
    attribute,
    complexity,
    priceMode,
    categoryMode,
    fullInventory,
    includeNeutral,
    strictUnique: true,
  };
}

export function constraintsEqual(a: ChallengeConstraints, b: ChallengeConstraints): boolean {
  return (
    a.attribute === b.attribute &&
    a.complexity === b.complexity &&
    a.priceMode === b.priceMode &&
    a.categoryMode === b.categoryMode &&
    a.fullInventory === b.fullInventory &&
    a.includeNeutral === b.includeNeutral &&
    a.strictUnique === b.strictUnique
  );
}

function langText(language: 'ru' | 'en', key: Parameters<ReturnType<typeof getT>>[0], vars?: Record<string, string | number>): string {
  return translate(language, key, vars);
}

function categoryLabel(language: 'ru' | 'en', category: ItemCategory): string {
  return translate(language, `cat.${category}` as Parameters<ReturnType<typeof getT>>[0]);
}

export function buildChallengeRules(
  constraints: ChallengeConstraints,
  resolvedCategory: ItemCategory | null,
): ChallengeRule[] {
  const rules: ChallengeRule[] = [];
  const push = (id: string, key: string, vars?: Record<string, string | number>) => {
    rules.push({
      id,
      labelRu: langText('ru', key as Parameters<ReturnType<typeof getT>>[0], vars),
      labelEn: langText('en', key as Parameters<ReturnType<typeof getT>>[0], vars),
    });
  };

  if (constraints.priceMode === 'cheap') push('price-cheap', 'challenges.ruleCheap');
  if (constraints.priceMode === 'expensive') push('price-expensive', 'challenges.ruleExpensive');

  if (constraints.categoryMode === 'random' && resolvedCategory) {
    push('category-random', 'challenges.ruleRandomCategory', {
      category: categoryLabel('ru', resolvedCategory),
    });
    // Localize the English variant separately because the category name differs per language.
    rules[rules.length - 1].labelEn = langText('en', 'challenges.ruleRandomCategory', {
      category: categoryLabel('en', resolvedCategory),
    });
  } else if (constraints.categoryMode !== 'any' && constraints.categoryMode !== 'random') {
    push('category', 'challenges.ruleCategory', { category: categoryLabel('ru', constraints.categoryMode) });
    rules[rules.length - 1].labelEn = langText('en', 'challenges.ruleCategory', {
      category: categoryLabel('en', constraints.categoryMode),
    });
  }

  if (constraints.fullInventory) push('full', 'challenges.ruleFull');
  else push('short', 'challenges.ruleShort');

  if (constraints.includeNeutral) push('neutral', 'challenges.ruleNeutral');
  else push('no-neutral', 'challenges.ruleNoNeutral');

  if (constraints.strictUnique) push('unique', 'challenges.ruleUnique');
  else push('duplicates', 'challenges.ruleDuplicates');

  if (constraints.attribute !== 'any') {
    const attrKey = `attr.${constraints.attribute}` as Parameters<ReturnType<typeof getT>>[0];
    push('attribute', 'challenges.ruleAttribute', { attr: translate('ru', attrKey) });
    rules[rules.length - 1].labelEn = langText('en', 'challenges.ruleAttribute', { attr: translate('en', attrKey) });
  }
  if (constraints.complexity !== 0) {
    const complexityKey = `complexity.${constraints.complexity}` as Parameters<ReturnType<typeof getT>>[0];
    push('complexity', 'challenges.ruleComplexity', { complexity: translate('ru', complexityKey) });
    rules[rules.length - 1].labelEn = langText('en', 'challenges.ruleComplexity', {
      complexity: translate('en', complexityKey),
    });
  }
  return rules;
}

export function challengeTitleKey(constraints: ChallengeConstraints): string {
  if (constraints.priceMode === 'expensive') return 'challenges.titleLuxury';
  if (constraints.priceMode === 'cheap') return 'challenges.titleBudget';
  if (constraints.categoryMode !== 'any') return 'challenges.titleCategory';
  if (!constraints.fullInventory) return 'challenges.titleShort';
  const isDefault =
    constraints.attribute === 'any' &&
    constraints.complexity === 0 &&
    constraints.includeNeutral === true &&
    constraints.strictUnique === true;
  return isDefault ? 'challenges.titleFull' : 'challenges.titleCustom';
}

export function challengeDifficulty(constraints: ChallengeConstraints): ChallengeResult['difficulty'] {
  let points = 0;
  if (constraints.priceMode === 'expensive') points += 2;
  else if (constraints.priceMode === 'cheap') points += 1;
  if (constraints.categoryMode !== 'any') points += 1;
  if (!constraints.fullInventory) points += 1;
  if (constraints.complexity === 3) points += 1;
  if (constraints.attribute !== 'any' && constraints.complexity !== 0) points += 1;
  if (points >= 4) return 'hard';
  if (points >= 2) return 'medium';
  return 'easy';
}

export interface GenerateChallengeInput {
  items: readonly Item[];
  heroes: readonly Hero[];
  constraints: ChallengeConstraints;
  excludedItems?: readonly string[];
  excludedHeroes?: readonly string[];
  rng?: Rng;
  now?: number;
  id?: string;
}

export function generateChallenge(input: GenerateChallengeInput): ChallengeResult {
  const { items, heroes, constraints, excludedItems = [], excludedHeroes = [], rng = Math.random } = input;

  const hero = rollHero({
    heroes,
    attribute: constraints.attribute,
    complexity: constraints.complexity,
    excluded: excludedHeroes,
    rng,
  });

  const count = constraints.fullInventory ? 6 : 3 + randomInt(3, rng);
  const needs = constraints.strictUnique ? count : 1;

  let resolvedCategory: ItemCategory | null = null;
  let pool: Item[] = [];
  if (constraints.categoryMode === 'any') {
    pool = getRegularItemPool(items, { excluded: excludedItems, priceMode: constraints.priceMode });
  } else if (constraints.categoryMode === 'random') {
    const options = BUILD_CATEGORIES.filter(
      (category) =>
        getRegularItemPool(items, { category, excluded: excludedItems, priceMode: constraints.priceMode }).length >= needs,
    );
    if (options.length === 0) throw new GeneratorError('invalid-config');
    resolvedCategory = pickOne(options, rng) ?? null;
    if (!resolvedCategory) throw new GeneratorError('invalid-config');
    pool = getRegularItemPool(items, {
      category: resolvedCategory,
      excluded: excludedItems,
      priceMode: constraints.priceMode,
    });
  } else {
    resolvedCategory = constraints.categoryMode;
    pool = getRegularItemPool(items, {
      category: resolvedCategory,
      excluded: excludedItems,
      priceMode: constraints.priceMode,
    });
  }

  if (pool.length < needs) throw new GeneratorError('invalid-config');

  const ordered = shuffle(pool, rng);
  const chosen: Item[] = [];
  for (let index = 0; index < count; index += 1) {
    const next = constraints.strictUnique ? ordered[index] : ordered[index % ordered.length];
    if (!next) throw new GeneratorError('invalid-config');
    chosen.push(next);
  }

  let neutral: Item | null = null;
  if (constraints.includeNeutral) {
    neutral = pickOne(getNeutralPool(items, excludedItems), rng) ?? null;
  }

  const totalCost = chosen.reduce((sum, item) => sum + (item.cost ?? 0), 0) + (neutral?.cost ?? 0);
  const rules = buildChallengeRules(constraints, resolvedCategory);
  const titleKey = challengeTitleKey(constraints);
  const now = input.now ?? Date.now();

  return {
    id: input.id ?? makeId('challenge'),
    createdAt: now,
    titleRu: translate('ru', titleKey as Parameters<ReturnType<typeof getT>>[0]),
    titleEn: translate('en', titleKey as Parameters<ReturnType<typeof getT>>[0]),
    constraints: { ...constraints },
    resolvedCategory,
    difficulty: challengeDifficulty(constraints),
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
    items: chosen.map((item) => ({
      key: item.key,
      id: item.id,
      nameEn: item.nameEn,
      nameRu: item.nameRu,
      image: item.image,
      cost: item.cost,
      category: item.category,
      isNeutral: item.isNeutral,
      neutralTier: item.neutralTier,
    })),
    neutral: neutral
      ? {
          key: neutral.key,
          id: neutral.id,
          nameEn: neutral.nameEn,
          nameRu: neutral.nameRu,
          image: neutral.image,
          cost: neutral.cost,
          category: neutral.category,
          isNeutral: neutral.isNeutral,
          neutralTier: neutral.neutralTier,
        }
      : null,
    totalCost,
    rules,
  };
}
