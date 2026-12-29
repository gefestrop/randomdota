import { describe, expect, it } from 'vitest';
import type { DotaMeta, Hero, Item, SyncLogEntry, SyncSourceStatus } from '../shared/types';
import {
  buildMeta,
  computeChanges,
  computeVersion,
  diffEntities,
  emptyChanges,
  hasChanges,
  interpolateDescription,
  mergeHeroes,
  mergeItems,
  stripHtml,
  type RawFeedHero,
  type RawFeedItem,
  type RawOdHero,
  type RawOdItem,
} from '../server/src/services/merge';

const IMAGE_CDN = 'https://cdn.cloudflare.steamstatic.com';
const NOW = '2026-12-29T10:00:00.000Z';

/* --------------------------------- Fixtures -------------------------------- */

const feedItems: RawFeedItem[] = [
  { id: 1, name: 'item_blink', name_loc: 'Blink Dagger', name_english_loc: 'Blink Dagger' },
  { id: 2, name: 'item_boots', name_loc: 'Boots of Speed', name_english_loc: 'Boots of Speed' },
  { id: 7, name: 'item_gloves', name_loc: 'Gloves of Haste', name_english_loc: 'Gloves of Haste' },
  { id: 10, name: 'item_treads', name_loc: 'Power Treads', name_english_loc: 'Power Treads' },
  {
    id: 11,
    name: 'item_recipe_treads',
    name_loc: 'Recipe: Power Treads',
    name_english_loc: 'Recipe: Power Treads',
    recipes: [{ items: [2, 7, 11, 999] }],
  },
  {
    id: 3,
    name: 'item_recipe_blink',
    name_loc: 'Recipe: Blink Dagger',
    name_english_loc: 'Recipe: Blink Dagger',
    recipes: [{ items: [1] }],
  },
  {
    id: 4,
    name: 'item_ash_legion_shield',
    name_loc: 'Ash Legion Shield',
    name_english_loc: 'Ash Legion Shield',
    neutral_item_tier: 0,
  },
  { id: 5, name: 'item_necronomicon', name_loc: 'Necronomicon', name_english_loc: 'Necronomicon' },
  { id: 6, name: 'item_enhancement_brave', name_loc: 'Brave', name_english_loc: 'Brave' },
  { id: 8, name: 'not_an_item', name_loc: 'Ignored', name_english_loc: 'Ignored' },
  { id: 9, name: 'item_cyclone', name_loc: 'Эуль', name_english_loc: "Eul's Scepter of Divinity" },
  { id: 12, name: 'item_ward_observer', name_loc: 'Observer Ward', name_english_loc: 'Observer Ward' },
  { id: 13, name: 'item_zero_shop', name_loc: 'Zero Thing', name_english_loc: 'Zero Thing' },
  { id: 1125, name: 'item_cornucopia', name_loc: 'Cornucopia', name_english_loc: 'Cornucopia' },
  { id: 692, name: 'item_eternal_shroud', name_loc: 'Eternal Shroud', name_english_loc: 'Eternal Shroud' },
  { id: 7, name: 'item_javelin', name_loc: 'Javelin', name_english_loc: 'Javelin' },
  { id: 635, name: 'item_helm_of_the_overlord', name_loc: 'Helm of the Overlord', name_english_loc: 'Helm of the Overlord' },
  { id: 1808, name: 'item_angels_demise', name_loc: 'Khanda', name_english_loc: 'Khanda' },
  { id: 1158, name: 'item_whisper_of_the_dread', name_loc: 'Whisper of the Dread', name_english_loc: 'Whisper of the Dread', neutral_item_tier: -1 },
  { id: 1077, name: 'item_dagger_of_ristul', name_loc: 'Dagger of Ristul', name_english_loc: 'Dagger of Ristul', neutral_item_tier: -1 },
  { id: 2097, name: 'item_duelist_gloves', name_loc: 'Duelist Gloves', name_english_loc: 'Duelist Gloves', neutral_item_tier: -1 },
  { id: 947, name: 'item_occult_bracelet', name_loc: 'Occult Bracelet', name_english_loc: 'Occult Bracelet', neutral_item_tier: -1 },
  { id: 359, name: 'item_essence_ring', name_loc: 'Essence Ring', name_english_loc: 'Essence Ring', neutral_item_tier: -1 },
  { id: 187, name: 'item_medallion_of_courage', name_loc: 'Medallion of Courage', name_english_loc: 'Medallion of Courage', neutral_item_tier: -1 },
  { id: 71, name: 'item_poor_mans_shield', name_loc: "Poor Man's Shield", name_english_loc: "Poor Man's Shield", neutral_item_tier: -1 },
  { id: 1604, name: 'item_searing_signet', name_loc: 'Searing Signet', name_english_loc: 'Searing Signet', neutral_item_tier: -1 },
  { id: 574, name: 'item_cloak_of_flames', name_loc: 'Cloak of Flames', name_english_loc: 'Cloak of Flames', neutral_item_tier: -1 },
  { id: 1721, name: 'item_flayers_bota', name_loc: "Flayer's Bota", name_english_loc: "Flayer's Bota", neutral_item_tier: -1 },
  { id: 1643, name: 'item_giant_maul', name_loc: "Giant's Maul", name_english_loc: "Giant's Maul", neutral_item_tier: -1 },
  { id: 1598, name: 'item_unrelenting_eye', name_loc: 'Unrelenting Eye', name_english_loc: 'Unrelenting Eye', neutral_item_tier: -1 },
  { id: 326, name: 'item_spider_legs', name_loc: 'Spider Legs', name_english_loc: 'Spider Legs', neutral_item_tier: -1 },
  { id: 292, name: 'item_stygian_desolator', name_loc: 'Stygian Desolator', name_english_loc: 'Stygian Desolator', neutral_item_tier: -1 },
];

