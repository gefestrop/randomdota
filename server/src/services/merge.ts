import { createHash } from 'node:crypto';
import type {
  AttackType,
  DotaMeta,
  EntityRef,
  Hero,
  HeroAttribute,
  HeroRole,
  Item,
  ItemAttribute,
  ItemCategory,
  SyncChanges,
  SyncLogEntry,
  SyncSourceStatus,
} from '../../../shared/types';
import localization from '../data/localization.ru.json' with { type: 'json' };

/* ----------------------------- Raw API types ----------------------------- */

export interface RawOdItem {
  id?: number;
  img?: string;
  dname?: string | null;
  qual?: string | null;
  cost?: number | null;
  behavior?: string | string[] | null;
  notes?: string | null;
  hint?: string[] | null;
  attrib?: { key?: string; value?: string | number; display?: string }[] | null;
  abilities?: { type?: string; title?: string; description?: string }[] | null;
  mc?: number | false | null;
  hc?: number | false | null;
  cd?: number | false | null;
  lore?: string | null;
  components?: string[] | null;
  created?: boolean | null;
  charges?: number | false | null;
}

export interface RawOdHero {
  id: number;
  name: string;
  primary_attr?: string;
  attack_type?: string;
  roles?: string[];
  img?: string;
  icon?: string;
  base_health?: number;
  base_mana?: number;
  base_armor?: number;
  base_attack_min?: number;
  base_attack_max?: number;
  move_speed?: number;
  attack_range?: number;
  base_str?: number;
  base_agi?: number;
  base_int?: number;
  str_gain?: number;
  agi_gain?: number;
  int_gain?: number;
  localized_name?: string;
}

export interface RawFeedItem {
  id: number;
  name: string;
  name_loc?: string;
  name_english_loc?: string;
  neutral_item_tier?: number;
  recipes?: { items?: number[] }[];
  is_innate?: boolean;
}

export interface RawFeedHero {
  id: number;
  name: string;
  name_loc?: string;
  name_english_loc?: string;
  primary_attr?: number;
  complexity?: number;
}

export interface RawSources {
  feedItems: RawFeedItem[];
  feedHeroes: RawFeedHero[];
  odItems: Record<string, RawOdItem>;
  odHeroes: Record<string, RawOdHero>;
}

interface LocalizationEntry {
  d?: string;
  l?: string;
  n?: string[];
}

const localizationItems = (localization as { items: Record<string, LocalizationEntry> }).items;

/* ----------------------------- Helpers ----------------------------- */

const IMAGE_CDN = 'https://cdn.cloudflare.steamstatic.com';

const SERVICE_KEYS = new Set([
  'tier1_token',
  'tier2_token',
  'tier3_token',
  'tier4_token',
  'tier5_token',
  'miniboss_minion_summoner',
  'furion_gold_bag',
  'tidehunter_fish',
  'divine_regalia_broken',
  'mutation_tombstone',
  'aegis',
]);

/** Legacy or internal entries that still exist in API feeds but are not obtainable. */
const UNAVAILABLE_KEYS = new Set([
  // Obsolete / non-shop courier and event-only inventory entries.
  'pocket_roshan',
  'flying_courier',
  'courier',
  'necronomicon',
  'necronomicon_2',
  'necronomicon_3',
  'pocket_tower',
  'super_blink',
  'mango_tree',
  'river_painter',
  'river_painter2',
  'river_painter3',
  'river_painter4',
  'river_painter5',
  'river_painter6',
  'river_painter7',
]);

const UNAVAILABLE_SHOP_BACKFILL: Array<{ key: string; id: number; name: string }> = [
  { key: 'pocket_roshan', id: 1032, name: 'Pocket Roshan' },
  { key: 'flying_courier', id: 286, name: 'Flying Courier' },
  { key: 'courier', id: 45, name: 'Animal Courier' },
];

const REMOVED_IN_PATCH: Record<string, '7.41' | '7.42'> = {
  cornucopia: '7.41',
  eternal_shroud: '7.41',
  javelin: '7.42',
  helm_of_the_overlord: '7.42',
  angels_demise: '7.42', // Khanda's internal item key
};

