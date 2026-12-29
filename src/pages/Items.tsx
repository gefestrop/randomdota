import { ArrowUpDown, PackageSearch, RotateCcw, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CATEGORY_KEYS, type Item, type ItemCategory } from '../../shared/types';
import { ItemCard } from '../components/cards';
import { ItemDetailModal } from '../components/ItemDetailModal';
import { EmptyState, PageHeader, SearchInput } from '../components/ui';
import { toItemLite } from '../lib/entities';
import { useT, type TranslationKey } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { useFavoritesStore } from '../lib/userFavorites';
import { useDataStore } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { toast } from '../store/useToastStore';

type ItemSort = 'nameAsc' | 'nameDesc' | 'costAsc' | 'costDesc' | 'idAsc' | 'idDesc';

const SORT_OPTIONS: Array<{ value: ItemSort; key: TranslationKey }> = [
  { value: 'nameAsc', key: 'items.sort.nameAsc' },
  { value: 'nameDesc', key: 'items.sort.nameDesc' },
  { value: 'costAsc', key: 'items.sort.costAsc' },
  { value: 'costDesc', key: 'items.sort.costDesc' },
  { value: 'idAsc', key: 'items.sort.idAsc' },
  { value: 'idDesc', key: 'items.sort.idDesc' },
];

const PAGE_SIZE = 24;
const DEFAULT_SORT: ItemSort = 'nameAsc';