const odItems: Record<string, RawOdItem> = {
  blink: {
    id: 1,
    dname: 'Blink Dagger',
    cost: 2250,
    qual: 'component',
    behavior: ['Passive', 'Dispellable'],
    attrib: [
      { key: 'blink_range', value: '1200', display: '1200' },
      { key: 'blink_damage_cooldown', value: '3' },
    ],
    cd: 15,
    mc: false,
    lore: 'A legendary dagger.',
    notes: 'First note<br>Second &amp; last',
    abilities: [{ type: 'passive', title: 'Blink', description: 'Teleports <b>1200</b> units.' }],
    components: [],
  },
  boots: { id: 2, dname: 'Boots of Speed', cost: 500, qual: 'common', behavior: 'Passive' },
  gloves: { id: 7, dname: 'Gloves of Haste', cost: 450, qual: 'common' },
  treads: {
    id: 10,
    dname: 'Power Treads',
    cost: 1400,
    qual: 'rare; component',
    behavior: ['Passive', 'Toggle'],
    attrib: [{ key: 'bonus_attack_speed', value: '35' }],
  },
  ash_legion_shield: { id: 4, dname: 'Ash Legion Shield', cost: 0, qual: null },
  necronomicon: { id: 5, dname: 'Necronomicon', cost: 2000, qual: 'rare' },
  cyclone: {
    id: 9,
    dname: "Eul's Scepter of Divinity",
    cost: 2625,
    qual: 'rare',
    components: ['recipe_cyclone', 'staff_of_wizardry', 'void_stone', 'cyclone'],
  },
  void_stone: { dname: 'Void Stone', cost: 700, qual: 'component' },
  ward_observer: { id: 12, dname: 'Observer Ward', cost: 0, qual: 'consumable' },
  zero_shop: { id: 13, dname: 'Zero Thing', cost: 0, qual: 'consumable' },
  cornucopia: { id: 1125, dname: 'Cornucopia', cost: 1200, qual: 'component' },
  eternal_shroud: { id: 692, dname: 'Eternal Shroud', cost: 3900, qual: 'epic' },
  javelin: { id: 7, dname: 'Javelin', cost: 900, qual: 'component' },
  helm_of_the_overlord: { id: 635, dname: 'Helm of the Overlord', cost: 5650, qual: 'artifact' },
  angels_demise: { id: 1808, dname: 'Khanda', cost: 6200, qual: 'artifact' },
  whisper_of_the_dread: { id: 1158, dname: 'Whisper of the Dread', cost: 0, qual: null },
  dagger_of_ristul: { id: 1077, dname: 'Dagger of Ristul', cost: 0, qual: null },
  duelist_gloves: { id: 2097, dname: 'Duelist Gloves', cost: 0, qual: null },
  occult_bracelet: { id: 947, dname: 'Occult Bracelet', cost: 0, qual: null },
  essence_ring: { id: 359, dname: 'Essence Ring', cost: 0, qual: null },
  medallion_of_courage: { id: 187, dname: 'Medallion of Courage', cost: 0, qual: null },
  poor_mans_shield: { id: 71, dname: "Poor Man's Shield", cost: 0, qual: null },
  searing_signet: { id: 1604, dname: 'Searing Signet', cost: 0, qual: null },
  cloak_of_flames: { id: 574, dname: 'Cloak of Flames', cost: 0, qual: null },
  flayers_bota: { id: 1721, dname: "Flayer's Bota", cost: 0, qual: null },
  giant_maul: { id: 1643, dname: "Giant's Maul", cost: 0, qual: null },
  unrelenting_eye: { id: 1598, dname: 'Unrelenting Eye', cost: 0, qual: null },
  spider_legs: { id: 326, dname: 'Spider Legs', cost: 0, qual: null },
  stygian_desolator: { id: 292, dname: 'Stygian Desolator', cost: 0, qual: null },
};

