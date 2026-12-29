import { ArrowUpDown, RotateCcw, Star, UserSearch } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { AttackType, Hero, HeroAttribute, HeroRole } from '../../shared/types';
import { HeroCard } from '../components/cards';
import { HeroDetailModal } from '../components/HeroDetailModal';
import { EmptyState, PageHeader, SearchInput } from '../components/ui';
import { toHeroLite } from '../lib/entities';
import { useT, type TranslationKey } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { useFavoritesStore } from '../lib/userFavorites';
import { useDataStore } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { toast } from '../store/useToastStore';

type HeroSort = 'nameAsc' | 'nameDesc' | 'complexityAsc' | 'complexityDesc';

const SORT_OPTIONS: Array<{ value: HeroSort; key: TranslationKey }> = [
  { value: 'nameAsc', key: 'heroes.sort.nameAsc' },
  { value: 'nameDesc', key: 'heroes.sort.nameDesc' },
  { value: 'complexityAsc', key: 'heroes.sort.complexityAsc' },
  { value: 'complexityDesc', key: 'heroes.sort.complexityDesc' },
];

const ATTRIBUTES: Array<HeroAttribute | 'any'> = ['any', 'str', 'agi', 'int', 'all'];
const COMPLEXITIES: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];
const ROLES: HeroRole[] = ['Carry', 'Escape', 'Nuker', 'Initiator', 'Durable', 'Disabler', 'Pusher', 'Support'];
const ATTACK_TYPES: AttackType[] = ['Melee', 'Ranged'];

const PAGE_SIZE = 24;
const DEFAULT_SORT: HeroSort = 'nameAsc';

function localeFor(language: 'ru' | 'en'): string {
  return language === 'ru' ? 'ru-RU' : 'en-US';
}

