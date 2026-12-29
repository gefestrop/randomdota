import { Ban, Coins, EyeOff, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import type { Hero, Item } from '../../shared/types';
import { itemName } from '../lib/entities';
import { formatCost } from '../lib/format';
import { useT } from '../lib/i18n';
import { useDataStore } from '../store/useDataStore';
import { AttrBadge, CategoryBadge, ComplexityMeter, FavoriteButton } from './badges';
import { HeroArt } from './HeroArt';
import { ItemArt } from './ItemArt';

/* --------------------------------- ItemCard ------------------------------- */

interface ItemCardProps {
  item: Item;
  favorite: boolean;
  excluded: boolean;
  onOpen: (item: Item) => void;
  onToggleFavorite: (item: Item) => void;
  onToggleExcluded: (item: Item) => void;
}

export function ItemCard({ item, favorite, excluded, onOpen, onToggleFavorite, onToggleExcluded }: ItemCardProps) {
  const { t, language, locale } = useT();
  const db = useDataStore((state) => state.db);
  const name = language === 'ru' ? item.nameRu || item.nameEn : item.nameEn;
  const recipe = useMemo(() => {
    if (item.components.length === 0) return t('items.noRecipe');
    const byKey = new Map((db?.items ?? []).map((candidate) => [candidate.key, candidate]));
    return item.components
      .map((key) => {
        const component = byKey.get(key);
        return component ? itemName(component, language) : key;
      })
      .join(' + ');
  }, [db, item.components, language, t]);
  const costLabel = item.cost && item.cost > 0 ? formatCost(item.cost, locale) : t('common.free');
  const favLabel = favorite ? t('common.removeFavorite') : t('common.addFavorite');

  return (
    <article
      className={`glass glass-hover sheen group relative flex flex-col overflow-hidden rounded-[1.4rem] ${
        excluded ? 'border-rose-400/20 opacity-80' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="flex flex-1 flex-col text-left outline-none"
        aria-label={`${name} — ${t('common.details')}`}
      >
        <div className="p-2.5 pb-0">
          <ItemArt
            item={item}
            className="slot-icon-wrap"
            imgClassName="p-2 transition-transform duration-500 group-hover:scale-[1.06]"
          />
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4 pt-3.5">
          <h3 className="pr-1 text-[0.95rem] font-extrabold leading-snug text-white transition-colors group-hover:text-amber-50">
            {name}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={item.category} isNeutral={item.isNeutral} neutralTier={item.neutralTier} />
            {!item.available && (
              <span className="chip chip-ember !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
                {item.availabilityStatus === 'removed' && item.removedInPatch
                  ? t('items.removedPatch', { patch: item.removedInPatch })
                  : item.availabilityStatus === 'neutral-removed' && (item.neutralRemovedInPatch || item.removedInPatch)
                    ? t('items.neutralRemovedPatch', { patch: item.neutralRemovedInPatch || item.removedInPatch || '' })
                    : t('items.unavailable')}
              </span>
            )}
            {excluded && (
              <span className="chip chip-ember !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
                <EyeOff size={11} aria-hidden="true" />
                {t('common.excludedCount')}
              </span>
            )}
          </div>
          <p className="line-clamp-1 text-[11.5px] leading-relaxed text-[#8690a2]" title={recipe}>
            <span className="font-bold uppercase tracking-wider text-[#6f7a8f]">{t('items.buildsFrom')}: </span>
            {recipe}
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-amber-200/95">
              <Coins size={14} aria-hidden="true" />
              {costLabel}
            </span>
            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#9299a8]">
              ID {item.id}
            </span>
          </div>
          <p className={`flex items-center gap-1.5 text-[11px] font-semibold ${excluded || !item.available ? 'text-rose-300/90' : 'text-emerald-300/80'}`}>
            <span
              className={`h-1.5 w-1.5 rounded-full ${excluded || !item.available ? 'bg-rose-400' : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'}`}
              aria-hidden="true"
            />
            {excluded
              ? t('items.excludedFromPool')
              : !item.available
                ? item.availabilityStatus === 'removed' && item.removedInPatch
                  ? t('items.removedPatch', { patch: item.removedInPatch })
                  : item.availabilityStatus === 'neutral-removed' && (item.neutralRemovedInPatch || item.removedInPatch)
                    ? t('items.neutralRemovedPatch', { patch: item.neutralRemovedInPatch || item.removedInPatch || '' })
                    : t('items.unavailable')
                : t('items.addedToPool')}
          </p>
        </div>
      </button>
      <div className="absolute right-3 top-3 z-20 flex gap-1.5">
        <FavoriteButton
          active={favorite}
          onClick={() => onToggleFavorite(item)}
          labelActive={t('common.removeFavorite')}
          labelInactive={favLabel}
        />
        <button
          type="button"
          onClick={() => onToggleExcluded(item)}
          className={`icon-btn bg-[#0b0f19]/70 backdrop-blur-md ${excluded ? 'is-active' : ''}`}
          aria-pressed={excluded}
          aria-label={excluded ? t('common.include') : t('common.exclude')}
          title={excluded ? t('items.includeToggle') : t('items.excludeToggle')}
        >
          {excluded ? <RotateCcw size={16} aria-hidden="true" /> : <Ban size={16} aria-hidden="true" />}
        </button>
      </div>
    </article>
  );
}

/* --------------------------------- HeroCard ------------------------------- */

interface HeroCardProps {
  hero: Hero;
  favorite: boolean;
  excluded: boolean;
  onOpen: (hero: Hero) => void;
  onToggleFavorite: (hero: Hero) => void;
  onToggleExcluded: (hero: Hero) => void;
}

export function HeroCard({ hero, favorite, excluded, onOpen, onToggleFavorite, onToggleExcluded }: HeroCardProps) {
  const { t } = useT();
  return (
    <article
      className={`glass glass-hover sheen group relative overflow-hidden rounded-[1.4rem] ${
        excluded ? 'border-rose-400/20' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(hero)}
        className="block w-full text-left outline-none"
        aria-label={`${hero.nameEn} — ${t('common.details')}`}
      >
        <div className="relative overflow-hidden rounded-t-[1.4rem]">
          <HeroArt
            hero={hero}
            variant="portrait"
            className={`aspect-[16/9] w-full overflow-hidden ${excluded ? 'opacity-60 saturate-50' : ''}`}
            imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0e18] via-[#0a0e18]/25 to-transparent" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
            <h3 className="font-display text-[1.02rem] font-extrabold leading-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
              {hero.nameEn}
            </h3>
            <ComplexityMeter value={hero.complexity} className="mb-0.5 shrink-0" />
          </div>
        </div>
        <div className="flex flex-col gap-2.5 p-4 pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <AttrBadge attribute={hero.primaryAttr} />
            <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">{t(`attack.${hero.attackType}`)}</span>
            {excluded && (
              <span className="chip chip-ember !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
                <EyeOff size={11} aria-hidden="true" />
                {t('common.excludedCount')}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hero.roles.slice(0, 3).map((role) => (
              <span key={role} className="rounded-md border border-white/[0.07] bg-white/[0.035] px-2 py-0.5 text-[10.5px] font-semibold text-[#aab2c2]">
                {t(`role.${role}`)}
              </span>
            ))}
            {hero.roles.length > 3 && (
              <span className="rounded-md border border-white/[0.07] bg-white/[0.035] px-2 py-0.5 text-[10.5px] font-semibold text-[#7f8798]">
                +{hero.roles.length - 3}
              </span>
            )}
          </div>
          <p className={`flex items-center gap-1.5 border-t border-white/[0.07] pt-3 text-[11px] font-semibold ${excluded ? 'text-rose-300/90' : 'text-emerald-300/80'}`}>
            <span
              className={`h-1.5 w-1.5 rounded-full ${excluded ? 'bg-rose-400' : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'}`}
              aria-hidden="true"
            />
            {excluded ? t('heroes.excludedFromPool') : t('heroes.availableInPool')}
          </p>
        </div>
      </button>
      <div className="absolute right-3 top-3 z-20 flex gap-1.5">
        <FavoriteButton
          active={favorite}
          onClick={() => onToggleFavorite(hero)}
          labelActive={t('common.removeFavorite')}
          labelInactive={t('common.addFavorite')}
        />
        <button
          type="button"
          onClick={() => onToggleExcluded(hero)}
          className={`icon-btn bg-[#0b0f19]/70 backdrop-blur-md ${excluded ? 'is-active' : ''}`}
          aria-pressed={excluded}
          aria-label={excluded ? t('common.include') : t('common.exclude')}
          title={excluded ? t('heroes.includeToggle') : t('heroes.excludeToggle')}
        >
          {excluded ? <RotateCcw size={16} aria-hidden="true" /> : <Ban size={16} aria-hidden="true" />}
        </button>
      </div>
    </article>
  );
}