function mergedItems() {
  return mergeItems(feedItems, odItems);
}

function itemByKey(items: Item[], key: string): Item {
  const item = items.find((candidate) => candidate.key === key);
  if (!item) throw new Error(`Missing item ${key}`);
  return item;
}

const feedHeroes: RawFeedHero[] = [
  { id: 1, name: 'npc_dota_hero_antimage', name_loc: 'Anti-Mage', name_english_loc: 'Anti-Mage', primary_attr: 1, complexity: 1 },
  { id: 2, name: 'npc_dota_hero_wisp', name_loc: 'Io', name_english_loc: 'Io', primary_attr: 3, complexity: 3 },
  { id: 3, name: 'npc_dota_hero_axe', name_loc: 'Акс', name_english_loc: 'Axe', primary_attr: 0, complexity: 1 },
  { id: 4, name: 'npc_dota_hero_never', name_loc: '#|c1|#Never', name_english_loc: '#|c1|#' },
  { id: 5, name: 'bad_entry', name_loc: 'Bad', name_english_loc: 'Bad' },
];

const odHeroes: Record<string, RawOdHero> = {
  '1': {
    id: 1,
    name: 'npc_dota_hero_antimage',
    primary_attr: 'agi',
    attack_type: 'Melee',
    roles: ['Carry', 'Escape', 'Nuker', 'Bogus'],
    img: '/apps/dota2/images/dota_react/heroes/antimage.png',
    icon: '/apps/dota2/images/dota_react/heroes/icons/antimage.png',
    base_health: 200,
    base_mana: 75,
    base_armor: 2,
    base_attack_min: 29,
    base_attack_max: 33,
    move_speed: 310,
    attack_range: 150,
    base_str: 23,
    base_agi: 24,
    base_int: 12,
    str_gain: 2.6,
    agi_gain: 3.6,
    int_gain: 1.8,
  },
  '2': { id: 2, name: 'npc_dota_hero_wisp', primary_attr: 'all', attack_type: 'Ranged', roles: ['Support'] },
  '3': { id: 3, name: 'npc_dota_hero_axe', primary_attr: 'str', attack_type: 'Melee', roles: ['Initiator', 'Durable'] },
};

function mergedHeroes(): Hero[] {
  return mergeHeroes(feedHeroes, odHeroes);
}

/* -------------------------------- stripHtml -------------------------------- */

describe('stripHtml', () => {
  it('converts <br> to newlines, strips tags and decodes entities', () => {
    const html = '<h1>Title</h1><b>Bold</b> &amp; &lt;tag&gt; &quot;quoted&quot; it&#39;s<br/>next line&nbsp;!';
    expect(stripHtml(html)).toBe('TitleBold & <tag> "quoted" it\'s\nnext line !');
  });

  it('normalises literal \\n, trailing whitespace and collapses blank lines', () => {
    expect(stripHtml('one  \\ntwo   \n\n\n\nthree\n\nfour ')).toBe('one\ntwo\n\nthree\n\nfour');
  });

  it('trims the result', () => {
    expect(stripHtml('   <i>padded</i>   ')).toBe('padded');
  });
});

