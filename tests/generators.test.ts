import { describe, expect, it } from 'vitest';
import seed from '../server/src/data/seed-db.json';
import type { ChallengeConstraints, DotaDatabase, Hero, Item } from '../shared/types';
import {
  CHALLENGE_PRESETS,
  DEFAULT_CHALLENGE_CONSTRAINTS,
  GeneratorError,
  buildChallengeRules,
  challengeDifficulty,
  constraintsEqual,
  generateBuild,
  getBuildItemPool,
  generateChallenge,
  generateItems,
  getHeroPool,
  getItemPool,
  getNeutralPool,
  getRegularItemPool,
  randomChallengeConstraints,
  rerollBuildItem,
  rerollBuildNeutral,
  rerollItemSlot,
  rerollNeutralSlot,
  rollHero,
  shuffle,
  sumItemsCost,
  toGeneratorErrorCode,
  type Rng,
} from '../src/lib/generators';
import { PRICE_CHEAP_MAX, PRICE_EXPENSIVE_MIN } from '../shared/types';

const db = seed as unknown as DotaDatabase;
const { items, heroes } = db;

/** Deterministic PRNG so failing rolls can be reproduced. */
function mulberry32(seedValue: number): Rng {
  let a = seedValue >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const itemByKey = new Map(items.map((item) => [item.key, item]));
const heroById = new Map(heroes.map((hero) => [hero.id, hero]));

/* ------------------------------ Synthetic pools ---------------------------- */

function makeItem(key: string, overrides: Partial<Item> = {}): Item {
  return {
    key,
    id: Math.abs(hashCode(key)) % 10_000,
    name: key,
    nameRu: key,
    nameEn: key,
    cost: 1000,
    category: 'component',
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
    available: true,
    service: false,
    availabilityStatus: 'shop',
    ...overrides,
  };
}

function hashCode(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return hash;
}

const tinyItems: Item[] = [
  makeItem('alpha', { cost: 100, category: 'component', id: 1 }),
  makeItem('beta', { cost: 200, category: 'common', id: 2 }),
  makeItem('gamma', { cost: 300, category: 'rare', id: 3 }),
  makeItem('delta', { cost: 400, category: 'epic', id: 4 }),
  makeItem('omega_neutral', { cost: 0, category: 'neutral', isNeutral: true, neutralTier: 2, id: 5 }),
  makeItem('sigma_neutral', { cost: 0, category: 'neutral', isNeutral: true, neutralTier: 3, id: 6 }),
  makeItem('disabled', { cost: 500, available: false, id: 7 }),
  makeItem('service', { cost: 500, available: false, service: true, id: 8 }),
];

/* --------------------------------- Helpers --------------------------------- */

function expectGeneratorError(fn: () => unknown, code: string): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(GeneratorError);
    expect((error as GeneratorError).code).toBe(code);
    return;
  }
  throw new Error(`Expected GeneratorError(${code}) but nothing was thrown`);
}

function allPools(itemsToCheck: readonly Item[]): { regular: Item[]; neutral: Item[] } {
  return {
    regular: itemsToCheck.filter((item) => item.available && !item.isNeutral && item.category !== 'neutral'),
    neutral: itemsToCheck.filter((item) => item.available && item.isNeutral),
  };
}

/* ---------------------------------- RNG ------------------------------------ */

describe('RNG utilities', () => {
  it('shuffle returns a permutation without mutating the input', () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = shuffle(source, mulberry32(7));
    expect(source).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...result].sort((a, b) => a - b)).toEqual(source);
    expect(shuffle(source, mulberry32(7))).toEqual(result);
  });

  it('maps generator errors to stable codes', () => {
    expect(toGeneratorErrorCode(new GeneratorError('all-pinned'))).toBe('all-pinned');
    expect(toGeneratorErrorCode(new GeneratorError('not-enough-items'))).toBe('not-enough-items');
    expect(toGeneratorErrorCode(new GeneratorError('not-enough-heroes'))).toBe('not-enough-heroes');
    expect(toGeneratorErrorCode(new Error('boom'))).toBe('invalid-config');
  });
});

/* --------------------------------- Pools ----------------------------------- */

