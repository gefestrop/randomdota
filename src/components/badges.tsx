import { Star } from 'lucide-react';
import type { HeroAttribute, ItemCategory } from '../../shared/types';
import { useT } from '../lib/i18n';

interface CategoryBadgeProps {
  category: ItemCategory;
  neutralTier?: number;
  isNeutral?: boolean;
}

export function CategoryBadge({ category, neutralTier = 0, isNeutral = false }: CategoryBadgeProps) {
  const { t } = useT();
  const neutral = isNeutral || category === 'neutral';
  const label = t(`cat.${category}`);
  if (neutral) {
    return (
      <span className="chip chip-arcane !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
        {t('cat.neutral')}
        {neutralTier > 0 && <span className="text-amber-200/90">· {t('items.tier')} {neutralTier}</span>}
      </span>
    );
  }
  const tone =
    category === 'epic' || category === 'secret_shop'
      ? 'chip-gold'
      : category === 'rare' || category === 'artifact'
        ? 'chip-arcane'
        : category === 'consumable'
          ? 'chip-success'
          : '';
  return <span className={`chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem] ${tone}`}>{label}</span>;
}

const ATTR_DOT: Record<HeroAttribute, string> = {
  str: 'bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.8)]',
  agi: 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]',
  int: 'bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.8)]',
  all: 'bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.8)]',
};

export function AttrBadge({ attribute }: { attribute: HeroAttribute }) {
  const { t } = useT();
  return (
    <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
      <span className={`h-1.5 w-1.5 rounded-full ${ATTR_DOT[attribute]}`} aria-hidden="true" />
      {t(`attr.${attribute}`)}
    </span>
  );
}

interface ComplexityMeterProps {
  value: 1 | 2 | 3;
  withLabel?: boolean;
  className?: string;
}

const COMPLEXITY_BAR = ['bg-emerald-400', 'bg-amber-300', 'bg-rose-400'];

export function ComplexityMeter({ value, withLabel = false, className = '' }: ComplexityMeterProps) {
  const { t } = useT();
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="inline-flex items-end gap-1" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className={`w-3.5 rounded-full transition-colors ${
              index === 0 ? 'h-2' : index === 1 ? 'h-2.5' : 'h-3'
            } ${index < value ? COMPLEXITY_BAR[index] : 'bg-white/12'}`}
          />
        ))}
      </span>
      {withLabel && (
        <span className="text-xs font-semibold text-[#b3bac9]">
          {t(`complexity.${value}` as 'complexity.1')}
        </span>
      )}
      <span className="sr-only">{t(`complexity.${value}` as 'complexity.1')}</span>
    </span>
  );
}

interface FavoriteButtonProps {
  active: boolean;
  onClick: () => void;
  labelActive: string;
  labelInactive: string;
  className?: string;
  size?: number;
}

export function FavoriteButton({ active, onClick, labelActive, labelInactive, className = '', size = 17 }: FavoriteButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? labelActive : labelInactive}
      title={active ? labelActive : labelInactive}
      className={`icon-btn bg-[#0b0f19]/70 backdrop-blur-md ${active ? 'is-active-gold' : ''} ${className}`}
    >
      <Star size={size} fill={active ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}