/* --------------------------- interpolateDescription ------------------------ */

describe('interpolateDescription', () => {
  const attribs = [
    { key: 'Blink_Range', value: '1200' },
    { key: 'bonus_damage', value: '25' },
  ];

  it('replaces %token% placeholders case-insensitively', () => {
    const result = interpolateDescription('Deals %bonus_damage% damage, blinks %BLINK_RANGE% units.', attribs, undefined);
    expect(result).toBe('Deals 25 damage, blinks 1200 units.');
  });

  it('fills cooldown, mana cost and charge tokens from the raw item', () => {
    const result = interpolateDescription(
      'Cooldown: %abilitycooldown% sec. Mana: %abilitymanacost%. Charges: %abilitycharges%.',
      [],
      { cd: 12, mc: 50, charges: 3 },
    );
    expect(result).toBe('Cooldown: 12 sec. Mana: 50. Charges: 3.');
  });

  it('uses the numeric cooldown even when raw.cd is exposed as an attribute', () => {
    const result = interpolateDescription('%abilitycooldown%', [{ key: 'abilitycooldown', value: '99' }], { cd: 12 });
    expect(result).toBe('12');
  });

  it('drops unknown tokens, unescapes %%, cleans punctuation and empty parentheses', () => {
    expect(interpolateDescription('Gain %missing% damage.', attribs, undefined)).toBe('Gain damage.');
    expect(interpolateDescription('Deals 50%% damage.', attribs, undefined)).toBe('Deals 50% damage.');
    expect(interpolateDescription('Deals %bonus_damage% .', attribs, undefined)).toBe('Deals 25.');
    expect(interpolateDescription('Heal %bonus_damage% ()', attribs, undefined)).toBe('Heal 25');
  });

  it('falls back to a cast range attribute and zero channel time', () => {
    const result = interpolateDescription('Range %abilitycastrange%, channel %abilitychannel_time%.', [
      { key: 'cast_range_tooltip', value: '600' },
    ], undefined);
    expect(result).toBe('Range 600, channel 0.');
  });

  it('strips HTML from the interpolated template', () => {
    const result = interpolateDescription('<b>Use:</b> heals %bonus_damage% HP<br>Second line', attribs, undefined);
    expect(result).toBe('Use: heals 25 HP\nSecond line');
  });
});

/* -------------------------------- mergeItems ------------------------------- */