describe('item pools (seed data)', () => {
  const { regular, neutral } = allPools(items);

  it('contains real available Dota items only', () => {
    expect(items.length).toBeGreaterThan(200);
    expect(heroes.length).toBeGreaterThan(120);
    expect(regular.length).toBeGreaterThan(150);
    expect(neutral.length).toBeGreaterThan(30);
    expect(items.every((item) => item.nameEn.length > 0 && item.key.length > 0)).toBe(true);
    expect(items.every((item) => item.available || item.service || item.unavailableReason === 'unavailable')).toBe(true);
    expect(items.filter((item) => item.available).some((item) => item.key.startsWith('recipe_'))).toBe(false);
    expect(new Set(items.map((item) => item.key)).size).toBe(items.length);
    expect(regular.every((item) => item.cost !== null && item.cost >= 0)).toBe(true);
    expect(regular.filter((item) => item.cost === 0).map((item) => item.key).sort()).toEqual([
      'famango',
      'great_famango',
      'greater_famango',
      'ward_observer',
    ]);
  });

  it('getRegularItemPool excludes neutrals, unavailable entries and excluded keys', () => {
    expect(getRegularItemPool(items).map((item) => item.key)).toEqual(regular.map((item) => item.key));

    const excluded = [regular[0].key, regular[1].key];
    const filtered = getRegularItemPool(items, { excluded });
    expect(filtered).toHaveLength(regular.length - 2);
    expect(filtered.some((item) => excluded.includes(item.key))).toBe(false);
    expect(filtered.every((item) => !item.isNeutral && item.available)).toBe(true);
  });

  it('filters by category and respects the price modes', () => {
    const components = getRegularItemPool(items, { category: 'component' });
    expect(components.length).toBeGreaterThan(10);
    expect(components.every((item) => item.category === 'component' && item.available && !item.isNeutral)).toBe(true);

    const cheap = getRegularItemPool(items, { priceMode: 'cheap' });
    expect(cheap.length).toBeGreaterThan(0);
    expect(cheap.every((item) => (item.cost ?? 0) <= PRICE_CHEAP_MAX)).toBe(true);

    const expensive = getRegularItemPool(items, { priceMode: 'expensive' });
    expect(expensive.length).toBeGreaterThan(0);
    expect(expensive.every((item) => (item.cost ?? 0) >= PRICE_EXPENSIVE_MIN)).toBe(true);

    const midPriced = regular.filter((item) => (item.cost ?? 0) > PRICE_CHEAP_MAX && (item.cost ?? 0) < PRICE_EXPENSIVE_MIN);
    expect(cheap.length + expensive.length + midPriced.length).toBe(regular.length);
  });

  it('getNeutralPool returns only available neutral artifacts', () => {
    expect(getNeutralPool(items).map((item) => item.key)).toEqual(neutral.map((item) => item.key));
    expect(neutral.every((item) => item.isNeutral && item.category === 'neutral' && item.neutralTier >= 1)).toBe(true);
    const excluded = neutral[0].key;
    expect(getNeutralPool(items, [excluded]).some((item) => item.key === excluded)).toBe(false);
  });

  it('getItemPool routes the "neutral" category to the neutral pool', () => {
    expect(getItemPool(items, { category: 'neutral' }).map((item) => item.key)).toEqual(neutral.map((item) => item.key));
    expect(getItemPool(items, { category: 'component' }).every((item) => item.category === 'component')).toBe(true);
    expect(getItemPool(items, { category: 'all' }).every((item) => !item.isNeutral)).toBe(true);
  });

  it('getHeroPool respects availability, attribute, complexity and exclusions', () => {
    expect(getHeroPool(heroes)).toHaveLength(heroes.filter((hero) => hero.available).length);

    const strength = getHeroPool(heroes, { attribute: 'str' });
    expect(strength.length).toBeGreaterThan(10);
    expect(strength.every((hero) => hero.primaryAttr === 'str')).toBe(true);

    const hard = getHeroPool(heroes, { complexity: 3 });
    expect(hard.length).toBeGreaterThan(0);
    expect(hard.every((hero) => hero.complexity === 3)).toBe(true);

    const combined = getHeroPool(heroes, { attribute: 'agi', complexity: 1 });
    expect(combined.every((hero) => hero.primaryAttr === 'agi' && hero.complexity === 1)).toBe(true);

    const excluded = [strength[0].key, strength[1].key];
    const withoutExcluded = getHeroPool(heroes, { attribute: 'str', excluded });
    expect(withoutExcluded).toHaveLength(strength.length - 2);
    expect(withoutExcluded.some((hero) => excluded.includes(hero.key))).toBe(false);
  });
});

/* ------------------------------ Item generator ----------------------------- */