const REMOVED_NEUTRAL_ONLY_KEYS = new Set([
  'whisper_of_the_dread',
  'dagger_of_ristul',
  'duelist_gloves',
  'occult_bracelet',
  'essence_ring',
  'medallion_of_courage',
  'poor_mans_shield',
  'searing_signet',
  'cloak_of_flames',
  'flayers_bota',
  'giant_maul',
  'unrelenting_eye',
  'spider_legs',
  'stygian_desolator',
]);

const NEUTRAL_ONLY_KEYS = new Set([
  'whisper_of_the_dread',
  'dagger_of_ristul',
  'duelist_gloves',
  'occult_bracelet',
  'essence_ring',
  'medallion_of_courage',
  'poor_mans_shield',
  'searing_signet',
  'cloak_of_flames',
  'flayers_bota',
  'giant_maul',
  'unrelenting_eye',
  'spider_legs',
  'stygian_desolator',
]);

const NEUTRAL_REMOVED_IN_PATCH: Record<string, '7.41' | '7.42'> = {
  whisper_of_the_dread: '7.41',
  dagger_of_ristul: '7.42',
  duelist_gloves: '7.42',
  occult_bracelet: '7.42',
  essence_ring: '7.42',
  medallion_of_courage: '7.42',
  poor_mans_shield: '7.42',
  searing_signet: '7.42',
  cloak_of_flames: '7.42',
  flayers_bota: '7.42',
  giant_maul: '7.42',
  unrelenting_eye: '7.42',
  spider_legs: '7.42',
  stygian_desolator: '7.42',
};

/** Real zero-cost shop / consumable items that should stay in the generation pool. */
const ALLOWED_FREE_KEYS = new Set([
  'ward_observer',
  'famango',
  'great_famango',
  'greater_famango',
]);

/** Items whose OpenDota category is missing or outdated. */
const CATEGORY_OVERRIDES: Record<string, ItemCategory> = {
  trident: 'artifact',
  berserkers_sabatons: 'epic',
  harpoon: 'epic',
  bloodslinger: 'component',
  shadow_amulet: 'component',
  wizard_hat: 'component',
  diffusal_blade: 'artifact',
  aghanims_shard: 'consumable',
};

const KNOWN_CATEGORIES = new Set<ItemCategory>([
  'consumable',
  'component',
  'common',
  'rare',
  'epic',
  'artifact',
  'secret_shop',
]);

const VALID_ROLES = new Set<HeroRole>([
  'Carry',
  'Escape',
  'Nuker',
  'Initiator',
  'Durable',
  'Disabler',
  'Pusher',
  'Support',
]);

