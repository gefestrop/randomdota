import { Ban, Coins, ExternalLink, Layers, RotateCcw, Star } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { Item, ItemLite } from '../../shared/types';
import { toItemLite } from '../lib/entities';
import { formatCost, formatNumber } from '../lib/format';
import { useT } from '../lib/i18n';
import { formatItemAttribs } from '../lib/itemAttribs';
import { useFavoritesStore } from '../lib/userFavorites';
import { useDataStore } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { toast } from '../store/useToastStore';
import { CategoryBadge } from './badges';
import { ItemArt } from './ItemArt';
import { Modal } from './ui';

interface ItemDetailModalProps {
  itemKey: string | null;
  onClose: () => void;
  onSelectItem: (key: string) => void;
}

function MiniItemLink({ item, onSelect }: { item: ItemLite; onSelect: (key: string) => void }) {
  const { language, locale } = useT();
  const name = language === 'ru' ? item.nameRu || item.nameEn : item.nameEn;
  return (
    <button
      type="button"
      onClick={() => onSelect(item.key)}
      className="glass-soft flex items-center gap-2.5 rounded-xl p-2 pr-3 text-left transition-all duration-200 hover:border-white/25 hover:bg-white/[0.08]"
    >
      <ItemArt item={item} className="slot-icon-wrap !aspect-square !w-11 shrink-0 !rounded-lg" imgClassName="p-1" showWatermark={false} />
      <span className="min-w-0">
        <span className="block max-w-[9.5rem] truncate text-xs font-bold text-white/90">{name}</span>
        <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-amber-200/85">
          <Coins size={11} aria-hidden="true" />
          {item.cost && item.cost > 0 ? formatNumber(item.cost, locale) : '0'}
        </span>
      </span>
    </button>
  );
}