describe('generateItems', () => {
  const { regular, neutral } = allPools(items);

  it('generates the requested number of unique available regular items', () => {
    for (let count = 1; count <= 6; count += 1) {
      const roll = generateItems({ items, count, rng: mulberry32(100 + count) });
      expect(roll.slots).toHaveLength(count);
      expect(new Set(roll.slots).size).toBe(count);
      expect(roll.neutral).toBeNull();
      expect(roll.poolSize).toBe(regular.length);
      expect(roll.slots.every((key) => regular.some((item) => item.key === key))).toBe(true);
      expect(roll.totalCost).toBe(sumItemsCost(items, roll.slots, null));
    }
  });

  it('supports a neutral slot that is respected by pinning and exclusion', () => {
    const pinnedNeutral = neutral[3].key;
    const roll = generateItems({ items, count: 6, neutralSlot: true, excluded: [neutral[0].key], pinnedNeutral, rng: mulberry32(5) });
    expect(roll.neutral).toBe(pinnedNeutral);
    expect(roll.slots).toHaveLength(6);
    expect(roll.slots).not.toContain(neutral[0].key);

    const randomNeutral = generateItems({ items, count: 3, neutralSlot: true, excluded: [neutral[0].key, neutral[1].key], rng: mulberry32(9) });
    expect(randomNeutral.neutral).not.toBeNull();
    expect(neutral.some((item) => item.key === randomNeutral.neutral)).toBe(true);
    expect([neutral[0].key, neutral[1].key]).not.toContain(randomNeutral.neutral);
    expect(randomNeutral.totalCost).toBe(sumItemsCost(items, randomNeutral.slots, randomNeutral.neutral));
  });

  it('never returns excluded items or items from another category', () => {
    const components = getRegularItemPool(items, { category: 'component' });
    const excluded = components.slice(0, 10).map((item) => item.key);
    const roll = generateItems({ items, count: 6, category: 'component', excluded, rng: mulberry32(42) });
    expect(roll.slots.every((key) => itemByKey.get(key)?.category === 'component')).toBe(true);
    expect(roll.slots.some((key) => excluded.includes(key))).toBe(false);
    expect(roll.poolSize).toBe(components.length - excluded.length);
  });

  it('keeps pinned items and fills the remaining slots', () => {
    const pinned = [regular[0].key, regular[1].key];
    const roll = generateItems({ items, count: 4, pinned, excluded: [regular[2].key], rng: mulberry32(11) });
    expect(roll.slots.slice(0, 2)).toEqual(pinned);
    expect(roll.pinned).toEqual(pinned);
    expect(new Set(roll.slots).size).toBe(4);
    expect(roll.slots).not.toContain(regular[2].key);

    // Pins that are excluded or outside the pool are silently dropped.
    const dropped = generateItems({
      items,
      count: 3,
      pinned: [regular[3].key, regular[4].key],
      excluded: [regular[3].key],
      category: 'rare',
      rng: mulberry32(12),
    });
    expect(dropped.pinned).toEqual(regular[4].key === dropped.pinned[0] ? [regular[4].key] : []);
    expect(dropped.slots).toHaveLength(3);
  });

  it('allows duplicates when noDuplicates is false (tiny pool)', () => {
    const roll = generateItems({ items: tinyItems, count: 6, noDuplicates: false, rng: () => 0 });
    expect(roll.slots).toEqual(['alpha', 'alpha', 'alpha', 'alpha', 'alpha', 'alpha']);
    expect(roll.poolSize).toBe(4);
  });

  it('maps invalid configurations to generator errors (tiny pool)', () => {
    expectGeneratorError(() => generateItems({ items: tinyItems, count: 0 }), 'invalid-config');
    expectGeneratorError(() => generateItems({ items: tinyItems, count: 7 }), 'invalid-config');
    expectGeneratorError(() => generateItems({ items: tinyItems, count: 5 }), 'not-enough-items');
    expectGeneratorError(() => generateItems({ items: tinyItems, count: 4, pinned: ['alpha', 'beta', 'gamma', 'delta'] }), 'all-pinned');
    expectGeneratorError(() => generateItems({ items: tinyItems, count: 2, category: 'artifact' }), 'not-enough-items');
    expectGeneratorError(() => generateItems({ items: tinyItems, count: 2, excluded: ['alpha', 'beta', 'gamma', 'delta'] }), 'not-enough-items');
    // Pins outside the pool do not count towards "all pinned".
    const roll = generateItems({ items: tinyItems, count: 2, pinned: ['disabled', 'service', 'missing'], rng: () => 0 });
    expect(roll.slots).toHaveLength(2);
    expect(roll.pinned).toEqual([]);
  });

  it('can pick the neutral-only pool as a category', () => {
    const roll = generateItems({ items, count: 3, category: 'neutral', rng: mulberry32(77) });
    expect(roll.slots).toHaveLength(3);
    expect(roll.slots.every((key) => itemByKey.get(key)?.isNeutral)).toBe(true);
    expect(roll.poolSize).toBe(neutral.length);
    expect(roll.neutral).toBeNull();
  });

  it('does not return the same full set on reroll (different seed)', () => {
    const first = generateItems({ items, count: 6, rng: mulberry32(1) });
    const second = generateItems({ items, count: 6, rng: mulberry32(2) });
    expect(second.slots).not.toEqual(first.slots);
  });
});

describe('rerollItemSlot / rerollNeutralSlot', () => {
  it('rerolls only the selected slot and never duplicates sibling items', () => {
    const base = generateItems({ items, count: 6, rng: mulberry32(21) });
    for (let index = 0; index < 6; index += 1) {
      const rerolled = rerollItemSlot({ items, count: 6, slots: base.slots, neutral: null, index, rng: mulberry32(1000 + index) });
      expect(rerolled.slots).toHaveLength(6);
      expect(new Set(rerolled.slots).size).toBe(6);
      base.slots.forEach((key, slotIndex) => {
        if (slotIndex !== index) expect(rerolled.slots[slotIndex]).toBe(key);
      });
      expect(rerolled.slots[index]).not.toBe(base.slots[index]);
      expect(rerolled.totalCost).toBe(sumItemsCost(items, rerolled.slots, null));
    }
  });

  it('rejects pinned slots and invalid indexes', () => {
    const base = generateItems({ items, count: 3, rng: mulberry32(22) });
    expectGeneratorError(
      () => rerollItemSlot({ items, count: 3, slots: base.slots, neutral: null, index: 1, pinned: [base.slots[1]] }),
      'all-pinned',
    );
    expectGeneratorError(() => rerollItemSlot({ items, count: 3, slots: base.slots, neutral: null, index: 3 }), 'invalid-config');
    expectGeneratorError(() => rerollItemSlot({ items, count: 3, slots: base.slots, neutral: null, index: -1 }), 'invalid-config');
    expectGeneratorError(() => rerollItemSlot({ items, count: 3, slots: base.slots, neutral: null, index: 0.5 }), 'invalid-config');
  });

  it('fills the neutral slot if it is missing and clears it when neutral slots are disabled', () => {
    const base = generateItems({ items, count: 3, rng: mulberry32(23) });
    const filled = rerollItemSlot({ items, count: 3, neutralSlot: true, slots: base.slots, neutral: null, index: 0, rng: mulberry32(24) });
    expect(filled.neutral).not.toBeNull();

    const keep = rerollItemSlot({
      items,
      count: 3,
      neutralSlot: true,
      slots: base.slots,
      neutral: filled.neutral,
      index: 0,
      rng: mulberry32(25),
    });
    expect(keep.neutral).toBe(filled.neutral);

    const cleared = rerollItemSlot({
      items,
      count: 3,
      neutralSlot: false,
      slots: base.slots,
      neutral: filled.neutral,
      index: 0,
      rng: mulberry32(26),
    });
    expect(cleared.neutral).toBeNull();
  });

  it('rerollNeutralSlot picks another available neutral and respects exclusions', () => {
    const neutral = getNeutralPool(items);
    const current = neutral[0].key;
    const excluded = neutral.slice(0, 5).map((item) => item.key);
    for (let seedValue = 0; seedValue < 20; seedValue += 1) {
      const next = rerollNeutralSlot(items, excluded, current, mulberry32(seedValue));
      expect(next).not.toBeNull();
      expect(next).not.toBe(current);
      expect(excluded).not.toContain(next);
    }
    expect(rerollNeutralSlot(items, items.filter((item) => item.isNeutral).map((item) => item.key), current, mulberry32(1))).toBeNull();
  });
});