describe('mergeItems', () => {
  it('drops entries that are not item_* feed records', () => {
    const { items } = mergedItems();
    expect(items).toHaveLength(34);
    expect(items.some((item) => item.key === 'not_an_item')).toBe(false);
  });

  it('merges names, cost and category from the feed and OpenDota', () => {
    const blink = itemByKey(mergedItems().items, 'blink');
    expect(blink).toMatchObject({
      id: 1,
      key: 'blink',
      nameEn: 'Blink Dagger',
      nameRu: 'Blink Dagger',
      cost: 2250,
      category: 'component',
      isNeutral: false,
      neutralTier: -1,
      available: true,
      service: false,
      availabilityStatus: 'shop',
      cooldown: 15,
      manaCost: false,
      image: null,
    });
    expect(blink.behavior).toEqual(['Passive', 'Dispellable']);
    expect(blink.attribs).toEqual([
      { key: 'blink_range', value: '1200', display: '1200' },
      { key: 'blink_damage_cooldown', value: '3' },
    ]);
    expect(blink.notes.length).toBeGreaterThan(0);
    expect(blink.notesEn).toEqual(['First note', 'Second & last']);
    expect(blink.loreEn).toBe('A legendary dagger.');
  });

  it('prefers localized Russian descriptions with interpolated placeholders', () => {
    const { items, localizedItems } = mergedItems();
    const blink = itemByKey(items, 'blink');
    expect(localizedItems).toBeGreaterThanOrEqual(2);
    expect(blink.description).toContain('1200');
    expect(blink.description).toContain('\n');
    expect(blink.description).not.toMatch(/%[A-Za-z0-9_]+%/);
    expect(blink.description).not.toBe(blink.descriptionEn);
    expect(blink.descriptionEn).toBe('Passive: Blink\nTeleports 1200 units.');
    expect(blink.lore).not.toBe(blink.loreEn);
  });

  it('uses the OpenDota name when the localized name is Cyrillic and keeps English separate', () => {
    const cyclone = itemByKey(mergedItems().items, 'cyclone');
    expect(cyclone.nameRu).toBe('Эуль');
    expect(cyclone.name).toBe('Эуль');
    expect(cyclone.nameEn).toBe("Eul's Scepter of Divinity");
  });

  it('marks recipes and enhancements as unavailable service entries', () => {
    const { items } = mergedItems();
    for (const key of ['recipe_treads', 'recipe_blink', 'enhancement_brave']) {
      const entry = itemByKey(items, key);
      expect(entry.service).toBe(true);
      expect(entry.available).toBe(false);
      expect(entry.unavailableReason).toBe('service');
    }
    const recipe = itemByKey(items, 'recipe_treads');
    expect(recipe.nameRu).toBe('Recipe: Power Treads');
  });

  it('marks legacy entries as unavailable without the service flag', () => {
    const { items } = mergedItems();
    const necronomicon = itemByKey(items, 'necronomicon');
    expect(necronomicon.service).toBe(true);
    expect(necronomicon.available).toBe(false);
    const zeroShop = itemByKey(items, 'zero_shop');
    expect(zeroShop.service).toBe(false);
    expect(zeroShop.available).toBe(false);
    expect(zeroShop.unavailableReason).toBe('unavailable');
  });

  it('keeps 7.41 and 7.42 removed shop items out of the generation pool and records their patch', () => {
    const items = mergedItems().items;
    // The fixture mirrors retained records in Valve's feeds after removal.
    const removedCases = [
      ['cornucopia', '7.41'],
      ['eternal_shroud', '7.41'],
      ['javelin', '7.42'],
      ['helm_of_the_overlord', '7.42'],
      ['angels_demise', '7.42'],
      ['whisper_of_the_dread', '7.41'],
      ['dagger_of_ristul', '7.42'],
      ['duelist_gloves', '7.42'],
      ['occult_bracelet', '7.42'],
      ['essence_ring', '7.42'],
      ['medallion_of_courage', '7.42'],
      ['poor_mans_shield', '7.42'],
      ['searing_signet', '7.42'],
      ['cloak_of_flames', '7.42'],
      ['flayers_bota', '7.42'],
      ['giant_maul', '7.42'],
      ['unrelenting_eye', '7.42'],
      ['spider_legs', '7.42'],
      ['stygian_desolator', '7.42'],
    ] as const;
    const neutralRemoved = new Set(removedCases.slice(5).map(([key]) => key));
    for (const [key, patch] of removedCases) {
      const entry = items.find((candidate) => candidate.key === key);
      expect(entry, `missing removed item fixture: ${key}`).toBeDefined();
      if (!entry) continue;
      expect(entry.available).toBe(false);
      expect(entry.availabilityStatus).toBe(neutralRemoved.has(key) ? 'neutral-removed' : 'removed');
      expect(entry.removedInPatch ?? entry.neutralRemovedInPatch).toBe(patch);
    }
  });

  it('excludes Pocket Roshan and legacy couriers from the shop generator pool', () => {
    for (const key of ['pocket_roshan', 'flying_courier', 'courier']) {
      const item = itemByKey(mergedItems().items, key);
      expect(item.available).toBe(false);
      expect(item.availabilityStatus).toBe('service-unavailable');
    }
  });

  it('backfills retired patch-note items absent from the current Valve feed as non-generatable catalog entries', () => {
    const items = mergedItems().items;
    const retired = itemByKey(items, 'cornucopia');
    expect(retired).toMatchObject({
      available: false,
      availabilityStatus: 'removed',
      removedInPatch: '7.41',
      isNeutral: false,
    });
  });

  it('keeps real zero-cost consumables available even without OpenDota data', () => {
    const ward = itemByKey(mergedItems().items, 'ward_observer');
    expect(ward.cost).toBe(0);
    expect(ward.available).toBe(true);
    expect(ward.service).toBe(false);
    expect(ward.category).toBe('consumable');
  });

  it('detects neutral items from the zero-based feed tier and exposes 1-based tiers', () => {
    const shield = itemByKey(mergedItems().items, 'ash_legion_shield');
    expect(shield.isNeutral).toBe(true);
    expect(shield.neutralTier).toBe(1);
    expect(shield.category).toBe('neutral');
    expect(shield.cost).toBe(0);
    expect(shield.available).toBe(true);
  });

  it('keeps retired neutral records out of the shop pool when Valve reports tier -1', () => {
    const retiredNeutral = itemByKey(mergedItems().items, 'whisper_of_the_dread');
    expect(retiredNeutral.isNeutral).toBe(true);
    expect(retiredNeutral.neutralTier).toBe(0);
    expect(retiredNeutral.available).toBe(false);
    expect(retiredNeutral.availabilityStatus).toBe('neutral-removed');
    expect(retiredNeutral.neutralRemovedInPatch).toBe('7.41');
  });

  it('resolves components from feed recipes, ignoring recipes, self references and unknown ids', () => {
    const treads = itemByKey(mergedItems().items, 'treads');
    expect(treads.components).toEqual(['boots', 'javelin']);
    expect(treads.category).toBe('rare');
    expect(treads.behavior).toEqual(['Passive', 'Toggle']);
  });

  it('prefers OpenDota components that exist in the merged item set', () => {
    const cyclone = itemByKey(mergedItems().items, 'cyclone');
    expect(cyclone.components).toEqual(['void_stone']);
  });

  it('sorts available regular items first, then neutrals, then unavailable entries', () => {
    const { items } = mergedItems();
    const firstUnavailable = items.findIndex((item) => !item.available);
    const firstNeutral = items.findIndex((item) => item.isNeutral);
    expect(firstUnavailable).toBeGreaterThan(0);
    expect(firstNeutral).toBeGreaterThan(0);
    expect(firstNeutral).toBeLessThan(firstUnavailable);
    expect(items.slice(0, firstNeutral).every((item) => item.available && !item.isNeutral)).toBe(true);
    expect(items.slice(firstNeutral, firstUnavailable).every((item) => item.available && item.isNeutral)).toBe(true);
    expect(items.slice(firstUnavailable).every((item) => !item.available)).toBe(true);
    const availableNames = items.slice(0, firstNeutral).map((item) => item.nameEn);
    expect(availableNames).toEqual([...availableNames].sort((a, b) => a.localeCompare(b, 'en')));
  });
});