export function ItemDetailModal({ itemKey, onClose, onSelectItem }: ItemDetailModalProps) {
  const { t, language, locale } = useT();
  const db = useDataStore((state) => state.db);
  const favorites = useFavoritesStore((state) => state.favorites);
  const excludedItems = useSettingsStore((state) => state.excludedItems);
  const toggleItemExcluded = useSettingsStore((state) => state.toggleItemExcluded);

  const item = useMemo<Item | null>(() => {
    if (!itemKey || !db) return null;
    return db.items.find((candidate) => candidate.key === itemKey) ?? null;
  }, [db, itemKey]);

  const components = useMemo<ItemLite[]>(() => {
    if (!item || !db) return [];
    const byKey = new Map(db.items.map((candidate) => [candidate.key, candidate]));
    return item.components
      .map((key) => byKey.get(key))
      .filter((candidate): candidate is Item => Boolean(candidate))
      .map(toItemLite);
  }, [db, item]);

  const usedIn = useMemo<ItemLite[]>(() => {
    if (!item || !db) return [];
    return db.items.filter((candidate) => candidate.components.includes(item.key)).slice(0, 8).map(toItemLite);
  }, [db, item]);

  const attribs = useMemo(() => (item ? formatItemAttribs(item.attribs, language) : []), [item, language]);

  if (!item) {
    return <Modal open={false} onClose={onClose} />;
  }

  const favorite = favorites.some((record) => record.id === `item:${item.key}`);
  const excluded = excludedItems.includes(item.key);
  const name = language === 'ru' ? item.nameRu || item.nameEn : item.nameEn;
  const description = language === 'ru' ? item.description || item.descriptionEn : item.descriptionEn || item.description;
  const lore = language === 'ru' ? item.lore || item.loreEn : item.loreEn || item.lore;
  const notes = language === 'ru' ? (item.notes.length > 0 ? item.notes : item.notesEn) : item.notesEn.length > 0 ? item.notesEn : item.notes;
  const costLabel = item.cost && item.cost > 0 ? formatCost(item.cost, locale) : t('common.free');
  const hasMeta =
    (typeof item.cooldown === 'number' && item.cooldown > 0) ||
    (typeof item.manaCost === 'number' && item.manaCost > 0) ||
    (typeof item.charges === 'number' && item.charges > 0) ||
    item.behavior.length > 0;

  const handleFavorite = async () => {
    const added = await useFavoritesStore.getState().toggle({
      id: `item:${item.key}`,
      type: 'item',
      refId: item.key,
      createdAt: Date.now(),
      snapshot: { item: toItemLite(item) },
    });
    toast(added ? t('toast.savedFavorite') : t('toast.removedFavorite'), added ? 'success' : 'default');
  };

  const handleExclude = () => {
    const nowExcluded = toggleItemExcluded(item.key);
    toast(nowExcluded ? t('toast.itemExcluded') : t('toast.itemIncluded'), nowExcluded ? 'info' : 'success');
  };

  return (
    <Modal open onClose={onClose} size="lg" ariaLabel={`${name} — ${t('items.metaTitle')}`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <ItemArt
          item={item}
          className="slot-icon-wrap !aspect-[16/10] w-full shrink-0 sm:!w-52"
          imgClassName="p-3 drop-shadow-[0_18px_30px_rgba(0,0,0,0.55)]"
          eager
        />
        <div className="min-w-0 flex-1 pr-8 sm:pr-10">
          <span className="eyebrow eyebrow-plain">{t('items.eyebrow')}</span>
          <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-[-0.01em] text-white sm:text-[1.7rem]">
            {name}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={item.category} isNeutral={item.isNeutral} neutralTier={item.neutralTier} />
            <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">ID {item.id}</span>
            {item.isNeutral && item.neutralTier > 0 && (
              <span className="chip chip-gold !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
                {t('items.neutralTier', { tier: item.neutralTier })}
              </span>
            )}
            <span className={`chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem] ${excluded ? 'chip-ember' : 'chip-success'}`}>
              {excluded
                ? t('items.excludedFromPool')
                : item.availabilityStatus === 'shop'
                  ? t('items.statusShop')
                  : item.availabilityStatus === 'neutral'
                    ? t('items.statusNeutral')
                    : item.availabilityStatus === 'removed' && item.removedInPatch
                      ? t('items.removedPatch', { patch: item.removedInPatch })
                      : item.availabilityStatus === 'neutral-removed' && (item.neutralRemovedInPatch || item.removedInPatch)
                        ? t('items.neutralRemovedPatch', { patch: item.neutralRemovedInPatch || item.removedInPatch || '' })
                        : t('items.unavailable')}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <Coins size={18} className="translate-y-0.5 text-amber-300" aria-hidden="true" />
            <span className="font-display text-2xl font-extrabold text-amber-200">{costLabel}</span>
            <span className="text-xs font-semibold text-[#9299a8]">{t('common.cost')}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={handleFavorite} className={`btn btn-sm ${favorite ? 'btn-gold' : 'btn-secondary'}`}>
              <Star size={15} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
              {favorite ? t('common.saved') : t('common.addFavorite')}
            </button>
            {item.available && (
              <button type="button" onClick={handleExclude} className={`btn btn-sm ${excluded ? 'btn-secondary' : 'btn-danger'}`}>
                {excluded ? <RotateCcw size={15} aria-hidden="true" /> : <Ban size={15} aria-hidden="true" />}
                {excluded ? t('items.includeToggle') : t('items.excludeToggle')}
              </button>
            )}
            <Link to={`/items?item=${encodeURIComponent(item.key)}`} onClick={onClose} className="btn btn-sm btn-ghost">
              <ExternalLink size={14} aria-hidden="true" />
              {t('items.viewInCatalog')}
            </Link>
          </div>
        </div>
      </div>

      {hasMeta && (
        <div className="mt-5 flex flex-wrap gap-2">
          {typeof item.cooldown === 'number' && item.cooldown > 0 && (
            <span className="chip chip-arcane">
              {t('items.cooldown')}: {item.cooldown}
          </span>
          )}
          {typeof item.manaCost === 'number' && item.manaCost > 0 && (
            <span className="chip chip-arcane">
              {t('items.manaCost')}: {item.manaCost}
            </span>
          )}
          {typeof item.charges === 'number' && item.charges > 0 && (
            <span className="chip chip-gold">
              {t('items.charges')}: {item.charges}
            </span>
          )}
          {item.behavior.length > 0 && (
            <span className="chip">
              {t('items.behavior')}: {item.behavior.join(' · ')}
            </span>
          )}
        </div>
      )}

      {description && (
        <section className="mt-6">
          <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('items.description')}</h3>
          <div className="glass-soft rounded-2xl p-4 text-sm leading-relaxed text-[#d5dae5] whitespace-pre-line">
            {description}
          </div>
        </section>
      )}

      {attribs.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('items.stats')}</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {attribs.map((attrib) => (
              <div
                key={attrib.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.035] px-3.5 py-2.5"
              >
                {attrib.isTemplate ? (
                  <span className="text-[13px] font-bold text-[#e4e8f0]">{attrib.label}</span>
                ) : (
                  <>
                    <span className="min-w-0 truncate text-xs font-semibold text-[#9aa3b5]" title={attrib.key}>
                      {attrib.label}
                    </span>
                    <span className="shrink-0 rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-bold text-amber-100/90">
                      {attrib.value}
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6">
        <h3 className="mb-2.5 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">
          <Layers size={13} aria-hidden="true" />
          {t('items.recipe')}
        </h3>
        {components.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {components.map((component) => (
              <MiniItemLink key={component.key} item={component} onSelect={onSelectItem} />
            ))}
          </div>
        ) : (
          <p className="glass-soft rounded-2xl px-4 py-3 text-sm text-[#9299a8]">{t('items.noRecipe')}</p>
        )}
      </section>

      {usedIn.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('items.usedIn')}</h3>
          <div className="flex flex-wrap gap-2">
            {usedIn.map((component) => (
              <MiniItemLink key={component.key} item={component} onSelect={onSelectItem} />
            ))}
          </div>
        </section>
      )}

      {notes.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('items.notes')}</h3>
          <ul className="space-y-1.5 text-[13px] leading-relaxed text-[#b9c0cf]">
            {notes.map((note, index) => (
              <li key={index} className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amber-300/70" aria-hidden="true" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {lore && (
        <section className="mt-6">
          <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('items.lore')}</h3>
          <p className="border-l-2 border-amber-300/35 pl-4 text-sm italic leading-relaxed text-[#9aa3b5]">{lore}</p>
        </section>
      )}
    </Modal>
  );
}