/* ------------------------------ Hero generator ----------------------------- */

describe('rollHero', () => {
  it('returns a hero from the requested attribute and complexity pool', () => {
    for (let seedValue = 0; seedValue < 25; seedValue += 1) {
      const hero = rollHero({ heroes, attribute: 'int', complexity: 2, rng: mulberry32(seedValue) });
      expect(hero.primaryAttr).toBe('int');
      expect(hero.complexity).toBe(2);
      expect(hero.available).toBe(true);
    }
  });

  it('avoids the current hero when the pool has alternatives', () => {
    const pool = getHeroPool(heroes, { attribute: 'str' });
    const current = pool[0].id;
    for (let seedValue = 0; seedValue < 30; seedValue += 1) {
      const hero = rollHero({ heroes, attribute: 'str', currentHeroId: current, rng: mulberry32(seedValue) });
      expect(hero.id).not.toBe(current);
    }
  });

  it('never rolls excluded heroes and fails when the pool is empty', () => {
    const strength = getHeroPool(heroes, { attribute: 'str' });
    const excluded = strength.slice(0, strength.length - 1).map((hero) => hero.key);
    const hero = rollHero({ heroes, attribute: 'str', excluded, rng: mulberry32(3) });
    expect(hero.key).toBe(strength[strength.length - 1].key);

    expectGeneratorError(() => rollHero({ heroes, attribute: 'str', excluded: strength.map((item) => item.key) }), 'not-enough-heroes');
  });
});

/* ------------------------------ Build generator ---------------------------- */