/* ------------------------------- mergeHeroes ------------------------------- */

describe('mergeHeroes', () => {
  it('skips non-hero feed entries and sorts by English name', () => {
    const heroes = mergedHeroes();
    expect(heroes.map((hero) => hero.key)).toEqual(['antimage', 'axe', 'wisp', 'never']);
    expect(heroes.map((hero) => hero.nameEn)).toEqual(['Anti-Mage', 'Axe', 'Io', 'Never']);
  });

  it('merges OpenDota stats, roles and CDN images', () => {
    const antimage = mergedHeroes()[0];
    expect(antimage).toMatchObject({
      key: 'antimage',
      id: 1,
      name: 'Anti-Mage',
      nameEn: 'Anti-Mage',
      primaryAttr: 'agi',
      attackType: 'Melee',
      roles: ['Carry', 'Escape', 'Nuker'],
      complexity: 1,
      available: true,
      image: `${IMAGE_CDN}/apps/dota2/images/dota_react/heroes/antimage.png`,
      icon: `${IMAGE_CDN}/apps/dota2/images/dota_react/heroes/icons/antimage.png`,
    });
    expect(antimage.stats).toEqual({
      baseHealth: 200,
      baseMana: 75,
      baseArmor: 2,
      baseAttackMin: 29,
      baseAttackMax: 33,
      moveSpeed: 310,
      attackRange: 150,
      str: 23,
      agi: 24,
      int: 12,
      strGain: 2.6,
      agiGain: 3.6,
      intGain: 1.8,
    });
  });

  it('keeps the localized name and clean English name separately', () => {
    const axe = mergedHeroes().find((hero) => hero.key === 'axe');
    expect(axe?.name).toBe('Акс');
    expect(axe?.nameEn).toBe('Axe');
    expect(axe?.primaryAttr).toBe('str');
  });

  it('falls back to CDN image URLs, defaults and the title-cased key when OpenDota data is missing', () => {
    const heroes = mergedHeroes();
    const wisp = heroes.find((hero) => hero.key === 'wisp');
    expect(wisp?.image).toBe(`${IMAGE_CDN}/apps/dota2/images/dota_react/heroes/wisp.png`);
    expect(wisp?.icon).toBe(`${IMAGE_CDN}/apps/dota2/images/dota_react/heroes/icons/wisp.png`);
    expect(wisp?.attackType).toBe('Ranged');
    expect(wisp?.stats.baseHealth).toBe(120);
    expect(wisp?.stats.moveSpeed).toBe(300);

    const never = heroes.find((hero) => hero.key === 'never');
    expect(never).toMatchObject({
      nameEn: 'Never',
      primaryAttr: 'all',
      attackType: 'Melee',
      complexity: 2,
      roles: [],
      image: `${IMAGE_CDN}/apps/dota2/images/dota_react/heroes/never.png`,
    });
  });
});