export function stripHtml(input: string): string {
  return input
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\s*\/\s*h1\s*>/gi, '')
    .replace(/<\s*h1[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanName(input: string | null | undefined): string {
  return (input ?? '').replace(/\s+/g, ' ').trim();
}

function stripHeroMarkers(input: string | null | undefined): string {
  return cleanName((input ?? '').replace(/#\|[^|]*\|#/g, ''));
}

function hasCyrillic(value: string): boolean {
  return /[А-Яа-яЁё]/.test(value);
}

function titleCaseFromKey(key: string): string {
  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function normalizeQual(qual: string | null | undefined): string | null {
  if (!qual) return null;
  const first = qual.split(';')[0]?.trim().toLowerCase();
  return first || null;
}

function guessCategory(cost: number | null): ItemCategory {
  if (cost === null) return 'other';
  if (cost <= 1500) return 'component';
  if (cost <= 3000) return 'rare';
  if (cost <= 5000) return 'epic';
  return 'artifact';
}

const ABILITY_TYPE_LABELS: Record<string, string> = {
  active: 'Active',
  passive: 'Passive',
  use: 'Use',
  toggle: 'Toggle',
  aura: 'Aura',
};

/** Builds an English description out of OpenDota ability blocks. */
function buildEnglishDescription(od: RawOdItem | undefined): string {
  if (!od) return '';
  const blocks: string[] = [];
  for (const ability of od.abilities ?? []) {
    if (!ability || !ability.description) continue;
    const prefix = ability.type
      ? `${ABILITY_TYPE_LABELS[ability.type.toLowerCase()] ?? titleCaseFromKey(ability.type)}${ability.title ? `: ${ability.title}` : ''}`
      : ability.title ?? '';
    const text = stripHtml(String(ability.description));
    blocks.push(prefix ? `${prefix}\n${text}` : text);
  }
  for (const hint of od.hint ?? []) {
    if (hint) blocks.push(stripHtml(hint));
  }
  return blocks.join('\n\n').trim();
}

/** Replaces %placeholder% tokens in Valve tooltip templates with current values. */
export function interpolateDescription(template: string, attribs: ItemAttribute[], raw: RawOdItem | undefined): string {
  const values = new Map<string, string>();
  for (const attr of attribs) {
    values.set(attr.key.toLowerCase(), attr.value);
  }
  if (typeof raw?.cd === 'number') values.set('abilitycooldown', String(raw.cd));
  if (typeof raw?.mc === 'number') values.set('abilitymanacost', String(raw.mc));
  if (typeof raw?.mc === 'number') values.set('abilityhealthcost', String(raw.mc));
  if (typeof raw?.charges === 'number') values.set('abilitycharges', String(raw.charges));
  if (!values.has('abilitycastrange')) {
    const castRange = attribs.find((a) => /cast_range|castrange/i.test(a.key));
    if (castRange) values.set('abilitycastrange', castRange.value);
  }
  if (!values.has('abilitychannel_time')) values.set('abilitychannel_time', '0');

  let text = template.replace(/%([A-Za-z0-9_]+)%/g, (_match, token: string) => {
    const lower = token.toLowerCase();
    return values.get(lower) ?? values.get(token) ?? '';
  });
  // Valve uses %% to escape a literal percent sign.
  text = text.replace(/%%/g, '%');
  text = text
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([,.;:!?])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return stripHtml(text);
}

function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const clean = path.split('?')[0] ?? path;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${IMAGE_CDN}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

/* ----------------------------- Items ----------------------------- */

export interface MergedItemsResult {
  items: Item[];
  localizedItems: number;
}

/** A few retired rows may disappear from Valve's item list but remain in OpenDota constants. */
const RETIRED_FEED_BACKFILL: Array<{
  key: keyof typeof REMOVED_IN_PATCH | keyof typeof NEUTRAL_REMOVED_IN_PATCH;
  id: number;
  name: string;
  neutral: boolean;
}> = [
  { key: 'cornucopia', id: 1125, name: 'Cornucopia', neutral: false },
  { key: 'eternal_shroud', id: 692, name: 'Eternal Shroud', neutral: false },
  { key: 'javelin', id: 7, name: 'Javelin', neutral: false },
  { key: 'helm_of_the_overlord', id: 635, name: 'Helm of the Overlord', neutral: false },
  { key: 'angels_demise', id: 1808, name: 'Khanda', neutral: false },
  { key: 'whisper_of_the_dread', id: 1158, name: 'Whisper of the Dread', neutral: true },
  { key: 'dagger_of_ristul', id: 1077, name: 'Dagger of Ristul', neutral: true },
  { key: 'duelist_gloves', id: 2097, name: 'Duelist Gloves', neutral: true },
  { key: 'occult_bracelet', id: 947, name: 'Occult Bracelet', neutral: true },
  { key: 'essence_ring', id: 359, name: 'Essence Ring', neutral: true },
  { key: 'medallion_of_courage', id: 187, name: 'Medallion of Courage', neutral: true },
  { key: 'poor_mans_shield', id: 71, name: "Poor Man's Shield", neutral: true },
  { key: 'searing_signet', id: 1604, name: 'Searing Signet', neutral: true },
  { key: 'cloak_of_flames', id: 574, name: 'Cloak of Flames', neutral: true },
  { key: 'flayers_bota', id: 1721, name: "Flayer's Bota", neutral: true },
  { key: 'giant_maul', id: 1643, name: "Giant's Maul", neutral: true },
  { key: 'unrelenting_eye', id: 1598, name: 'Unrelenting Eye', neutral: true },
  { key: 'spider_legs', id: 326, name: 'Spider Legs', neutral: true },
  { key: 'stygian_desolator', id: 292, name: 'Stygian Desolator', neutral: true },
];

export function mergeItems(feedItems: RawFeedItem[], odItems: Record<string, RawOdItem>): MergedItemsResult {
  const feedByKey = new Map<string, RawFeedItem>();
  const feedById = new Map<number, RawFeedItem>();
  for (const entry of feedItems) {
    if (!entry?.name?.startsWith('item_')) continue;
    const key = entry.name.slice('item_'.length);
    feedByKey.set(key, entry);
    feedById.set(entry.id, entry);
  }

  // Recipe entries in Valve's feed reference component item ids.
  const recipeComponents = new Map<string, string[]>();
  for (const entry of feedItems) {
    const key = entry.name.slice('item_'.length);
    if (!key.startsWith('recipe_')) continue;
    const components: string[] = [];
    for (const recipe of entry.recipes ?? []) {
      for (const id of recipe.items ?? []) {
        const component = feedById.get(id);
        if (!component) continue;
        const componentKey = component.name.slice('item_'.length);
        if (componentKey.startsWith('recipe_') || componentKey === key) continue;
        components.push(componentKey);
      }
    }
    if (components.length) recipeComponents.set(key, components);
  }

  const items: Item[] = [];
  let localizedItems = 0;

  for (const entry of feedItems) {
    if (!entry?.name?.startsWith('item_')) continue;
    const key = entry.name.slice('item_'.length);
    const od = odItems[key];
    const isRecipe = key.startsWith('recipe_');
    const isEnhancement = key.startsWith('enhancement_');
    const loc = localizationItems[key];
    const nameEn = cleanName(entry.name_english_loc) || cleanName(od?.dname) || cleanName(entry.name_loc) || titleCaseFromKey(key);
    const nameRuRaw = cleanName(entry.name_loc);
    const nameRu = hasCyrillic(nameRuRaw) && !isRecipe ? nameRuRaw : nameEn;

    if (!nameEn) continue;

    const tier = typeof entry.neutral_item_tier === 'number' ? entry.neutral_item_tier : -1;
    const isNeutral = tier >= 0 || NEUTRAL_ONLY_KEYS.has(key);
    const cost = typeof od?.cost === 'number' ? od.cost : null;

    let category: ItemCategory;
    if (isNeutral) {
      category = 'neutral';
    } else if (CATEGORY_OVERRIDES[key]) {
      category = CATEGORY_OVERRIDES[key] as ItemCategory;
    } else {
      const qual = normalizeQual(od?.qual);
      category = qual && KNOWN_CATEGORIES.has(qual as ItemCategory) ? (qual as ItemCategory) : guessCategory(cost);
    }

    const removedInPatch = REMOVED_IN_PATCH[key];
    // Valve's feed can leave a cycled neutral artifact record with tier -1.
    // Keep the patch status independent of the current feed tier so stale rows
    // cannot silently re-enter the shop-item generator.
    const neutralRemovedInPatch = NEUTRAL_REMOVED_IN_PATCH[key];
    const service = isRecipe || isEnhancement || SERVICE_KEYS.has(key) || UNAVAILABLE_KEYS.has(key);
    const removedNeutral = REMOVED_NEUTRAL_ONLY_KEYS.has(key);
    const available =
      !service &&
      !removedInPatch &&
      !neutralRemovedInPatch &&
      !removedNeutral &&
      (isNeutral || ALLOWED_FREE_KEYS.has(key) || (cost !== null && cost > 0));
    const availabilityStatus = available
      ? isNeutral
        ? 'neutral'
        : 'shop'
      : removedNeutral
        ? 'neutral-removed'
        : removedInPatch
          ? 'removed'
        : 'service-unavailable';
    const patchRemovedIn = removedNeutral ? neutralRemovedInPatch : removedInPatch;

    const attribs: ItemAttribute[] = (od?.attrib ?? [])
      .filter((attr) => attr && attr.key)
      .map((attr) => ({
        key: String(attr.key),
        value: attr.value === undefined || attr.value === null ? '' : String(attr.value),
        ...(attr.display ? { display: String(attr.display) } : {}),
      }));

    const notesEn = (od?.notes ? stripHtml(String(od.notes)) : '')
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const descriptionEn = buildEnglishDescription(od);
    const localizedDescription = loc?.d ? interpolateDescription(loc.d, attribs, od) : '';
    const description = localizedDescription || descriptionEn;
    if (localizedDescription) localizedItems += 1;

    let components: string[] = [];
    const rawComponents = (od?.components ?? []).filter((c): c is string => Boolean(c));
    if (rawComponents.length) {
      components = rawComponents.filter((c) => !c.startsWith('recipe_') && (feedByKey.has(c) || Boolean(odItems[c])));
    } else if (recipeComponents.has(`recipe_${key}`)) {
      components = recipeComponents.get(`recipe_${key}`) ?? [];
    }
    components = Array.from(new Set(components.filter((c) => c !== key)));

    const behavior = Array.isArray(od?.behavior)
      ? od.behavior.filter((b): b is string => Boolean(b))
      : od?.behavior
        ? [String(od.behavior)]
        : [];

    items.push({
      key,
      id: entry.id,
      name: nameRu,
      nameRu,
      nameEn,
      cost,
      category,
      isNeutral,
      // Valve's feed uses zero-based tiers (0–3); users see familiar tiers 1–4.
      neutralTier: isNeutral ? tier + 1 : -1,
      image: imageUrl(od?.img),
      description,
      descriptionEn,
      lore: loc?.l || stripHtml(String(od?.lore ?? '')),
      loreEn: stripHtml(String(od?.lore ?? '')),
      notes: loc?.n?.length ? loc.n : notesEn,
      notesEn,
      components,
      attribs,
      behavior,
      manaCost: typeof od?.mc === 'number' ? od.mc : false,
      cooldown: typeof od?.cd === 'number' ? od.cd : false,
      charges: typeof od?.charges === 'number' ? od.charges : false,
      available,
      service,
      availabilityStatus,
      ...(patchRemovedIn ? { removedInPatch: removedInPatch ?? patchRemovedIn } : {}),
      ...(removedNeutral && neutralRemovedInPatch ? { neutralRemovedInPatch } : {}),
      ...(available ? {} : { unavailableReason: service ? 'service' : 'unavailable' }),
    });
  }

  const existingKeys = new Set(items.map((item) => item.key));
  for (const retired of RETIRED_FEED_BACKFILL) {
    if (existingKeys.has(retired.key)) continue;
    const patch = retired.neutral ? NEUTRAL_REMOVED_IN_PATCH[retired.key] : REMOVED_IN_PATCH[retired.key];
    const item: Item = {
      key: retired.key,
      id: retired.id,
      name: retired.name,
      nameRu: retired.name,
      nameEn: retired.name,
      cost: odItems[retired.key]?.cost ?? 0,
      category: retired.neutral ? 'neutral' : 'other',
      isNeutral: retired.neutral,
      neutralTier: retired.neutral ? 0 : -1,
      image: imageUrl(odItems[retired.key]?.img),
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
      available: false,
      service: false,
      availabilityStatus: retired.neutral ? 'neutral-removed' : 'removed',
      removedInPatch: patch,
      ...(retired.neutral ? { neutralRemovedInPatch: patch } : {}),
      unavailableReason: 'unavailable',
    };
    items.push(item);
    existingKeys.add(retired.key);
  }

  for (const unavailable of UNAVAILABLE_SHOP_BACKFILL) {
    if (existingKeys.has(unavailable.key)) continue;
    items.push({
      key: unavailable.key,
      id: unavailable.id,
      name: unavailable.name,
      nameRu: unavailable.name,
      nameEn: unavailable.name,
      cost: null,
      category: 'other',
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
      available: false,
      service: true,
      availabilityStatus: 'service-unavailable',
      unavailableReason: 'service',
    });
    existingKeys.add(unavailable.key);
  }

  items.sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1;
    if (a.isNeutral !== b.isNeutral) return a.isNeutral ? 1 : -1;
    if (a.isNeutral && b.isNeutral && a.neutralTier !== b.neutralTier) return a.neutralTier - b.neutralTier;
    return a.nameEn.localeCompare(b.nameEn, 'en');
  });

  return { items, localizedItems };
}

/* ----------------------------- Heroes ----------------------------- */

function normalizeAttribute(od: RawOdHero | undefined, feed: RawFeedHero | undefined): HeroAttribute {
  const raw = od?.primary_attr?.toLowerCase();
  if (raw === 'str' || raw === 'agi' || raw === 'int' || raw === 'all') return raw;
  switch (feed?.primary_attr) {
    case 0:
      return 'str';
    case 1:
      return 'agi';
    case 2:
      return 'int';
    case 3:
      return 'all';
    default:
      return 'all';
  }
}

function clampComplexity(value: number | undefined): 1 | 2 | 3 {
  if (value === 1 || value === 2 || value === 3) return value;
  return 2;
}

export function mergeHeroes(feedHeroes: RawFeedHero[], odHeroes: Record<string, RawOdHero>): Hero[] {
  const odByName = new Map<string, RawOdHero>();
  for (const hero of Object.values(odHeroes)) {
    if (hero?.name) odByName.set(hero.name, hero);
  }
  const heroes: Hero[] = [];

  for (const entry of feedHeroes) {
    if (!entry?.name?.startsWith('npc_dota_hero_')) continue;
    const key = entry.name.replace('npc_dota_hero_', '');
    const od = odByName.get(entry.name) ?? odHeroes[String(entry.id)];
    const nameEn =
      stripHeroMarkers(entry.name_english_loc) || cleanName(od?.localized_name) || stripHeroMarkers(entry.name_loc) || titleCaseFromKey(key);
    if (!nameEn) continue;
    const nameLoc = stripHeroMarkers(entry.name_loc);
    const nameRu = hasCyrillic(nameLoc) ? nameLoc : nameEn;
    const image = imageUrl(od?.img) ?? `${IMAGE_CDN}/apps/dota2/images/dota_react/heroes/${key}.png`;
    const icon = imageUrl(od?.icon) ?? `${IMAGE_CDN}/apps/dota2/images/dota_react/heroes/icons/${key}.png`;
    const num = (value: number | undefined, fallback = 0): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

    const roles = (od?.roles ?? []).filter((role): role is HeroRole => VALID_ROLES.has(role as HeroRole));

    heroes.push({
      key,
      id: entry.id,
      name: nameRu,
      nameEn,
      primaryAttr: normalizeAttribute(od, entry),
      attackType: (od?.attack_type === 'Ranged' ? 'Ranged' : 'Melee') as AttackType,
      roles,
      complexity: clampComplexity(entry.complexity ?? 2),
      image,
      icon,
      stats: {
        baseHealth: num(od?.base_health, 120),
        baseMana: num(od?.base_mana, 75),
        baseArmor: num(od?.base_armor, 0),
        baseAttackMin: num(od?.base_attack_min, 0),
        baseAttackMax: num(od?.base_attack_max, 0),
        moveSpeed: num(od?.move_speed, 300),
        attackRange: num(od?.attack_range, 150),
        str: num(od?.base_str),
        agi: num(od?.base_agi),
        int: num(od?.base_int),
        strGain: num(od?.str_gain),
        agiGain: num(od?.agi_gain),
        intGain: num(od?.int_gain),
      },
      available: true,
    });
  }

  heroes.sort((a, b) => a.nameEn.localeCompare(b.nameEn, 'en'));
  return heroes;
}

/* ----------------------------- Versioning & meta ----------------------------- */

export function computeVersion(items: Item[], heroes: Hero[]): string {
  const payload = JSON.stringify({
    items: items.map((i) => [i.id, i.key, i.nameEn, i.cost, i.category, i.available]),
    heroes: heroes.map((h) => [h.id, h.key, h.nameEn, h.primaryAttr, h.complexity]),
  });
  return createHash('sha1').update(payload).digest('hex').slice(0, 12);
}

function refOf(item: Item): EntityRef {
  return { key: item.key, id: item.id, name: item.nameEn };
}

function heroRefOf(hero: Hero): EntityRef {
  return { key: hero.key, id: hero.id, name: hero.nameEn };
}

export function diffEntities<T extends { key: string; id: number }>(
  before: T[],
  after: T[],
  toRef: (value: T) => EntityRef,
): { added: EntityRef[]; removed: EntityRef[] } {
  const beforeKeys = new Map(before.map((x) => [x.key, x]));
  const afterKeys = new Map(after.map((x) => [x.key, x]));
  const added = after.filter((x) => !beforeKeys.has(x.key)).map(toRef);
  const removed = before.filter((x) => !afterKeys.has(x.key)).map(toRef);
  return { added, removed };
}

export function emptyChanges(now: string, baseline: boolean): SyncChanges {
  return {
    baseline,
    detectedAt: now,
    addedItems: [],
    removedItems: [],
    addedHeroes: [],
    removedHeroes: [],
  };
}

export function computeChanges(previousItems: Item[], previousHeroes: Hero[], items: Item[], heroes: Hero[], baseline: boolean, now: string): SyncChanges {
  if (baseline) return emptyChanges(now, true);
  const itemDiff = diffEntities(previousItems, items, refOf);
  const heroDiff = diffEntities(previousHeroes, heroes, heroRefOf);
  return {
    baseline: false,
    detectedAt: now,
    addedItems: itemDiff.added,
    removedItems: itemDiff.removed,
    addedHeroes: heroDiff.added,
    removedHeroes: heroDiff.removed,
  };
}

export function hasChanges(changes: SyncChanges): boolean {
  return (
    changes.addedItems.length + changes.removedItems.length + changes.addedHeroes.length + changes.removedHeroes.length > 0
  );
}

export function buildMeta(params: {
  version: string;
  previousMeta?: DotaMeta | null;
  items: Item[];
  heroes: Hero[];
  localizedItems: number;
  now: string;
  lastSyncAt: string;
  lastAttemptAt: string;
  lastSyncOk: boolean;
  lastError: string | null;
  syncIntervalMs: number;
  sources: SyncSourceStatus[];
  changes: SyncChanges;
  syncHistory: SyncLogEntry[];
  source: 'live' | 'cache';
}): DotaMeta {
  const availableItems = params.items.filter((i) => i.available);
  const regularItems = availableItems.filter((i) => !i.isNeutral).length;
  const neutralItems = availableItems.filter((i) => i.isNeutral).length;
  return {
    schemaVersion: 1,
    version: params.version,
    generatedAt: params.now,
    lastSyncAt: params.lastSyncAt,
    lastAttemptAt: params.lastAttemptAt,
    nextSyncAt: new Date(Date.parse(params.lastAttemptAt) + params.syncIntervalMs).toISOString(),
    syncIntervalMs: params.syncIntervalMs,
    lastSyncOk: params.lastSyncOk,
    lastError: params.lastError,
    counts: {
      items: availableItems.length,
      heroes: params.heroes.filter((h) => h.available).length,
      regularItems,
      neutralItems,
      itemsInPool: availableItems.length,
      heroesInPool: params.heroes.filter((h) => h.available).length,
      localizedItems: params.localizedItems,
    },
    sources: params.sources,
    changes: params.changes,
    syncHistory: params.syncHistory.slice(0, 20),
    source: params.source,
  };
}