describe('generateBuild', () => {
  it('produces a hero, six unique regular items, a neutral artifact and total cost', () => {
    const roll = generateBuild({ items, heroes, rng: mulberry32(31) });
    expect(roll.items).toHaveLength(6);
    expect(new Set(roll.items).size).toBe(6);
    expect(roll.items.every((key) => itemByKey.get(key)?.available && !itemByKey.get(key)?.isNeutral)).toBe(true);
    expect(roll.neutral).not.toBeNull();
    expect(itemByKey.get(roll.neutral as string)?.isNeutral).toBe(true);
    expect(heroById.get(roll.heroId)?.available).toBe(true);
    expect(roll.resolvedCategory).toBeNull();
    expect(roll.totalCost).toBe(sumItemsCost(items, roll.items, roll.neutral));
    expect(roll.poolSize).toBe(getBuildItemPool(items).length);
  });

  it('respects hero attribute, complexity and exclusions', () => {
    const roll = generateBuild({ items, heroes, attribute: 'agi', complexity: 1, rng: mulberry32(32) });
    const hero = heroById.get(roll.heroId);
    expect(hero?.primaryAttr).toBe('agi');
    expect(hero?.complexity).toBe(1);
  });

  it('reserves the leftmost slot for a boot when required, including on reroll and slot rerolls', () => {
    const roll = generateBuild({ items, heroes, requireBoots: true, rng: mulberry32(321) });
    expect(itemByKey.get(roll.items[0])?.nameEn.toLowerCase()).toMatch(/boots?|sabatons?/);
    expect(roll.items.slice(1).every((key) => !/boots?|sabatons?/i.test(itemByKey.get(key)?.nameEn ?? ''))).toBe(true);

    const rerolled = generateBuild({
      items,
      heroes,
      requireBoots: true,
      reroll: true,
      previousItems: roll.items,
      previousNeutral: roll.neutral,
      rng: mulberry32(322),
    });
    expect(itemByKey.get(rerolled.items[0])?.nameEn.toLowerCase()).toMatch(/boots?|sabatons?/);
    expect(rerolled.items.slice(1).every((key) => !/boots?|sabatons?/i.test(itemByKey.get(key)?.nameEn ?? ''))).toBe(true);

    const slotReroll = rerollBuildItem({ items, heroes, build: rerolled, index: 0, requireBoots: true, rng: mulberry32(323) });
    expect(itemByKey.get(slotReroll.items[0])?.nameEn.toLowerCase()).toMatch(/boots?|sabatons?/);
    const rerollOther = rerollBuildItem({ items, heroes, build: rerolled, index: 1, requireBoots: true, rng: mulberry32(324) });
    expect(itemByKey.get(rerollOther.items[0])?.nameEn.toLowerCase()).toMatch(/boots?|sabatons?/);
    expect(itemByKey.get(rerollOther.items[1])?.nameEn.toLowerCase()).not.toMatch(/boots?|sabatons?/);
  });

  it('keeps the required boot at slot zero even when non-boot pins are set', () => {
    const firstNonBoot = getRegularItemPool(items).find((item) => !/boots?|sabatons?/i.test(item.nameEn));
    expect(firstNonBoot).toBeDefined();
    const roll = generateBuild({ items, heroes, requireBoots: true, pinnedItems: [firstNonBoot!.key], rng: mulberry32(324) });
    expect(itemByKey.get(roll.items[0])?.nameEn.toLowerCase()).toMatch(/boots?|sabatons?/);
    expect(roll.items).toContain(firstNonBoot!.key);
  });

  it('respects excluded items, heroes, categories and the neutral switch', () => {
    const excludedItems = getRegularItemPool(items).slice(0, 15).map((item) => item.key);
    const excludedNeutral = getNeutralPool(items).slice(0, 5).map((item) => item.key);
    const excludedHeroes = getHeroPool(heroes, { attribute: 'str' }).map((hero) => hero.key);
    const roll = generateBuild({
      items,
      heroes,
      category: 'artifact',
      includeNeutral: false,
      excludedItems: [...excludedItems, ...excludedNeutral],
      excludedHeroes,
      rng: mulberry32(33),
    });
    expect(roll.neutral).toBeNull();
    expect(excludedHeroes).not.toContain(heroById.get(roll.heroId)?.key);
    expect(heroById.get(roll.heroId)?.primaryAttr).not.toBe('str');
    for (const key of roll.items) {
      expect(excludedItems).not.toContain(key);
      expect(itemByKey.get(key)?.category).toBe('artifact');
    }
  });

  it('honours pinned hero, pinned items in their original slots and a pinned neutral', () => {
    const hero = heroes.find((candidate) => candidate.primaryAttr === 'int') as Hero;
    const pool = getBuildItemPool(items, { category: 'rare' });
    const pinnedItems = [pool[0].key, pool[1].key];
    const neutral = getNeutralPool(items)[2].key;
    const roll = generateBuild({
      items,
      heroes,
      category: 'rare',
      pinnedHeroId: hero.id,
      pinnedItems,
      pinnedNeutral: neutral,
      previousItems: [pool[3].key, pool[1].key, pool[0].key],
      rng: mulberry32(34),
    });
    expect(roll.heroId).toBe(hero.id);
    expect(roll.items[1]).toBe(pool[1].key);
    expect(roll.items[2]).toBe(pool[0].key);
    expect(roll.items).toContain(pool[1].key);
    expect(new Set(roll.items).size).toBe(6);
    expect(roll.neutral).toBe(neutral);
    expect(roll.pinnedNeutral).toBe(neutral);
    expect(roll.pinnedItems).toEqual(pinnedItems);
  });

  it('budget mode stays within the cheap price cap and luxury mode above the expensive threshold', () => {
    const budget = generateBuild({ items, heroes, mode: 'budget', rng: mulberry32(35) });
    expect(budget.items.every((key) => (itemByKey.get(key)?.cost ?? 0) <= PRICE_CHEAP_MAX)).toBe(true);
    expect(budget.poolSize).toBe(getBuildItemPool(items, { priceMode: 'cheap' }).length);

    const luxury = generateBuild({ items, heroes, mode: 'luxury', rng: mulberry32(36) });
    expect(luxury.items.every((key) => (itemByKey.get(key)?.cost ?? 0) >= PRICE_EXPENSIVE_MIN)).toBe(true);
    expect(luxury.poolSize).toBe(getBuildItemPool(items, { priceMode: 'expensive' }).length);
  });

  it('same-category mode puts all six items into one buildable category', () => {
    for (let seedValue = 0; seedValue < 15; seedValue += 1) {
      const roll = generateBuild({ items, heroes, mode: 'same-category', rng: mulberry32(200 + seedValue) });
      expect(roll.resolvedCategory).not.toBeNull();
      expect(roll.items.every((key) => itemByKey.get(key)?.category === roll.resolvedCategory)).toBe(true);
      expect(roll.items.every((key) => itemByKey.get(key)?.category !== 'component')).toBe(true);
    }
  });

  it('full builds exclude standalone component-category items from the regular pool', () => {
    const roll = generateBuild({ items, heroes, rng: mulberry32(380) });
    expect(roll.items.every((key) => itemByKey.get(key)?.category !== 'component' || key === 'bloodslinger' || /boots?|sabatons?/i.test(itemByKey.get(key)?.nameEn ?? ''))).toBe(true);
    const components = items.filter((item) => item.available && item.category === 'component');
    expect(components.length).toBeGreaterThan(0);
    expect(components.filter((item) => item.key !== 'bloodslinger' && !/boots?|sabatons?/i.test(item.nameEn)).some((item) => roll.items.includes(item.key))).toBe(false);
    for (const key of ['bracer', 'headdress', 'blood_grenade', 'oblivion_staff']) {
      expect(getBuildItemPool(items).some((item) => item.key === key)).toBe(false);
    }
    expect(getBuildItemPool(items).some((item) => item.key === 'bloodslinger')).toBe(true);
    const excludedKey = getBuildItemPool(items).find((item) => item.category !== 'component' && !/boots?|sabatons?/i.test(item.nameEn))?.key;
    expect(excludedKey).toBeDefined();
    if (excludedKey) {
      expect(getBuildItemPool(items, { excludedBuildItems: [excludedKey] }).some((item) => item.key === excludedKey)).toBe(false);
      expect(getRegularItemPool(items).some((item) => item.key === excludedKey)).toBe(true);
    }
  });

  it('same-category mode anchors on the category of the first pinned item', () => {
    const rare = getRegularItemPool(items, { category: 'rare' });
    const roll = generateBuild({
      items,
      heroes,
      mode: 'same-category',
      pinnedItems: [rare[0].key],
      rng: mulberry32(37),
    });
    expect(roll.resolvedCategory).toBe('rare');
    expect(roll.items[0]).toBe(rare[0].key);
    expect(roll.items.every((key) => itemByKey.get(key)?.category === 'rare')).toBe(true);
  });

  it('rerolling the build with prior values avoids repeating the previous neutral', () => {
    const first = generateBuild({ items, heroes, rng: mulberry32(38) });
    const second = generateBuild({
      items,
      heroes,
      reroll: true,
      previousItems: first.items,
      previousNeutral: first.neutral,
      rng: mulberry32(38),
    });
    expect(second.neutral).not.toBe(first.neutral);
    expect(second.items).toHaveLength(6);
  });

  it('reports generator errors for impossible configurations', () => {
    const pinnedAll = getBuildItemPool(items).slice(0, 6).map((item) => item.key);
    expectGeneratorError(() => generateBuild({ items, heroes, pinnedItems: pinnedAll, reroll: true }), 'all-pinned');
    // Reroll=false ignores the all-pinned guard, so the pinned items simply fill the build.
    const build = generateBuild({ items, heroes, pinnedItems: pinnedAll, rng: mulberry32(39) });
    expect(build.items).toEqual(pinnedAll);

    expectGeneratorError(
      () => generateBuild({ items, heroes, excludedHeroes: heroes.map((hero) => hero.key) }),
      'not-enough-heroes',
    );
    expectGeneratorError(
      () => generateBuild({ items, heroes, excludedItems: getRegularItemPool(items).map((item) => item.key) }),
      'not-enough-items',
    );
    expectGeneratorError(() => generateBuild({ items: tinyItems, heroes, rng: mulberry32(1) }), 'not-enough-items');
  });
});