/* ------------------------ Version, diffing and metadata -------------------- */

describe('computeVersion', () => {
  it('is deterministic, 12 hex chars long and changes when item data changes', () => {
    const { items } = mergedItems();
    const heroes = mergedHeroes();
    const version = computeVersion(items, heroes);
    expect(version).toMatch(/^[0-9a-f]{12}$/);
    expect(computeVersion(mergedItems().items, mergedHeroes())).toBe(version);

    const modified = items.map((item) => (item.key === 'blink' ? { ...item, cost: 2251 } : item));
    expect(computeVersion(modified, heroes)).not.toBe(version);
  });
});

describe('diffEntities', () => {
  const toRef = (value: { key: string; id: number; nameEn: string }) => ({ key: value.key, id: value.id, name: value.nameEn });

  it('reports added and removed entities by key while ignoring modified ones', () => {
    const before = [
      { key: 'blink', id: 1, nameEn: 'Blink Dagger' },
      { key: 'boots', id: 2, nameEn: 'Boots of Speed' },
    ];
    const after = [
      { key: 'blink', id: 1, nameEn: 'Blink Dagger' },
      { key: 'gloves', id: 7, nameEn: 'Gloves of Haste' },
    ];
    expect(diffEntities(before, after, toRef)).toEqual({
      added: [{ key: 'gloves', id: 7, name: 'Gloves of Haste' }],
      removed: [{ key: 'boots', id: 2, name: 'Boots of Speed' }],
    });
  });

  it('returns empty arrays for identical lists', () => {
    const list = [{ key: 'blink', id: 1, nameEn: 'Blink Dagger' }];
    expect(diffEntities(list, list, toRef)).toEqual({ added: [], removed: [] });
  });
});

