import type { Hero, HeroLite, Item, ItemLite } from '../../shared/types';

export function toItemLite(item: Item): ItemLite {
  return {
    key: item.key,
    id: item.id,
    nameEn: item.nameEn,
    nameRu: item.nameRu,
    image: item.image,
    cost: item.cost,
    category: item.category,
    isNeutral: item.isNeutral,
    neutralTier: item.neutralTier,
  };
}

export function toHeroLite(hero: Hero): HeroLite {
  return {
    id: hero.id,
    key: hero.key,
    nameEn: hero.nameEn,
    image: hero.image,
    icon: hero.icon,
    primaryAttr: hero.primaryAttr,
    attackType: hero.attackType,
    complexity: hero.complexity,
    roles: hero.roles,
  };
}

export function itemName(item: Pick<ItemLite, 'nameRu' | 'nameEn'>, language: 'ru' | 'en'): string {
  return language === 'ru' ? item.nameRu || item.nameEn : item.nameEn;
}

export function heroName(hero: Pick<HeroLite, 'nameEn'>): string {
  return hero.nameEn;
}

export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