export function Heroes() {
  const { t, language } = useT();
  const db = useDataStore((state) => state.db);
  const favorites = useFavoritesStore((state) => state.favorites);
  const excludedHeroes = useSettingsStore((state) => state.excludedHeroes);
  const toggleHeroExcluded = useSettingsStore((state) => state.toggleHeroExcluded);
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [attribute, setAttribute] = useState<HeroAttribute | 'any'>('any');
  const [complexity, setComplexity] = useState<0 | 1 | 2 | 3>(0);
  const [role, setRole] = useState<HeroRole | 'any'>('any');
  const [attack, setAttack] = useState<AttackType | 'any'>('any');
  const [sort, setSort] = useState<HeroSort>(DEFAULT_SORT);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [query, attribute, complexity, role, attack, sort, favoritesOnly]);

  const available = useMemo(() => (db ? db.heroes.filter((hero) => hero.available) : []), [db]);
  const favoriteIds = useMemo(() => new Set(favorites.map((record) => record.id)), [favorites]);
  const excludedSet = useMemo(() => new Set(excludedHeroes), [excludedHeroes]);

  // Search + favorites + role + attack + complexity, leaving the attribute filter for the last step.
  const preAttribute = useMemo(() => {
    const q = query.trim().toLowerCase();
    return available.filter((hero) => {
      if (favoritesOnly && !favoriteIds.has(`hero:${hero.key}`)) return false;
      if (complexity !== 0 && hero.complexity !== complexity) return false;
      if (role !== 'any' && !hero.roles.includes(role)) return false;
      if (attack !== 'any' && hero.attackType !== attack) return false;
      if (!q) return true;
      return (
        hero.nameEn.toLowerCase().includes(q) ||
        hero.key.toLowerCase().includes(q) ||
        hero.roles.some((candidate) => candidate.toLowerCase().includes(q) || t(`role.${candidate}`).toLowerCase().includes(q))
      );
    });
  }, [available, query, favoritesOnly, favoriteIds, complexity, role, attack, t]);

  const attributeCounts = useMemo(() => {
    const counts = new Map<HeroAttribute, number>();
    for (const hero of preAttribute) counts.set(hero.primaryAttr, (counts.get(hero.primaryAttr) ?? 0) + 1);
    return counts;
  }, [preAttribute]);

  const preComplexity = useMemo(
    () => preAttribute.filter((hero) => attribute === 'any' || hero.primaryAttr === attribute),
    [preAttribute, attribute],
  );

  const complexityCounts = useMemo(() => {
    const counts = new Map<1 | 2 | 3, number>();
    for (const hero of preComplexity) counts.set(hero.complexity, (counts.get(hero.complexity) ?? 0) + 1);
    return counts;
  }, [preComplexity]);

  const filtered = useMemo(() => {
    const collator = new Intl.Collator(localeFor(language), { sensitivity: 'base' });
    const sorted = [...preComplexity];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'nameAsc':
          return collator.compare(a.nameEn, b.nameEn);
        case 'nameDesc':
          return collator.compare(b.nameEn, a.nameEn);
        case 'complexityAsc':
          return a.complexity - b.complexity || collator.compare(a.nameEn, b.nameEn);
        case 'complexityDesc':
          return b.complexity - a.complexity || collator.compare(a.nameEn, b.nameEn);
        default:
          return 0;
      }
    });
    return sorted;
  }, [preComplexity, sort, language]);

  const visibleHeroes = filtered.slice(0, visible);
  const hasActiveFilters =
    query.trim() !== '' || attribute !== 'any' || complexity !== 0 || role !== 'any' || attack !== 'any' || favoritesOnly || sort !== DEFAULT_SORT;

  const heroParam = searchParams.get('hero');
  const heroId = heroParam !== null && /^\d+$/.test(heroParam) ? Number(heroParam) : null;

  const setHeroParam = (id: number | null, replace = false) => {
    const params = new URLSearchParams(searchParams);
    if (id !== null) params.set('hero', String(id));
    else params.delete('hero');
    setSearchParams(params, { replace });
  };

  const resetFilters = () => {
    setQuery('');
    setAttribute('any');
    setComplexity(0);
    setRole('any');
    setAttack('any');
    setFavoritesOnly(false);
    setSort(DEFAULT_SORT);
  };

  const handleToggleFavorite = async (hero: Hero) => {
    const added = await useFavoritesStore.getState().toggle({
      id: `hero:${hero.key}`,
      type: 'hero',
      refId: hero.key,
      createdAt: Date.now(),
      snapshot: { hero: toHeroLite(hero) },
    });
    if (added) sfx.save();
    toast(added ? t('toast.savedFavorite') : t('toast.removedFavorite'), added ? 'success' : 'default');
  };

  const handleToggleExcluded = (hero: Hero) => {
    const nowExcluded = toggleHeroExcluded(hero.key);
    if (nowExcluded) sfx.click();
    toast(nowExcluded ? t('toast.heroExcluded') : t('toast.heroIncluded'), nowExcluded ? 'info' : 'success');
  };

  return (
    <div>
      <PageHeader eyebrow={t('heroes.eyebrow')} title={t('heroes.title')} subtitle={t('heroes.subtitle')} />

      <div className="reveal mb-6 flex flex-col gap-4 rounded-[1.5rem] border border-white/[0.09] bg-white/[0.035] p-4 backdrop-blur-xl sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder={t('heroes.searchPlaceholder')}
            ariaLabel={t('heroes.searchPlaceholder')}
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
                onChange={(event) => setSort(event.target.value as HeroSort)}
                aria-label={t('heroes.sort.label')}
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
              {t('heroes.onlyFavorites')}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#808a9d]">
              {t('heroes.attributeFilter')}
            </span>
            <div role="group" aria-label={t('heroes.attributeFilter')} className="flex flex-wrap gap-1.5">
              {ATTRIBUTES.map((candidate) => {
                const active = attribute === candidate;
                const count = candidate === 'any' ? preAttribute.length : attributeCounts.get(candidate) ?? 0;
                return (
                  <button
                    key={candidate}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAttribute(candidate)}
                    className={`chip !min-h-[2.1rem] !px-3 !text-[0.75rem] ${active ? 'chip-active' : ''}`}
                  >
                    {t(candidate === 'any' ? 'attr.any' : `attr.${candidate}`)} · {count}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#808a9d]">
              {t('heroes.complexityFilter')}
            </span>
            <div role="group" aria-label={t('heroes.complexityFilter')} className="flex flex-wrap gap-1.5">
              {COMPLEXITIES.map((candidate) => {
                const active = complexity === candidate;
                const count = candidate === 0 ? preComplexity.length : complexityCounts.get(candidate) ?? 0;
                return (
                  <button
                    key={candidate}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setComplexity(candidate)}
                    className={`chip !min-h-[2.1rem] !px-3 !text-[0.75rem] ${active ? 'chip-active' : ''}`}
                  >
                    {t(candidate === 0 ? 'complexity.any' : (`complexity.${candidate}` as 'complexity.1'))} · {count}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#808a9d]">
              {t('heroes.roleFilter')}
            </span>
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <select
                className="field !h-10 !w-auto min-w-[10.5rem] flex-1 text-[13px] sm:flex-none"
                value={role}
                onChange={(event) => setRole(event.target.value as HeroRole | 'any')}
                aria-label={t('heroes.roleFilter')}
              >
                <option value="any">{t('heroes.roleAny')}</option>
                {ROLES.map((candidate) => (
                  <option key={candidate} value={candidate}>
                    {t(`role.${candidate}`)}
                  </option>
                ))}
              </select>
              <select
                className="field !h-10 !w-auto min-w-[10.5rem] flex-1 text-[13px] sm:flex-none"
                value={attack}
                onChange={(event) => setAttack(event.target.value as AttackType | 'any')}
                aria-label={t('heroes.attackFilter')}
              >
                <option value="any">{t('heroes.attackAny')}</option>
                {ATTACK_TYPES.map((candidate) => (
                  <option key={candidate} value={candidate}>
                    {t(`attack.${candidate}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5">
          <p className="text-xs font-bold text-[#a3aabb]" aria-live="polite">
            {t('heroes.found', { found: filtered.length, total: available.length })}
          </p>
          {hasActiveFilters && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={resetFilters}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('heroes.resetFilters')}
            </button>
          )}
        </div>
      </div>

      {visibleHeroes.length === 0 ? (
        <EmptyState
          icon={<UserSearch size={26} aria-hidden="true" />}
          title={t('heroes.emptyTitle')}
          description={t('heroes.emptyDesc')}
          action={
            hasActiveFilters ? (
              <button type="button" className="btn btn-secondary" onClick={resetFilters}>
                <RotateCcw size={15} aria-hidden="true" />
                {t('heroes.resetFilters')}
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleHeroes.map((hero) => (
              <HeroCard
                key={hero.id}
                hero={hero}
                favorite={favoriteIds.has(`hero:${hero.key}`)}
                excluded={excludedSet.has(hero.key)}
                onOpen={(target) => setHeroParam(target.id)}
                onToggleFavorite={handleToggleFavorite}
                onToggleExcluded={handleToggleExcluded}
              />
            ))}
          </div>
          {filtered.length > visibleHeroes.length && (
            <div className="mt-8 flex justify-center">
              <button type="button" className="btn btn-secondary" onClick={() => setVisible((current) => current + PAGE_SIZE)}>
                {t('common.showMore')}
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-extrabold">
                  +{filtered.length - visibleHeroes.length}
                </span>
              </button>
            </div>
          )}
        </>
      )}

      <HeroDetailModal heroId={heroId} onClose={() => setHeroParam(null, true)} />
    </div>
  );
}
