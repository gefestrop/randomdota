import type { ItemAttribute } from '../../shared/types';
import type { Language } from './i18n';

const RU_DISPLAY: Record<string, string> = {
  '+ {value} Agility': '+ {value} к ловкости',
  '+ {value} All Attributes': '+ {value} ко всем характеристикам',
  '+ {value} Area of Effect': '+ {value} к радиусу действия',
  '+ {value} Armor': '+ {value} к броне',
  '+ {value} Attack Range (Melee Only)': '+ {value} к дальности атаки (только ближний бой)',
  '+ {value} Attack Range (Ranged Only)': '+ {value} к дальности атаки (только дальний бой)',
  '+ {value} Attack Speed': '+ {value} к скорости атаки',
  '+ {value} Bonus Night Vision': '+ {value} к ночному обзору',
  '+ {value} Cast Range': '+ {value} к дальности применения',
  '+ {value} Damage': '+ {value} к урону',
  '+ {value} Health': '+ {value} к здоровью',
  '+ {value} Health Regeneration': '+ {value} к восстановлению здоровья',
  '+ {value} Intelligence': '+ {value} к интеллекту',
  '+ {value} Magic Damage Attack': '+ {value} к магическому урону от атак',
  '+ {value} Mana': '+ {value} к мане',
  '+ {value} Mana Regeneration': '+ {value} к восстановлению маны',
  '+ {value} Move Speed (Melee Heroes)': '+ {value} к скорости передвижения (герои ближнего боя)',
  '+ {value} Move Speed (Ranged Heroes)': '+ {value} к скорости передвижения (герои дальнего боя)',
  '+ {value} Movement Speed': '+ {value} к скорости передвижения',
  '+ {value} Projectile Speed': '+ {value} к скорости снаряда',
  '+ {value} Selected Attribute': '+ {value} к выбранной характеристике',
  '+ {value} Strength': '+ {value} к силе',
  '+ {value}% Cast Speed Bonus': '+ {value}% к скорости применения',
  '+ {value}% Cooldown Reduction': '+ {value}% к сокращению перезарядки',
  '+ {value}% Evasion': '+ {value}% к уклонению',
  '+ {value}% Health Regen and Lifesteal Amp': '+ {value}% к усилению восстановления здоровья и вампиризма',
  '+ {value}% Health Restoration': '+ {value}% к восстановлению здоровья',
  '+ {value}% Lifesteal': '+ {value}% к вампиризму',
  '+ {value}% Magic Resistance': '+ {value}% к сопротивлению магии',
  '+ {value}% Mana Cost/Mana Loss Reduction': '+ {value}% к снижению затрат и потерь маны',
  '+ {value}% Mana Regen Amplification': '+ {value}% к усилению восстановления маны',
  '+ {value}% Max Health Regen': '+ {value}% к максимальному восстановлению здоровья',
  '+ {value}% Model Scale': '+ {value}% к размеру модели',
  '+ {value}% Movement Speed': '+ {value}% к скорости передвижения',
  '+ {value}% Slow Resistance': '+ {value}% к сопротивлению замедлению',
  '+ {value}% Spell Amplification': '+ {value}% к усилению заклинаний',
  '+ {value}% Spell Lifesteal': '+ {value}% к вампиризму от заклинаний',
  '+ {value}% Status Resistance': '+ {value}% к сопротивлению эффектам',
  'COOLDOWN: {value}': 'ПЕРЕЗАРЯДКА: {value}',
  'FADE TIME: {value}': 'ВРЕМЯ ЗАТУХАНИЯ: {value}',
  'FORCED MOVEMENT REDUCTION: {value}%': 'СНИЖЕНИЕ ВЫНУЖДЕННОГО ПЕРЕМЕЩЕНИЯ: {value}%',
  'MOVEMENT SLOW: {value}%': 'ЗАМЕДЛЕНИЕ ПЕРЕДВИЖЕНИЯ: {value}%',
  'OBSERVER DURATION (MINUTES): {value}': 'ВРЕМЯ ЖИЗНИ ОБЗОРНОГО ВАРДА (МИН): {value}',
  'OBSERVER VISION RANGE: {value}': 'РАДИУС ОБЗОРА ОБЗОРНОГО ВАРДА: {value}',
  'SENTRY DURATION (MINUTES): {value}': 'ВРЕМЯ ЖИЗНИ СЕНТРИ (МИН): {value}',
  'SENTRY TRUE SIGHT RANGE: {value}': 'РАДИУС ИСТИННОГО ЗРЕНИЯ СЕНТРИ: {value}',
  'TOWN PORTAL SCROLL CHANNEL TIME: {value}': 'ВРЕМЯ ПРИМЕНЕНИЯ СВИТКА ПОРТАЛА: {value}',
  'TOWN PORTAL SCROLL COOLDOWN: {value}': 'ПЕРЕЗАРЯДКА СВИТКА ПОРТАЛА: {value}',
};

const NOISE_KEYS = new Set(['max_level']);

export function humanizeAttribKey(key: string): string {
  return key
    .replace(/^tooltip_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export interface FormattedAttrib {
  key: string;
  isTemplate: boolean;
  label: string;
  value: string;
}

export function formatItemAttribs(attribs: readonly ItemAttribute[], language: Language): FormattedAttrib[] {
  return attribs
    .filter((attrib) => !NOISE_KEYS.has(attrib.key))
    .map((attrib) => {
      if (attrib.display) {
        const template = language === 'ru' ? (RU_DISPLAY[attrib.display] ?? attrib.display) : attrib.display;
        return {
          key: attrib.key,
          isTemplate: true,
          label: template.replace('{value}', attrib.value),
          value: attrib.value,
        };
      }
      return {
        key: attrib.key,
        isTemplate: false,
        label: humanizeAttribKey(attrib.key),
        value: attrib.value,
      };
    })
    .sort((a, b) => Number(b.isTemplate) - Number(a.isTemplate));
}