describe('rerollBuildItem / rerollBuildNeutral', () => {
  it('replaces a single unpinned slot, keeps the hero/neutral/pins and avoids duplicates', () => {
    const base = generateBuild({ items, heroes, pinnedItems: [], rng: mulberry32(41) });
    const pinned = [base.items[0]];
    for (let index = 1; index < 6; index += 1) {
      const next = rerollBuildItem({
        items,
        heroes,
        build: { ...base, pinnedItems: pinned },
        index,
        pinnedItems: pinned,
        rng: mulberry32(500 + index),
      });
      expect(next.heroId).toBe(base.heroId);
      expect(next.neutral).toBe(base.neutral);
      expect(next.items[0]).toBe(pinned[0]);
      expect(new Set(next.items).size).toBe(6);
      expect(next.items[index]).not.toBe(base.items[index]);
      base.items.forEach((key, slotIndex) => {
        if (slotIndex !== index) expect(next.items[slotIndex]).toBe(key);
      });
      expect(next.totalCost).toBe(sumItemsCost(items, next.items, next.neutral));
    }
  });

  it('rejects pinned slots and out-of-range indexes', () => {
    const base = generateBuild({ items, heroes, rng: mulberry32(42) });
    expectGeneratorError(
      () => rerollBuildItem({ items, heroes, build: base, index: 0, pinnedItems: [base.items[0]] }),
      'all-pinned',
    );
    expectGeneratorError(() => rerollBuildItem({ items, heroes, build: base, index: 6 }), 'invalid-config');
  });

  it('keeps the resolved category locked when rerolling in same-category mode', () => {
    const base = generateBuild({ items, heroes, mode: 'same-category', rng: mulberry32(43) });
    const next = rerollBuildItem({ items, heroes, mode: 'same-category', build: base, index: 2, rng: mulberry32(44) });
    expect(next.resolvedCategory).toBe(base.resolvedCategory);
    expect(next.items.every((key) => itemByKey.get(key)?.category === base.resolvedCategory)).toBe(true);
    expect(next.items[2]).not.toBe(base.items[2]);
  });

  it('rerollBuildNeutral returns a different non-excluded neutral artifact', () => {
    const neutral = getNeutralPool(items);
    const excluded = neutral.slice(0, 4).map((item) => item.key);
    for (let seedValue = 0; seedValue < 20; seedValue += 1) {
      const next = rerollBuildNeutral(items, excluded, neutral[5].key, mulberry32(seedValue));
      expect(next).not.toBeNull();
      expect(next).not.toBe(neutral[5].key);
      expect(excluded).not.toContain(next);
    }
    expect(rerollBuildNeutral(items, neutral.map((item) => item.key), neutral[0].key, mulberry32(1))).toBeNull();
  });
});

/* ------------------------------ sumItemsCost ------------------------------- */