export function Items() {
  const { t, language } = useT();
  const db = useDataStore((state) => state.db);
  const favorites = useFavoritesStore((state) => state.favorites);
  const excludedItems = useSettingsStore((state) => state.excludedItems);
  const toggleItemExcluded = useSettingsStore((state) => state.toggleItemExcluded);
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ItemCategory | 'all'>('all');
  const [sort, setSort] = useState<ItemSort>(DEFAULT_SORT);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [query, category, sort, favoritesOnly]);

  const available = useMemo(() => (db ? db.items : []), [db]);
  const favoriteIds = useMemo(() => new Set(favorites.map((record) => record.id)), [favorites]);
  const excludedSet = useMemo(() => new Set(excludedItems), [excludedItems]);
  const availableCount = useMemo(() => available.filter((item) => item.available).length, [available]);

  const categoryOptions = useMemo(
    () => CATEGORY_KEYS.filter((candidate) => candidate !== 'other' && available.some((item) => item.category === candidate)),
    [available],
  );

  // Search + favorites filter — category is applied afterwards so category chips keep live counts.
  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    return available.filter((item) => {
      if (favoritesOnly && !favoriteIds.has(`item:${item.key}`)) return false;
      if (!q) return true;
      return (
        item.nameRu.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        String(item.id) === q
      );
    });
  }, [available, query, favoritesOnly, favoriteIds]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<ItemCategory, number>();
    for (const item of base) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    return counts;
  }, [base]);

  const filtered = useMemo(() => {
    const byCategory = category === 'all' ? base : base.filter((item) => item.category === category);
    const collator = new Intl.Collator(localeFor(language), { sensitivity: 'base', numeric: true });
    const sorted = [...byCategory];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'nameAsc':
          return collator.compare(a.nameRu || a.nameEn, b.nameRu || b.nameEn);
        case 'nameDesc':
          return collator.compare(b.nameRu || b.nameEn, a.nameRu || a.nameEn);
        case 'costAsc':
          return (a.cost ?? 0) - (b.cost ?? 0) || collator.compare(a.nameEn, b.nameEn);
        case 'costDesc':
          return (b.cost ?? 0) - (a.cost ?? 0) || collator.compare(a.nameEn, b.nameEn);
        case 'idAsc':
          return a.id - b.id;
        case 'idDesc':
          return b.id - a.id;
        default:
          return 0;
      }
    });
    return sorted;
  }, [base, category, sort, language]);

  const visibleItems = filtered.slice(0, visible);
  const hasActiveFilters = query.trim() !== '' || category !== 'all' || favoritesOnly || sort !== DEFAULT_SORT;

  const selectedKey = searchParams.get('item');
  const selectedItem = useMemo(
    () => (selectedKey && db ? db.items.find((item) => item.key === selectedKey) ?? null : null),
    [db, selectedKey],
  );

  const setItemParam = (key: string | null, replace = false) => {
    const params = new URLSearchParams(searchParams);
    if (key) params.set('item', key);
    else params.delete('item');
    setSearchParams(params, { replace });
  };

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setSort(DEFAULT_SORT);
    setFavoritesOnly(false);
  };

  const handleToggleFavorite = async (item: Item) => {
    const added = await useFavoritesStore.getState().toggle({
      id: `item:${item.key}`,
      type: 'item',
      refId: item.key,
      createdAt: Date.now(),
      snapshot: { item: toItemLite(item) },
    });
    if (added) sfx.save();
    toast(added ? t('toast.savedFavorite') : t('toast.removedFavorite'), added ? 'success' : 'default');
  };

  const handleToggleExcluded = (item: Item) => {
    const nowExcluded = toggleItemExcluded(item.key);
    if (nowExcluded) sfx.click();
    toast(nowExcluded ? t('toast.itemExcluded') : t('toast.itemIncluded'), nowExcluded ? 'info' : 'success');
  };

  const handleShowMore = () => {
    setVisible((current) => current + PAGE_SIZE);
  };

  return (
    <div>
      <PageHeader eyebrow={t('items.eyebrow')} title={t('items.title')} subtitle={t('items.subtitle')} />

      <div className="reveal mb-6 flex flex-col gap-4 rounded-[1.5rem] border border-white/[0.09] bg-white/[0.035] p-4 backdrop-blur-xl sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder={t('items.searchPlaceholder')}
            ariaLabel={t('items.searchPlaceholder')}
            className="min-w-0 flex-1"
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:flex-none">
              <ArrowUpDown
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[#8f98ab]"
                aria-hidden="true"
              />
              <select
                className="field !w-full !pl-9 text-[13px] sm:!w-auto sm:min-w-[15rem]"
                value={sort}
                onChange={(event) => setSort(event.target.value as ItemSort)}
                aria-label={t('items.sort.label')}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.key)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((current) => !current)}
              className={`chip !min-h-[2.9rem] !px-4 !text-[0.78rem] ${favoritesOnly ? 'chip-gold' : ''}`}
            >
              <Star size={14} fill={favoritesOnly ? 'currentColor' : 'none'} aria-hidden="true" />
              {t('items.onlyFavorites')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('items.categoryFilter')}>
          <button
            type="button"
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
            className={`chip !min-h-[2.1rem] !px-3 !text-[0.75rem] ${category === 'all' ? 'chip-active' : ''}`}
          >
            {t('cat.all')} · {base.length}
          </button>
          {categoryOptions.map((candidate) => {
            const active = category === candidate;
            return (
              <button
                key={candidate}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(active ? 'all' : candidate)}
                className={`chip !min-h-[2.1rem] !px-3 !text-[0.75rem] ${active ? 'chip-active' : ''}`}
              >
                {t(`cat.${candidate}`)} · {categoryCounts.get(candidate) ?? 0}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5">
          <p className="text-xs font-bold text-[#a3aabb]" aria-live="polite">
            {t('items.found', { found: filtered.length, total: availableCount })}
          </p>
          {hasActiveFilters && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={resetFilters}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('items.resetFilters')}
            </button>
          )}
        </div>
      </div>

      <div>
        {visibleItems.length === 0 ? (
          <EmptyState
            icon={<PackageSearch size={26} aria-hidden="true" />}
            title={t('items.emptyTitle')}
            description={t('items.emptyDesc')}
            action={
              hasActiveFilters ? (
                <button type="button" className="btn btn-secondary" onClick={resetFilters}>
                  <RotateCcw size={15} aria-hidden="true" />
                  {t('items.resetFilters')}
                </button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleItems.map((item) => (
                <ItemCard
                  key={item.key}
                  item={item}
                  favorite={favoriteIds.has(`item:${item.key}`)}
                  excluded={excludedSet.has(item.key)}
                  onOpen={(target) => setItemParam(target.key)}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleExcluded={handleToggleExcluded}
                />
              ))}
            </div>
            {filtered.length > visibleItems.length && (
              <div className="mt-8 flex justify-center">
                <button type="button" className="btn btn-secondary" onClick={handleShowMore}>
                  {t('common.showMore')}
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-extrabold">
                    +{filtered.length - visibleItems.length}
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <ItemDetailModal
        itemKey={selectedItem ? selectedItem.key : null}
        onClose={() => setItemParam(null, true)}
        onSelectItem={(key) => setItemParam(key)}
      />
    </div>
  );
}

function localeFor(language: 'ru' | 'en'): string {
  return language === 'ru' ? 'ru-RU' : 'en-US';
}
