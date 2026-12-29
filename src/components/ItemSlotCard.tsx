import { Ban, Coins, Pin, PinOff, RefreshCw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Item } from '../../shared/types';
import { itemName } from '../lib/entities';
import { formatNumber } from '../lib/format';
import { useT } from '../lib/i18n';
import { CategoryBadge } from './badges';
import { ItemArt } from './ItemArt';

interface ItemSlotCardProps {
  item: Item | null | undefined;
  heading: string;
  pinned?: boolean;
  onPin?: () => void;
  onReroll?: () => void;
  onExclude?: () => void;
  onOpen?: () => void;
  rerollDisabled?: boolean;
}

/** Result slot for item generators and builds: artwork, name, cost, category, pin / reroll / exclude. */
export function ItemSlotCard({
  item,
  heading,
  pinned = false,
  onPin,
  onReroll,
  onExclude,
  onOpen,
  rerollDisabled = false,
}: ItemSlotCardProps) {
  const { t, language, locale } = useT();
  const itemKey = item?.key ?? null;
  const previousKey = useRef<string | null>(itemKey);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (previousKey.current !== null && itemKey !== null && previousKey.current !== itemKey) {
      setFlash(true);
      const timer = window.setTimeout(() => setFlash(false), 420);
      previousKey.current = itemKey;
      return () => window.clearTimeout(timer);
    }
    previousKey.current = itemKey;
    return undefined;
  }, [itemKey]);

  if (!item) {
    return (
      <article className="slot-card flex flex-col border-dashed !border-white/12 !bg-white/[0.02]">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="truncate text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#8f98ab]">{heading}</span>
        </div>
        <div className="slot-icon-wrap flex items-center justify-center !border-dashed">
          <Sparkles size={26} className="text-white/25" aria-hidden="true" />
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm font-bold text-white/40">
          <span className="h-1.5 w-1.5 rounded-full bg-white/25" aria-hidden="true" />
          {t('common.loading')}
        </div>
        <div className="mt-3.5 border-t border-white/[0.06] pt-3 text-xs text-[#7f8798]">—</div>
      </article>
    );
  }

  const name = itemName(item, language);
  const costLabel = item.cost && item.cost > 0 ? formatNumber(item.cost, locale) : t('common.free');

  return (
    <article className={`slot-card flex flex-col ${pinned ? 'is-pinned' : ''} ${flash ? 'is-rolling' : ''}`}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="truncate text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#8f98ab]">{heading}</span>
        {pinned && (
          <span className="chip chip-gold !min-h-[1.45rem] !gap-1 !px-2 !text-[0.62rem]">
            <Pin size={10} aria-hidden="true" />
            {t('common.pinned')}
          </span>
        )}
      </div>

      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="group block w-full rounded-[0.95rem] text-left outline-none"
          aria-label={`${name} — ${t('common.details')}`}
          title={t('common.details')}
        >
          <ItemArt item={item} className="slot-icon-wrap !rounded-[0.95rem]" imgClassName="p-2 transition-transform duration-500 group-hover:scale-[1.06]" />
        </button>
      ) : (
        <ItemArt item={item} className="slot-icon-wrap" imgClassName="p-2" />
      )}

      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          {onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              className="block max-w-full truncate rounded text-left text-[0.93rem] font-extrabold leading-snug text-white transition-colors hover:text-amber-100"
            >
              {name}
            </button>
          ) : (
            <p className="truncate text-[0.93rem] font-extrabold leading-snug text-white">{name}</p>
          )}
          <p className="mt-1 flex items-center gap-1 text-xs font-extrabold text-amber-200/95">
            <Coins size={12} aria-hidden="true" />
            {costLabel}
          </p>
        </div>
        <div className="shrink-0 pt-0.5">
          <CategoryBadge category={item.category} isNeutral={item.isNeutral} neutralTier={item.neutralTier} />
        </div>
      </div>

      <div className="mt-3.5 flex items-center gap-1.5 border-t border-white/[0.07] pt-3">
        <button
          type="button"
          onClick={onPin}
          disabled={!onPin}
          className={`icon-btn ${pinned ? 'is-pinned' : ''}`}
          aria-pressed={pinned}
          aria-label={pinned ? t('common.unpin') : t('common.pin')}
          title={pinned ? t('common.unpin') : t('common.pin')}
        >
          {pinned ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={onReroll}
          disabled={!onReroll || rerollDisabled || pinned}
          className="icon-btn"
          aria-label={t('common.rerollSlot')}
          title={pinned ? t('common.pinned') : t('gen.items.singleRoll')}
        >
          <RefreshCw size={15} aria-hidden="true" />
        </button>
        {onExclude && (
          <button
            type="button"
            onClick={onExclude}
            className="icon-btn ml-auto hover:!border-rose-400/45 hover:!bg-rose-500/15 hover:!text-rose-200"
            aria-label={t('common.exclude')}
            title={t('common.exclude')}
          >
            <Ban size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