describe('sumItemsCost', () => {
  it('adds item costs and the neutral cost, tolerating unknown keys and null costs', () => {
    const pool = getRegularItemPool(items);
    const first = pool[0];
    const second = pool[1];
    const neutral = getNeutralPool(items)[0];
    expect(sumItemsCost(items, [first.key, second.key], neutral.key)).toBe((first.cost ?? 0) + (second.cost ?? 0) + (neutral.cost ?? 0));
    expect(sumItemsCost(items, [first.key, 'does-not-exist'], null)).toBe(first.cost ?? 0);
    expect(sumItemsCost(tinyItems, [], null)).toBe(0);
  });
});

/* --------------------------- Challenge generator --------------------------- */

describe('challenge constraints helpers', () => {
  it('defaults are combinable and comparable', () => {
    expect(DEFAULT_CHALLENGE_CONSTRAINTS).toEqual({
      attribute: 'any',
      complexity: 0,
      priceMode: 'any',
      categoryMode: 'any',
      fullInventory: true,
      includeNeutral: true,
      strictUnique: true,
    });
    expect(constraintsEqual(DEFAULT_CHALLENGE_CONSTRAINTS, { ...DEFAULT_CHALLENGE_CONSTRAINTS })).toBe(true);
    expect(constraintsEqual(DEFAULT_CHALLENGE_CONSTRAINTS, { ...DEFAULT_CHALLENGE_CONSTRAINTS, priceMode: 'cheap' })).toBe(false);
  });

  it('every preset rolls a valid challenge', () => {
    expect(CHALLENGE_PRESETS.map((preset) => preset.id)).toEqual(['random', 'cheap', 'expensive', 'category', 'noNeutral', 'short']);
    for (const preset of CHALLENGE_PRESETS) {
      const result = generateChallenge({ items, heroes, constraints: preset.constraints, rng: mulberry32(300) });
      expect(result.hero.nameEn.length).toBeGreaterThan(0);
      expect(result.rules.length).toBeGreaterThan(0);
      expect(result.titleRu.length).toBeGreaterThan(0);
      expect(result.titleEn.length).toBeGreaterThan(0);
      if (preset.id === 'short') {
        expect(result.items.length).toBeGreaterThanOrEqual(3);
        expect(result.items.length).toBeLessThanOrEqual(5);
      } else {
        expect(result.items).toHaveLength(6);
      }
      if (preset.id === 'noNeutral') expect(result.neutral).toBeNull();
      else expect(result.neutral).not.toBeNull();
    }
  });

  it('randomChallengeConstraints always returns valid combinable constraints', () => {
    for (let seedValue = 0; seedValue < 30; seedValue += 1) {
      const constraints = randomChallengeConstraints(mulberry32(seedValue));
      expect(['any', 'str', 'agi', 'int', 'all']).toContain(constraints.attribute);
      expect([0, 1, 2, 3]).toContain(constraints.complexity);
      expect(['any', 'cheap', 'expensive']).toContain(constraints.priceMode);
      expect(constraints.strictUnique).toBe(true);
      const result = generateChallenge({ items, heroes, constraints, rng: mulberry32(seedValue + 1) });
      expect(result.constraints).toEqual(constraints);
    }
  });
});