describe('computeChanges / hasChanges / emptyChanges', () => {
  it('produces an empty baseline snapshot even when lists differ', () => {
    const changes = computeChanges([], [], mergedItems().items, mergedHeroes(), true, NOW);
    expect(changes).toEqual(emptyChanges(NOW, true));
    expect(changes.baseline).toBe(true);
    expect(hasChanges(changes)).toBe(false);
  });

  it('detects added and removed items and heroes against the previous snapshot', () => {
    const { items } = mergedItems();
    const heroes = mergedHeroes();
    const previousItems = items.filter((item) => item.key !== 'gloves');
    const extraItem: Item = { ...itemByKey(items, 'boots'), key: 'old_boots', id: 99, nameEn: 'Old Boots' };
    const previousHeroes: Hero[] = [...heroes.slice(1), { ...heroes[0], key: 'old_hero', id: 500, nameEn: 'Old Hero' }];

    const changes = computeChanges([...previousItems, extraItem], previousHeroes, items, heroes, false, NOW);
    expect(changes.baseline).toBe(false);
    expect(changes.detectedAt).toBe(NOW);
    expect(changes.addedItems).toEqual([{ key: 'gloves', id: 7, name: 'Gloves of Haste' }]);
    expect(changes.removedItems.map((ref) => ref.key)).toEqual(['old_boots']);
    expect(changes.addedHeroes.map((ref) => ref.key)).toEqual(['antimage']);
    expect(changes.removedHeroes.map((ref) => ref.key)).toEqual(['old_hero']);
    expect(hasChanges(changes)).toBe(true);
  });

  it('reports no changes when snapshots match', () => {
    const { items } = mergedItems();
    const heroes = mergedHeroes();
    const changes = computeChanges(items, heroes, items, heroes, false, NOW);
    expect(changes.baseline).toBe(false);
    expect(hasChanges(changes)).toBe(false);
  });
});

describe('buildMeta', () => {
  const source: SyncSourceStatus = {
    id: 'dota-items',
    label: 'Valve Data Feed · предметы',
    url: 'https://www.dota2.com/datafeed/itemlist?language=russian',
    ok: true,
    lastSuccessAt: NOW,
    lastError: null,
    latencyMs: 120,
    records: 10,
  };

  it('counts only available entities and splits regular vs neutral items', () => {
    const { items, localizedItems } = mergedItems();
    const heroes = mergedHeroes();
    const { items: secondBatch } = mergedItems();
    // Make sure the counts use available items: 6 regular + 1 neutral are available.
    const meta = buildMeta({
      version: 'abc123def456',
      items: [...items, ...secondBatch.filter((item) => item.key === 'zero_shop')],
      heroes,
      localizedItems,
      now: NOW,
      lastSyncAt: NOW,
      lastAttemptAt: NOW,
      lastSyncOk: true,
      lastError: null,
      syncIntervalMs: 6 * 60 * 60 * 1000,
      sources: [source],
      changes: { ...emptyChanges(NOW, true) },
      syncHistory: [],
      source: 'live',
    });

    const availableItems = items.filter((item) => item.available);
    const availableRegular = availableItems.filter((item) => !item.isNeutral);
    const availableNeutral = availableItems.filter((item) => item.isNeutral);
    expect(meta.schemaVersion).toBe(1);
    expect(meta.counts).toEqual({
      items: availableItems.length,
      heroes: 4,
      regularItems: availableRegular.length,
      neutralItems: availableNeutral.length,
      itemsInPool: availableItems.length,
      heroesInPool: 4,
      localizedItems,
    });
    expect(meta.generatedAt).toBe(NOW);
    expect(meta.nextSyncAt).toBe(new Date(Date.parse(NOW) + 6 * 60 * 60 * 1000).toISOString());
    expect(meta.source).toBe('live');
  });

  it('keeps only the 20 most recent sync log entries', () => {
    const { items, localizedItems } = mergedItems();
    const log: SyncLogEntry[] = Array.from({ length: 25 }, (_, index) => ({
      startedAt: `2026-12-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
      finishedAt: `2026-12-${String(index + 1).padStart(2, '0')}T00:00:01.000Z`,
      ok: true,
      durationMs: 1000,
      versionBefore: null,
      versionAfter: 'v',
      addedItems: 0,
      removedItems: 0,
      addedHeroes: 0,
      removedHeroes: 0,
    }));
    const meta: DotaMeta = buildMeta({
      version: 'v',
      items,
      heroes: mergedHeroes(),
      localizedItems,
      now: NOW,
      lastSyncAt: NOW,
      lastAttemptAt: NOW,
      lastSyncOk: false,
      lastError: 'network',
      syncIntervalMs: 1000,
      sources: [],
      changes: emptyChanges(NOW, true),
      syncHistory: log,
      source: 'cache',
    });
    expect(meta.syncHistory).toHaveLength(20);
    expect(meta.syncHistory[0]).toEqual(log[0]);
    expect(meta.lastSyncOk).toBe(false);
    expect(meta.lastError).toBe('network');
    expect(meta.source).toBe('cache');
  });
});
