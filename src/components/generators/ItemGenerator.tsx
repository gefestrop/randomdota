import { Ban, Coins, Copy, Dices, Pin, PinOff, RefreshCw, RotateCcw, Settings2, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORY_KEYS, type ItemCategory } from '../../../shared/types';
import { copyItemsText } from '../../lib/copyText';
import { copyToClipboard, formatNumber } from '../../lib/format';
import { getItemPool, getNeutralPool, getRegularItemPool, sumItemsCost } from '../../lib/generators';
import { useT } from '../../lib/i18n';
import { sfx } from '../../lib/sound';
import { useDataStore } from '../../store/useDataStore';
import { resolveDbItem, useGeneratorStore } from '../../store/useGeneratorStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { toast } from '../../store/useToastStore';
import { ItemDetailModal } from '../ItemDetailModal';
import { ItemSlotCard } from '../ItemSlotCard';
import { Toggle } from '../ui';
import { FieldLabel, Panel, PoolSummary, ResultShell, useFeedback } from './shared';

const COUNT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;

const SELECTABLE_CATEGORIES: ItemCategory[] = CATEGORY_KEYS.filter((category) => category !== 'other');

export function ItemGenerator() {
  const { t, language, locale } = useT();
  const db = useDataStore((state) => state.db);
  const excludedItems = useSettingsStore((state) => state.excludedItems);
  const gen = useGeneratorStore();
  const feedback = useFeedback();
  const [detailKey, setDetailKey] = useState<string | null>(null);

  const {
    itemCount,
    itemCategory,
    itemIncludeNeutral,
    itemNoDuplicates,
    itemSlots,
    itemNeutral,
    itemPinned,
    itemNeutralPinned,
    itemHasRolled,
    setItemCount,
    setItemCategory,
    setItemIncludeNeutral,
    setItemNoDuplicates,
    rollItems,
    rerollItemSlot,
    rerollItemNeutral,
    excludeItemAndReroll,
    excludeItemNeutralAndReroll,
    toggleItemPin,
    toggleItemNeutralPin,
    clearItemPins,
  } = gen;

  const pools = useMemo(() => {
    if (!db) return { total: 0, neutral: 0, byCategory: new Map<ItemCategory | 'all', number>() };
    const byCategory = new Map<ItemCategory | 'all', number>();
    byCategory.set('all', getRegularItemPool(db.items, { excluded: excludedItems }).length);
    for (const category of SELECTABLE_CATEGORIES) {
      byCategory.set(
        category,
        category === 'neutral'
          ? getNeutralPool(db.items, excludedItems).length
          : getRegularItemPool(db.items, { category, excluded: excludedItems }).length,
      );
    }
    return {
      total: getItemPool(db.items, { category: itemCategory, excluded: excludedItems }).length,
      neutral: getNeutralPool(db.items, excludedItems).length,
      byCategory,
    };
  }, [db, excludedItems, itemCategory]);

  if (!db) return null;

  const needed = itemNoDuplicates ? itemCount : 1;
  const notEnough = pools.total < needed || (itemIncludeNeutral && pools.neutral === 0);
  const warning = notEnough ? t('errors.not-enough-items') : null;

  const slotItems = itemSlots.map((key) => resolveDbItem(db, key));
  const neutralItem = resolveDbItem(db, itemNeutral);
  const totalCost = sumItemsCost(db.items, itemSlots, itemNeutral);
  const hasResult = itemHasRolled && itemSlots.length > 0;
  const pinCount = itemPinned.length + (itemNeutralPinned && itemNeutral ? 1 : 0);
  const allPinned = hasResult && pinCount >= itemSlots.length && (!itemIncludeNeutral || !itemNeutral || itemNeutralPinned);
  const fullInventoryActive = itemCount === 6 && itemIncludeNeutral;

  const handleCategoryChange = (value: string) => {
    const category = (value === 'all' ? 'all' : value) as ItemCategory | 'all';
    setItemCategory(category);
    if (category === 'neutral' && itemIncludeNeutral) setItemIncludeNeutral(false);
  };

  const handleFullInventory = () => {
    setItemCount(6);
    setItemIncludeNeutral(true);
  };

  const handleExcludeSlot = (index: number) => {
    const code = excludeItemAndReroll(index);
    if (feedback(code)) toast(t('toast.itemExcluded'), 'info');
  };

  const handleExcludeNeutral = () => {
    const code = excludeItemNeutralAndReroll();
    if (feedback(code)) toast(t('toast.itemExcluded'), 'info');
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(copyItemsText(db, itemSlots, itemNeutral, language, locale));
    if (ok) {
      sfx.copy();
      toast(t('toast.copied'), 'success');
    } else {
      sfx.error();
      toast(t('errors.copy-failed'), 'error');
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
      <Panel
        title={t('gen.items.title')}
        subtitle={t('gen.items.subtitle')}
        icon={<Settings2 size={18} aria-hidden="true" />}
        className="lg:sticky lg:top-[92px]"
      >
        <div className="flex flex-col gap-5">
          <div>
            <FieldLabel
              value={
                fullInventoryActive ? (
                  <span className="inline-flex items-center gap-1 text-amber-200">
                    <Sparkles size={12} aria-hidden="true" />6 + 1
                  </span>
                ) : (
                  `${itemCount} ${t('common.pcs')}`
                )
              }
            >
              {t('gen.items.count')}
            </FieldLabel>
            <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={t('gen.items.count')}>
              {COUNT_OPTIONS.map((count) => {
                const active = itemCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setItemCount(count)}
                    className={`flex h-11 items-center justify-center rounded-xl border text-sm font-extrabold transition-all duration-200 ${
                      active
                        ? 'border-amber-300/45 bg-gradient-to-br from-amber-300/25 to-amber-500/10 text-white shadow-[0_10px_24px_-12px_rgba(217,179,108,0.7),inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : 'border-white/10 bg-white/[0.035] text-[#a3aabb] hover:border-white/22 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleFullInventory}
              aria-pressed={fullInventoryActive}
              className={`mt-2 flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 ${
                fullInventoryActive
                  ? 'border-amber-300/35 bg-amber-300/[0.1] text-white'
                  : 'border-white/10 bg-white/[0.03] text-[#b3bac9] hover:border-white/22 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <span className="text-[13px] font-bold">{t('gen.items.fullInventory')}</span>
              <span className="text-[11px] font-semibold text-[#8f98ab]">{t('gen.items.fullInventoryHint')}</span>
            </button>
          </div>

          <div>
            <FieldLabel>{t('gen.items.category')}</FieldLabel>
            <select
              className="field"
              value={itemCategory}
              onChange={(event) => handleCategoryChange(event.target.value)}
              aria-label={t('gen.items.category')}
            >
              <option value="all">
                {t('cat.all')} · {pools.byCategory.get('all') ?? 0}
              </option>
              {SELECTABLE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(`cat.${category}`)} · {pools.byCategory.get(category) ?? 0}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Toggle
              checked={itemIncludeNeutral && itemCategory !== 'neutral'}
              onChange={setItemIncludeNeutral}
              disabled={itemCategory === 'neutral'}
              label={t('gen.items.neutralSlot')}
              hint={t('gen.items.neutralSlotHint')}
              compact
            />
            <Toggle
              checked={itemNoDuplicates}
              onChange={setItemNoDuplicates}
              label={t('gen.items.noDuplicates')}
              hint={t('gen.items.noDuplicatesHint')}
              compact
            />
          </div>

          <PoolSummary
            poolLabel={t('gen.items.poolInfo', { count: pools.total })}
            excludedInfoLabel={t('gen.items.excludedInfo', { count: excludedItems.length })}
            manageLabel={t('gen.items.manageExclusions')}
            warning={warning}
          >
            {t('items.neutralOnly')}: <span className="font-bold text-[#c8cdd9]">{pools.neutral}</span>
          </PoolSummary>

          <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => feedback(rollItems())}>
            <Dices size={19} aria-hidden="true" />
            {hasResult ? t('gen.items.roll') : t('common.generate')}
          </button>
        </div>
      </Panel>

      <ResultShell>
        {!hasResult ? (
          <div className="glass relative flex flex-col items-center overflow-hidden rounded-[1.6rem] px-6 py-12 text-center sm:py-16">
            <div
              className="pointer-events-none absolute inset-0 opacity-70"
              style={{
                background:
                  'radial-gradient(60% 55% at 50% 0%, rgba(217,68,80,0.22) 0%, transparent 70%), radial-gradient(45% 45% at 85% 90%, rgba(120,155,255,0.16) 0%, transparent 70%)',
              }}
              aria-hidden="true"
            />
            <span className="animate-float-y relative mb-6 flex h-20 w-20 items-center justify-center rounded-[1.6rem] border border-white/12 bg-gradient-to-br from-amber-300/25 via-ember/20 to-white/[0.02] text-amber-100 shadow-[0_24px_60px_-22px_rgba(217,68,80,0.75)]">
              <Dices size={36} aria-hidden="true" />
            </span>
            <h2 className="relative font-display text-xl font-extrabold text-white sm:text-2xl">{t('gen.items.title')}</h2>
            <p className="relative mt-3 max-w-md text-sm leading-relaxed text-[#9aa3b5]">{t('gen.items.subtitle')}</p>
            <button type="button" className="btn btn-primary btn-lg relative mt-7" onClick={() => feedback(rollItems())}>
              <Dices size={19} aria-hidden="true" />
              {t('common.generate')}
            </button>
            <div className="relative mt-9 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { icon: <Pin size={16} aria-hidden="true" />, label: t('common.pin') },
                { icon: <RefreshCw size={16} aria-hidden="true" />, label: t('gen.items.singleRoll') },
                { icon: <Ban size={16} aria-hidden="true" />, label: t('common.exclude') },
              ].map((tip) => (
                <div key={tip.label} className="glass-soft flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-amber-200/90">
                    {tip.icon}
                  </span>
                  <span className="text-xs font-bold leading-snug text-[#c8cdd9]">{tip.label}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/25 bg-amber-300/10 text-amber-200">
                  <Coins size={19} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#838ca0]">{t('gen.items.totalValue')}</p>
                  <p className="font-display text-xl font-extrabold leading-tight text-amber-200">{formatNumber(totalCost, locale)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn btn-sm btn-secondary" onClick={handleCopy}>
                  <Copy size={14} aria-hidden="true" />
                  {t('common.copy')}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={clearItemPins} disabled={pinCount === 0}>
                  <PinOff size={14} aria-hidden="true" />
                  {t('gen.items.resetPins')}
                </button>
              </div>
            </div>

            {allPinned && (
              <p className="flex items-center gap-2 rounded-xl border border-amber-300/25 bg-amber-300/[0.08] px-3.5 py-2.5 text-xs font-semibold text-amber-100/90">
                <Pin size={14} aria-hidden="true" />
                {t('errors.all-pinned')}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {slotItems.map((item, index) => {
                const key = itemSlots[index] ?? '';
                const pinned = itemPinned.includes(key);
                return (
                  <ItemSlotCard
                    key={index}
                    item={item}
                    heading={`${t('gen.items.slot')} ${index + 1}`}
                    pinned={pinned}
                    onPin={() => toggleItemPin(key)}
                    onReroll={() => feedback(rerollItemSlot(index))}
                    onExclude={() => handleExcludeSlot(index)}
                    onOpen={item ? () => setDetailKey(item.key) : undefined}
                  />
                );
              })}
              {itemIncludeNeutral && (
                <ItemSlotCard
                  key="neutral"
                  item={itemNeutral ? neutralItem : undefined}
                  heading={t('common.neutralSlot')}
                  pinned={itemNeutralPinned}
                  onPin={toggleItemNeutralPin}
                  onReroll={() => feedback(rerollItemNeutral())}
                  onExclude={handleExcludeNeutral}
                  onOpen={neutralItem ? () => setDetailKey(neutralItem.key) : undefined}
                />
              )}
            </div>

            <p className="flex items-center gap-2 text-xs leading-relaxed text-[#8f98ab]">
              <Pin size={13} className="shrink-0 text-amber-200/70" aria-hidden="true" />
              {t('gen.items.pinHint')}
            </p>

            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary flex-1 sm:flex-none" onClick={() => feedback(rollItems())}>
                <RotateCcw size={16} aria-hidden="true" />
                {t('gen.items.roll')}
              </button>
            </div>
          </>
        )}
      </ResultShell>

      <ItemDetailModal itemKey={detailKey} onClose={() => setDetailKey(null)} onSelectItem={setDetailKey} />
    </div>
  );
}
