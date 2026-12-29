import type { ChallengeResult, DotaDatabase, Hero, HeroLite, HeroStats, ItemLite } from '../../shared/types';
import { itemName } from './entities';
import { formatNumber } from './format';
import { getT, type Language } from './i18n';

export function itemLookup(db: DotaDatabase): Map<string, ItemLite> {
  return new Map(db.items.map((item) => [item.key, item]));
}

export function heroLookup(db: DotaDatabase): Map<number, HeroLite> {
  return new Map(db.heroes.map((hero) => [hero.id, hero]));
}

export function costText(cost: number | null | undefined, locale: string): string {
  return cost && cost > 0 ? formatNumber(cost, locale) : '0';
}

function itemLine(index: number, item: ItemLite, language: Language, locale: string): string {
  return `${index + 1}. ${itemName(item, language)} — ${costText(item.cost, locale)}`;
}

function heroLine(hero: HeroLite, t: ReturnType<typeof getT>): string {
  return `${hero.nameEn} (${t(`attr.${hero.primaryAttr}`)} · ${t(`attack.${hero.attackType}`)})`;
}

export function copyItemsText(
  db: DotaDatabase,
  slots: readonly string[],
  neutral: string | null,
  language: Language,
  locale: string,
): string {
  const t = getT(language);
  const items = itemLookup(db);
  const lines: string[] = [];
  lines.push(`Dota Random — ${t('gen.items.genTitle')}`);
  let total = 0;
  slots.forEach((key, index) => {
    const item = items.get(key);
    if (!item) return;
    total += item.cost ?? 0;
    lines.push(itemLine(index, item, language, locale));
  });
  if (neutral) {
    const neutralItem = items.get(neutral);
    if (neutralItem) {
      total += neutralItem.cost ?? 0;
      lines.push(`${t('common.neutralSlot')}: ${itemName(neutralItem, language)}`);
    }
  }
  lines.push(`${t('common.totalCost')}: ${formatNumber(total, locale)}`);
  return lines.join('\n');
}

export function heroLevelHealth(stats: Pick<HeroStats, 'baseHealth' | 'str'>): number {
  // Dota 2: each point of strength grants 22 health.
  return stats.baseHealth + stats.str * 22;
}

export function heroLevelMana(stats: Pick<HeroStats, 'baseMana' | 'int'>): number {
  // Dota 2: each point of intelligence grants 12 mana.
  return stats.baseMana + stats.int * 12;
}

export function copyHeroText(hero: Hero, language: Language): string {
  const t = getT(language);
  const lines = [
    `Dota Random — ${t('gen.hero.genTitle')}`,
    heroLine(hero, t),
    `${t('gen.hero.roles')}: ${hero.roles.map((role) => t(`role.${role}`)).join(', ')}`,
    `${t('gen.hero.stats')}: ${t('gen.hero.health')} ${heroLevelHealth(hero.stats)} · ${t('gen.hero.mana')} ${heroLevelMana(hero.stats)} · ${t('gen.hero.armor')} ${hero.stats.baseArmor} · ${t('gen.hero.damage')} ${hero.stats.baseAttackMin}–${hero.stats.baseAttackMax} · ${t('gen.hero.speed')} ${hero.stats.moveSpeed} · ${t('gen.hero.range')} ${hero.stats.attackRange}`,
  ];
  return lines.join('\n');
}

export function copyBuildText(
  hero: HeroLite,
  items: readonly ItemLite[],
  neutral: ItemLite | null,
  totalCost: number,
  language: Language,
  locale: string,
): string {
  const t = getT(language);
  const lines: string[] = [];
  lines.push(`Dota Random — ${t('gen.build.copyHeader')}`);
  lines.push(`${t('gen.build.copyHero')}: ${heroLine(hero, t)}`);
  lines.push(`${t('gen.build.copyItems')}:`);
  items.forEach((item, index) => lines.push(itemLine(index, item, language, locale)));
  lines.push(`${t('gen.build.copyNeutral')}: ${neutral ? itemName(neutral, language) : t('gen.build.noNeutral')}`);
  lines.push(`${t('gen.build.copyCost')}: ${formatNumber(totalCost, locale)}`);
  return lines.join('\n');
}

export function copyChallengeText(result: ChallengeResult, language: Language, locale: string): string {
  const t = getT(language);
  const title = language === 'ru' ? result.titleRu : result.titleEn;
  const lines: string[] = [];
  lines.push(`Dota Random — ${t('challenges.genTitle')}`);
  lines.push(`${title} · ${t(`difficulty.${result.difficulty}`)}`);
  lines.push('');
  lines.push(`${t('gen.build.copyHero')}: ${heroLine(result.hero, t)}`);
  lines.push(`${t('gen.build.copyItems')}:`);
  result.items.forEach((item, index) => lines.push(itemLine(index, item, language, locale)));
  if (result.neutral) {
    lines.push(`${t('common.neutralSlot')}: ${itemName(result.neutral, language)}`);
  }
  lines.push(`${t('common.totalCost')}: ${formatNumber(result.totalCost, locale)}`);
  lines.push('');
  lines.push(`${t('challenges.rules')}:`);
  for (const rule of result.rules) {
    lines.push(`• ${language === 'ru' ? rule.labelRu : rule.labelEn}`);
  }
  return lines.join('\n');
}
