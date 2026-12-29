import type { ItemCategory, ItemLite } from '../../shared/types';
import { itemImageUrl, initials } from '../lib/format';
import { OptimizedImage } from './OptimizedImage';

type ItemArtItem = Pick<ItemLite, 'key' | 'nameEn' | 'nameRu' | 'image' | 'category' | 'isNeutral' | 'neutralTier'>;

const CATEGORY_GRADIENTS: Record<ItemCategory, string> = {
  consumable: 'from-emerald-500/35 via-teal-500/15 to-slate-950',
  component: 'from-sky-500/35 via-indigo-500/15 to-slate-950',
  common: 'from-slate-400/25 via-slate-500/10 to-slate-950',
  rare: 'from-blue-500/40 via-cyan-500/15 to-slate-950',
  epic: 'from-fuchsia-500/40 via-purple-600/20 to-slate-950',
  artifact: 'from-amber-400/40 via-orange-500/20 to-slate-950',
  secret_shop: 'from-rose-500/40 via-pink-600/20 to-slate-950',
  neutral: 'from-teal-400/40 via-cyan-600/20 to-slate-950',
  other: 'from-slate-500/30 via-slate-600/15 to-slate-950',
};

const TWO_WORD_CATEGORIES: ItemCategory[] = ['secret_shop', 'consumable', 'component', 'artifact'];

interface ItemArtProps {
  item: ItemArtItem;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  showWatermark?: boolean;
}

/** Item artwork with category gradient backdrop and a monogram fallback when the CDN image is unavailable. */
export function ItemArt({ item, className, imgClassName = '', eager = false, showWatermark = true }: ItemArtProps) {
  const label = item.nameEn || item.nameRu || item.key;
  const monogram = initials(label);
  const gradient = CATEGORY_GRADIENTS[item.category] ?? CATEGORY_GRADIENTS.other;
  const wrapperClass = className ?? 'slot-icon-wrap';
  const isNeutralLabel =
    item.isNeutral || item.category === 'neutral' || item.neutralTier > 0 ? 'NEUTRAL' : item.category.replace('_', ' ');

  return (
    <div className={`relative isolate overflow-hidden ${wrapperClass}`}>
      <div className={`absolute inset-0 -z-10 bg-gradient-to-br ${gradient}`} aria-hidden="true" />
      {showWatermark && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-5 -right-3 z-0 select-none font-display text-[4.6rem] font-black leading-none text-white/[0.06]"
        >
          {monogram.slice(0, 1)}
        </span>
      )}
      <OptimizedImage
        src={itemImageUrl(item)}
        alt={label}
        eager={eager}
        className={`relative z-10 h-full w-full object-contain ${imgClassName}`}
        fallback={
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 px-2 text-center">
            <span className="font-display text-2xl font-black leading-none text-white/90 drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)] sm:text-3xl">
              {monogram}
            </span>
            <span className="max-w-full truncate text-[9px] font-bold uppercase tracking-[0.22em] text-white/45">
              {isNeutralLabel}
            </span>
          </div>
        }
      />
    </div>
  );
}

export function categoryGradient(category: ItemCategory | 'all'): string {
  if (category === 'all') return 'from-white/15 via-white/5 to-transparent';
  return CATEGORY_GRADIENTS[category] ?? CATEGORY_GRADIENTS.other;
}

export { TWO_WORD_CATEGORIES };