describe('generateChallenge', () => {
  it('applies all combinable constraints at once', () => {
    const constraints: ChallengeConstraints = {
      attribute: 'agi',
      complexity: 2,
      priceMode: 'cheap',
      categoryMode: 'rare',
      fullInventory: true,
      includeNeutral: false,
      strictUnique: true,
    };
    const result = generateChallenge({ items, heroes, constraints, rng: mulberry32(61), now: 1_700_000_000_000, id: 'challenge-test' });
    expect(result.id).toBe('challenge-test');
    expect(result.createdAt).toBe(1_700_000_000_000);
    expect(result.constraints).toEqual(constraints);
    expect(result.resolvedCategory).toBe('rare');
    expect(result.hero.primaryAttr).toBe('agi');
    expect(result.hero.complexity).toBe(2);
    expect(result.items).toHaveLength(6);
    expect(new Set(result.items.map((item) => item.key)).size).toBe(6);
    expect(result.items.every((item) => item.category === 'rare' && (item.cost ?? 0) <= PRICE_CHEAP_MAX)).toBe(true);
    expect(result.neutral).toBeNull();
    expect(result.totalCost).toBe(result.items.reduce((sum, item) => sum + (item.cost ?? 0), 0));
    const ruleIds = result.rules.map((rule) => rule.id);
    expect(ruleIds).toEqual(expect.arrayContaining(['price-cheap', 'category', 'full', 'no-neutral', 'unique', 'attribute', 'complexity']));
    expect(result.rules.every((rule) => rule.labelRu.length > 0 && rule.labelEn.length > 0)).toBe(true);
    expect(result.titleRu).not.toBe(result.titleEn);
  });

  it('random category mode resolves a single buildable category with enough cheap items', () => {
    const constraints: ChallengeConstraints = { ...DEFAULT_CHALLENGE_CONSTRAINTS, categoryMode: 'random', priceMode: 'cheap', includeNeutral: true };
    for (let seedValue = 0; seedValue < 12; seedValue += 1) {
      const result = generateChallenge({ items, heroes, constraints, rng: mulberry32(700 + seedValue) });
      expect(result.resolvedCategory).not.toBeNull();
      expect(result.items.every((item) => item.category === result.resolvedCategory)).toBe(true);
      expect(result.neutral).not.toBeNull();
      expect(result.rules.some((rule) => rule.id === 'category-random')).toBe(true);
      expect(result.totalCost).toBe(result.items.reduce((sum, item) => sum + (item.cost ?? 0), 0) + (result.neutral?.cost ?? 0));
    }
  });

  it('short inventory mode rolls 3–5 items and non-strict mode may repeat items', () => {
    for (let seedValue = 0; seedValue < 12; seedValue += 1) {
      const constraints: ChallengeConstraints = { ...DEFAULT_CHALLENGE_CONSTRAINTS, fullInventory: false };
      const result = generateChallenge({ items, heroes, constraints, rng: mulberry32(800 + seedValue) });
      expect(result.items.length).toBeGreaterThanOrEqual(3);
      expect(result.items.length).toBeLessThanOrEqual(5);
      expect(new Set(result.items.map((item) => item.key)).size).toBe(result.items.length);
    }

    const duplicates: ChallengeConstraints = {
      ...DEFAULT_CHALLENGE_CONSTRAINTS,
      strictUnique: false,
      categoryMode: 'epic',
      priceMode: 'expensive',
      fullInventory: true,
    };
    const result = generateChallenge({ items, heroes, constraints: duplicates, rng: mulberry32(900) });
    expect(result.items).toHaveLength(6);
    expect(result.items.every((item) => item.category === 'epic' && (item.cost ?? 0) >= PRICE_EXPENSIVE_MIN)).toBe(true);
    expect(result.rules.some((rule) => rule.id === 'duplicates')).toBe(true);
  });

  it('respects exclusions for heroes, items and neutrals', () => {
    const excludedHeroes = heroes.filter((hero) => hero.primaryAttr === 'all').map((hero) => hero.key);
    const excludedItems = getRegularItemPool(items, { category: 'consumable' }).slice(0, 5).map((item) => item.key);
    const excludedNeutrals = getNeutralPool(items).slice(0, 3).map((item) => item.key);
    const constraints: ChallengeConstraints = { ...DEFAULT_CHALLENGE_CONSTRAINTS, categoryMode: 'consumable', priceMode: 'cheap' };
    const result = generateChallenge({
      items,
      heroes,
      constraints,
      excludedHeroes,
      excludedItems: [...excludedItems, ...excludedNeutrals],
      rng: mulberry32(63),
    });
    expect(excludedHeroes).not.toContain(result.hero.key);
    expect(result.hero.primaryAttr).not.toBe('all');
    expect(result.items.some((item) => excludedItems.includes(item.key))).toBe(false);
    expect(excludedNeutrals).not.toContain(result.neutral?.key);
  });

  it('throws generator errors when constraints cannot be satisfied', () => {
    expectGeneratorError(
      () => generateChallenge({ items, heroes, constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, attribute: 'str' }, excludedHeroes: getHeroPool(heroes, { attribute: 'str' }).map((hero) => hero.key) }),
      'not-enough-heroes',
    );
    expectGeneratorError(
      () =>
        generateChallenge({
          items,
          heroes,
          constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, categoryMode: 'secret_shop', priceMode: 'expensive' },
        }),
      'invalid-config',
    );
    expectGeneratorError(
      () =>
        generateChallenge({
          items,
          heroes,
          constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, categoryMode: 'secret_shop', priceMode: 'expensive', strictUnique: false },
        }),
      'invalid-config',
    );
  });

  it('builds human-readable rules and titles for every difficulty tier', () => {
    const easy: ChallengeConstraints = { ...DEFAULT_CHALLENGE_CONSTRAINTS };
    expect(challengeDifficulty(easy)).toBe('easy');
    expect(buildChallengeRules(easy, null).map((rule) => rule.id)).toEqual(['full', 'neutral', 'unique']);

    const medium: ChallengeConstraints = { ...DEFAULT_CHALLENGE_CONSTRAINTS, priceMode: 'expensive' };
    expect(challengeDifficulty(medium)).toBe('medium');
    expect(buildChallengeRules(medium, null).map((rule) => rule.id)).toEqual(['price-expensive', 'full', 'neutral', 'unique']);

    const hard: ChallengeConstraints = {
      attribute: 'str',
      complexity: 3,
      priceMode: 'expensive',
      categoryMode: 'random',
      fullInventory: false,
      includeNeutral: false,
      strictUnique: false,
    };
    expect(challengeDifficulty(hard)).toBe('hard');
    const rules = buildChallengeRules(hard, 'epic');
    expect(rules.map((rule) => rule.id)).toEqual([
      'price-expensive',
      'category-random',
      'short',
      'no-neutral',
      'duplicates',
      'attribute',
      'complexity',
    ]);
    expect(rules.find((rule) => rule.id === 'category-random')?.labelRu).toContain('Эпические');
    expect(rules.find((rule) => rule.id === 'category-random')?.labelEn.toLowerCase()).toContain('epic');
    expect(rules.find((rule) => rule.id === 'attribute')?.labelRu.length).toBeGreaterThan(0);
    expect(rules.find((rule) => rule.id === 'attribute')?.labelEn.length).toBeGreaterThan(0);

    const short = generateChallenge({
      items,
      heroes,
      constraints: { ...DEFAULT_CHALLENGE_CONSTRAINTS, fullInventory: false, attribute: 'str' },
      rng: mulberry32(64),
    });
    expect(short.titleRu).toBe('Короткая сборка');
    expect(short.titleEn).toBe('Short Build');
  });
});
