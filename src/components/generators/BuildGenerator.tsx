import {
  Coins,
  Copy,
  Dices,
  Gem,
  Layers,
  Pin,
  PinOff,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  Shuffle,
  Star,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  BUILD_CATEGORIES,
  type BuildMode,
  type FavoriteRecord,
  type HeroAttribute,
  type ItemCategory,
} from '../../../shared/types';
import { copyBuildText } from '../../lib/copyText';
import { toHeroLite, toItemLite } from '../../lib/entities';
import { copyToClipboard, formatNumber } from '../../lib/format';
import { getBuildItemPool, getHeroPool, isBootItem, sumItemsCost } from '../../lib/generators';
import { useT, type TranslationKey } from '../../lib/i18n';
import { buildSignature } from '../../lib/signatures';
import { sfx } from '../../lib/sound';
import { useFavoritesStore } from '../../lib/userFavorites';
import { useDataStore } from '../../store/useDataStore';
import { resolveDbHero, resolveDbItem, useGeneratorStore } from '../../store/useGeneratorStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { toast } from '../../store/useToastStore';
import { AttrBadge, ComplexityMeter } from '../badges';
import { HeroArt } from '../HeroArt';
import { HeroDetailModal } from '../HeroDetailModal';
import { ItemDetailModal } from '../ItemDetailModal';
import { ItemSlotCard } from '../ItemSlotCard';
import { Toggle } from '../ui';
import { ChipGroup, FieldLabel, Panel, PoolSummary, ResultShell, useFeedback, type ChipOption } from './shared';

const ATTRIBUTES: Array<HeroAttribute | 'any'> = ['any', 'str', 'agi', 'int', 'all'];
const COMPLEXITIES: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];

interface ModeOption {
  mode: BuildMode;
  titleKey: TranslationKey;
  hintKey: TranslationKey;
  icon: LucideIcon;
}

const MODES: ModeOption[] = [
  { mode: 'free', titleKey: 'buildMode.free', hintKey: 'buildMode.freeHint', icon: Shuffle },
  { mode: 'budget', titleKey: 'buildMode.budget', hintKey: 'buildMode.budgetHint', icon: Coins },
  { mode: 'luxury', titleKey: 'buildMode.luxury', hintKey: 'buildMode.luxuryHint', icon: Gem },
  { mode: 'same-category', titleKey: 'buildMode.same-category', hintKey: 'buildMode.same-categoryHint', icon: Layers },
];

export function BuildGenerator() {
  const { t, language, locale } = useT();
  const db = useDataStore((state) => state.db);
  const excludedItems = useSettingsStore((state) => state.excludedItems);
  const excludedBuildItems = useSettingsStore((state) => state.excludedBuildItems);
  const excludedHeroes = useSettingsStore((state) => state.excludedHeroes);
  const toggleHeroExcluded = useSettingsStore((state) => state.toggleHeroExcluded);
  const favorites = useFavoritesStore((state) => state.favorites);
  const gen = useGeneratorStore();
  const feedback = useFeedback();
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);

  const {
    buildMode,
    buildAttribute,
    buildComplexity,
    buildCategory,
     buildIncludeNeutral,
    buildRequireBoots,
    buildHeroId,
    buildHeroPinned,
    buildItems,
    buildNeutral,
    buildPinnedItems,
    buildPinnedNeutral,
    buildResolvedCategory,
    setBuildMode,
    setBuildAttribute,
    setBuildComplexity,
    setBuildCategory,
    setBuildIncludeNeutral,
    setBuildRequireBoots,
    rollBuild,
    rerollBuildHero,
    rerollBuildItem,
    rerollBuildNeutral,
    excludeBuildItemAndReroll,
    excludeBuildNeutralAndReroll,
    toggleBuildHeroPin,
    toggleBuildPin,
    clearBuildPins,
  } = gen;

  const pools = useMemo(() => {
    if (!db) return { items: 0, byCategory: new Map<ItemCategory | 'all', number>(), heroes: 0 };
    const priceMode = buildMode === 'budget' ? 'cheap' : buildMode === 'luxury' ? 'expensive' : 'any';
    const poolCategory = buildMode === 'same-category' ? (buildResolvedCategory ?? 'all') : buildCategory;
    const byCategory = new Map<ItemCategory | 'all', number>();
    for (const category of ['all', ...BUILD_CATEGORIES] as Array<ItemCategory | 'all'>) {
      byCategory.set(category, getBuildItemPool(db.items, { category, excluded: excludedItems, excludedBuildItems, priceMode }).length);
    }
    return {
      items:
        getBuildItemPool(db.items, { category: poolCategory, excluded: excludedItems, priceMode, excludedBuildItems }).length -
        (buildRequireBoots
          ? getBuildItemPool(db.items, { category: poolCategory, excluded: excludedItems, priceMode, excludedBuildItems }).filter(isBootItem).length
          : 0),
      byCategory,
      heroes: getHeroPool(db.heroes, { attribute: buildAttribute, complexity: buildComplexity, excluded: excludedHeroes }).length,
    };
  }, [db, excludedItems, excludedBuildItems, excludedHeroes, buildMode, buildCategory, buildResolvedCategory, buildAttribute, buildComplexity, buildRequireBoots]);

  if (!db) return null;

  const hero = resolveDbHero(db, buildHeroId);
  const itemObjects = buildItems.map((key) => resolveDbItem(db, key));
  const neutralItem = resolveDbItem(db, buildNeutral);
  const resolvedCategory = buildMode === 'same-category' ? buildResolvedCategory : null;
  const hasResult = hero !== null && buildItems.length === 6;
  const totalCost = hasResult ? sumItemsCost(db.items, buildItems, buildNeutral) : 0;
  const signature = hero ? buildSignature(hero.key, buildItems, buildNeutral, buildMode) : '';
  const saved = hasResult && signature !== '' && favorites.some((record) => record.id === `build:${signature}`);
  const pinCount = buildPinnedItems.length + (buildPinnedNeutral && buildNeutral ? 1 : 0) + (buildHeroPinned && buildHeroId !== null ? 1 : 0);
  const categories = ['all', ...BUILD_CATEGORIES] as Array<ItemCategory | 'all'>;

  const attributeOptions: ChipOption<HeroAttribute | 'any'>[] = ATTRIBUTES.map((attribute) => ({
    value: attribute,
    label: t(attribute === 'any' ? 'attr.any' : `attr.${attribute}`),
  }));
  const complexityOptions: ChipOption<0 | 1 | 2 | 3>[] = COMPLEXITIES.map((complexity) => ({
    value: complexity,
    label: t(complexity === 0 ? 'complexity.any' : (`complexity.${complexity}` as 'complexity.1')),
  }));

  const warning =
    pools.items < 6
      ? t('errors.not-enough-items')
      : pools.heroes === 0 && !(buildHeroPinned && hero && buildItems.length > 0)
        ? t('errors.not-enough-heroes')
        : null;

  const handleFavoriteHero = async () => {
    if (!hero) return;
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

  const handleExcludeHero = () => {
    if (!hero) return;
    const nowExcluded = toggleHeroExcluded(hero.key);
    toast(nowExcluded ? t('toast.heroExcluded') : t('toast.heroIncluded'), nowExcluded ? 'info' : 'success');
  };

  const handleSaveBuild = async () => {
    if (!hero) return;
    const items = itemObjects.filter((item): item is NonNullable<typeof item> => Boolean(item)).map(toItemLite);
    const now = Date.now();
    const record: FavoriteRecord = {
      id: `build:${signature}`,
      type: 'build',
      refId: signature,
      createdAt: now,
      snapshot: {
        build: {
          id: signature,
          createdAt: now,
          hero: toHeroLite(hero),
          items,
          neutral: neutralItem ? toItemLite(neutralItem) : null,
          totalCost,
          mode: buildMode,
          modeLabel: t(`buildMode.${buildMode}`),
        },
      },
    };
    const added = await useFavoritesStore.getState().toggle(record);
    if (added) sfx.save();
    toast(added ? t('toast.buildSaved') : t('toast.removedFavorite'), added ? 'success' : 'default');
  };

  const handleCopy = async () => {
    if (!hero) return;
    const items = itemObjects.filter((item): item is NonNullable<typeof item> => Boolean(item)).map(toItemLite);
    const ok = await copyToClipboard(copyBuildText(hero, items, neutralItem ? toItemLite(neutralItem) : null, totalCost, language, locale));
    if (ok) {
      sfx.copy();
      toast(t('toast.copied'), 'success');
    } else {
      sfx.error();
      toast(t('errors.copy-failed'), 'error');
    }
  };

  const handleExcludeItem = (index: number) => {
    const code = excludeBuildItemAndReroll(index);
    if (feedback(code)) toast(t('toast.itemExcluded'), 'info');
  };

  const handleExcludeNeutral = () => {
    const code = excludeBuildNeutralAndReroll();
    if (feedback(code)) toast(t('toast.itemExcluded'), 'info');
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
      <Panel
        title={t('gen.build.title')}
        subtitle={t('gen.build.subtitle')}
        icon={<Settings2 size={18} aria-hidden="true" />}
        className="lg:sticky lg:top-[92px]"
      >
        <div className="flex flex-col gap-5">
          <div>
            <FieldLabel>{t('gen.build.mode')}</FieldLabel>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={t('gen.build.mode')}>
              {MODES.map((option) => {
                const active = buildMode === option.mode;
                const Icon = option.icon;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBuildMode(option.mode)}
                    title={t(option.hintKey)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition-all duration-200 ${
                      active
                        ? 'border-amber-300/45 bg-gradient-to-br from-amber-300/[0.18] to-white/[0.03] text-white shadow-[0_10px_26px_-14px_rgba(217,179,108,0.65),inset_0_1px_0_rgba(255,255,255,0.15)]'
                        : 'border-white/10 bg-white/[0.03] text-[#b3bac9] hover:border-white/22 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${active ? 'bg-amber-300/20 text-amber-100' : 'bg-white/[0.05] text-[#9299a8]'}`}>
                      <Icon size={14} aria-hidden="true" />
                    </span>
                    <span className="text-xs font-extrabold leading-tight">{t(option.titleKey)}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#8f98ab]">
              {t(MODES.find((option) => option.mode === buildMode)?.hintKey ?? 'buildMode.freeHint')}
            </p>
          </div>

          <div>
            <FieldLabel>{t('gen.build.attribute')}</FieldLabel>
            <ChipGroup options={attributeOptions} value={buildAttribute} onChange={setBuildAttribute} ariaLabel={t('gen.build.attribute')} />
          </div>

          <div>
            <FieldLabel>{t('gen.build.complexity')}</FieldLabel>
            <ChipGroup options={complexityOptions} value={buildComplexity} onChange={setBuildComplexity} ariaLabel={t('gen.build.complexity')} />
          </div>

          <div>
            <FieldLabel>{t('gen.build.category')}</FieldLabel>
            <select
              className="field disabled:cursor-not-allowed disabled:opacity-55"
              value={buildCategory}
              disabled={buildMode === 'same-category'}
              onChange={(event) => setBuildCategory((event.target.value === 'all' ? 'all' : event.target.value) as ItemCategory | 'all')}
              aria-label={t('gen.build.category')}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {t(`cat.${category}`)}
                  {buildMode !== 'same-category' ? ` · ${pools.byCategory.get(category) ?? 0}` : ''}
                </option>
              ))}
            </select>
            {buildMode === 'same-category' && (
              <p className="mt-2 text-[11.5px] font-semibold text-amber-200/85">
                {resolvedCategory && hasResult
                  ? t('gen.build.categoryAuto', { category: t(`cat.${resolvedCategory}`) })
                  : t('buildMode.same-categoryHint')}
              </p>
            )}
          </div>

          <Toggle
            checked={false}
            onChange={setBuildIncludeNeutral}
            label={t('gen.build.neutralToggle')}
            hint={t('gen.build.neutralToggleHint')}
            disabled
            compact
          />

          <Toggle
            checked={buildRequireBoots}
            onChange={setBuildRequireBoots}
            label={t('gen.build.requireBoots')}
            hint={t('gen.build.requireBootsHint')}
            compact
          />

          <PoolSummary
            poolLabel={t('gen.build.poolInfo', { count: pools.items })}
            excludedInfoLabel={t('gen.items.excludedInfo', { count: excludedItems.length })}
            manageLabel={t('gen.items.manageExclusions')}
            warning={warning}
          >
            {t('gen.hero.poolInfo', { count: pools.heroes })}
          </PoolSummary>

          <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => feedback(rollBuild())}>
            <Dices size={19} aria-hidden="true" />
            {hasResult ? t('gen.build.roll') : t('common.generate')}
          </button>
        </div>
      </Panel>

      <ResultShell>
        {!hasResult || !hero ? (
          <div className="glass relative flex flex-col items-center overflow-hidden rounded-[1.6rem] px-6 py-14 text-center sm:py-20">
            <div
              className="pointer-events-none absolute inset-0 opacity-80"
              style={{
                background:
                  'radial-gradient(55% 60% at 50% 0%, rgba(217,179,108,0.22) 0%, transparent 70%), radial-gradient(45% 45% at 85% 100%, rgba(217,68,80,0.2) 0%, transparent 70%)',
              }}
              aria-hidden="true"
            />
            <span className="animate-float-y relative mb-6 flex h-20 w-20 items-center justify-center rounded-[1.6rem] border border-white/12 bg-gradient-to-br from-amber-300/30 via-ember/20 to-white/[0.02] text-amber-100 shadow-[0_24px_60px_-22px_rgba(217,179,108,0.7)]">
              <Layers size={36} aria-hidden="true" />
            </span>
            <h2 className="relative font-display text-xl font-extrabold text-white sm:text-2xl">{t('gen.build.title')}</h2>
            <p className="relative mt-3 max-w-md text-sm leading-relaxed text-[#9aa3b5]">{t('gen.build.subtitle')}</p>
            <button type="button" className="btn btn-primary btn-lg relative mt-7" onClick={() => feedback(rollBuild())}>
              <Dices size={19} aria-hidden="true" />
              {t('common.generate')}
            </button>
          </div>
        ) : (
          <>
            {/* Hero banner */}
            <div key={hero.id} className="reveal relative overflow-hidden rounded-[1.6rem] border border-white/10 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.95)]">
              <HeroArt
                hero={hero}
                variant="portrait"
                className="aspect-[16/10] w-full sm:aspect-[16/6]"
                imgClassName="object-cover object-top"
                eager
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070a12] via-[#070a12]/40 to-transparent" aria-hidden="true" />
              <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
                <span className="chip chip-gold !min-h-[1.8rem] !bg-[#0b0f19]/65 !backdrop-blur-md">
                  <UserRound size={12} aria-hidden="true" />
                  {t('gen.build.hero')}
                </span>
                <div className="flex items-center gap-2">
                  {buildHeroPinned && (
                    <span className="chip chip-gold !min-h-[1.8rem] !bg-[#0b0f19]/65 !backdrop-blur-md">
                      <Pin size={12} aria-hidden="true" />
                      {t('common.pinned')}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleFavoriteHero}
                    aria-pressed={favorites.some((record) => record.id === `hero:${hero.key}`)}
                    aria-label={favorites.some((record) => record.id === `hero:${hero.key}`) ? t('common.removeFavorite') : t('common.addFavorite')}
                    title={favorites.some((record) => record.id === `hero:${hero.key}`) ? t('common.removeFavorite') : t('common.addFavorite')}
                    className={`icon-btn !bg-[#0b0f19]/65 backdrop-blur-md ${
                      favorites.some((record) => record.id === `hero:${hero.key}`) ? 'is-active-gold' : ''
                    }`}
                  >
                    <Star
                      size={17}
                      fill={favorites.some((record) => record.id === `hero:${hero.key}`) ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
              <div className="absolute inset-x-4 bottom-4 sm:inset-x-6">
                <h2 className="font-display text-[1.6rem] font-extrabold leading-[1.05] tracking-[-0.01em] text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] sm:text-4xl">
                  {hero.nameEn}
                </h2>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <AttrBadge attribute={hero.primaryAttr} />
                  <span className="chip !min-h-[1.55rem] !bg-[#0b0f19]/55 !px-2.5 !text-[0.68rem] backdrop-blur-md">
                    {t(`attack.${hero.attackType}`)}
                  </span>
                  <span className="chip !min-h-[1.55rem] !bg-[#0b0f19]/55 !px-2.5 !text-[0.68rem] backdrop-blur-md">
                    <ComplexityMeter value={hero.complexity} />
                  </span>
                </div>
              </div>
            </div>

            {/* Hero actions */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleBuildHeroPin}
                aria-pressed={buildHeroPinned}
                className={`btn btn-sm ${buildHeroPinned ? 'btn-gold' : 'btn-secondary'}`}
              >
                {buildHeroPinned ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />}
                {buildHeroPinned ? t('gen.build.heroPinned') : t('gen.hero.pinHero')}
              </button>
              <button
                type="button"
                onClick={() => feedback(rerollBuildHero())}
                className="btn btn-sm btn-secondary"
                title={buildHeroPinned ? t('errors.all-pinned') : t('common.reroll')}
              >
                <RefreshCw size={15} aria-hidden="true" />
                {t('gen.build.hero')}
              </button>
              <button type="button" onClick={() => setProfileId(hero.id)} className="btn btn-sm btn-secondary">
                <UserRound size={15} aria-hidden="true" />
                {t('gen.hero.openProfile')}
              </button>
              <button type="button" onClick={handleExcludeHero} className="btn btn-sm btn-ghost hover:!text-rose-200">
                {excludedHeroes.includes(hero.key) ? t('gen.hero.includeHero') : t('gen.hero.excludeHero')}
              </button>
            </div>

            {/* Summary + actions */}
            <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/25 bg-amber-300/10 text-amber-200">
                  <Coins size={19} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#838ca0]">{t('common.totalCost')}</p>
                  <p className="font-display text-xl font-extrabold leading-tight text-amber-200">{formatNumber(totalCost, locale)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={`btn btn-sm ${saved ? 'btn-gold' : 'btn-secondary'}`} onClick={handleSaveBuild} aria-pressed={saved}>
                  {saved ? <Star size={14} fill="currentColor" aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
                  {saved ? t('gen.build.saved') : t('gen.build.save')}
                </button>
                <button type="button" className="btn btn-sm btn-secondary" onClick={handleCopy}>
                  <Copy size={14} aria-hidden="true" />
                  {t('gen.build.copy')}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={clearBuildPins} disabled={pinCount === 0}>
                  <PinOff size={14} aria-hidden="true" />
                  {t('gen.build.resetPins')}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="chip chip-gold !min-h-[1.7rem] !px-2.5 !text-[0.68rem]">
                {t('gen.build.mode')}: {t(`buildMode.${buildMode}`)}
              </span>
              {resolvedCategory && hasResult && (
                <span className="chip chip-arcane !min-h-[1.7rem] !px-2.5 !text-[0.68rem]">
                  {t(`cat.${resolvedCategory}`)}
                </span>
              )}
              <span className="chip !min-h-[1.7rem] !px-2.5 !text-[0.68rem]">{t('gen.build.poolInfo', { count: pools.items })}</span>
              <span className="chip !min-h-[1.7rem] !px-2.5 !text-[0.68rem]">
                {t('gen.build.items')}: {buildItems.length}
              </span>
            </div>

            {/* Items */}
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">
                <Layers size={13} aria-hidden="true" />
                {t('gen.build.items')}
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {itemObjects.map((item, index) => {
                  const key = buildItems[index] ?? '';
                  const pinned = buildPinnedItems.includes(key);
                  return (
                    <ItemSlotCard
                      key={index}
                      item={item}
                      heading={`${t('gen.items.slot')} ${index + 1}`}
                      pinned={pinned}
                      onPin={() => toggleBuildPin(key)}
                      onReroll={() => feedback(rerollBuildItem(index))}
                      onExclude={() => handleExcludeItem(index)}
                      onOpen={item ? () => setDetailKey(item.key) : undefined}
                    />
                  );
                })}
              </div>
            </div>

            {/* Neutral */}
            {buildIncludeNeutral && (
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">
                  <Gem size={13} aria-hidden="true" />
                  {t('gen.build.neutral')}
                </h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {buildNeutral !== null ? (
                    <ItemSlotCard
                      key={buildNeutral}
                      item={neutralItem}
                      heading={t('common.neutralSlot')}
                      pinned={buildPinnedNeutral}
                      onPin={() => toggleBuildPin(buildNeutral)}
                      onReroll={() => feedback(rerollBuildNeutral())}
                      onExclude={handleExcludeNeutral}
                      onOpen={neutralItem ? () => setDetailKey(neutralItem.key) : undefined}
                    />
                  ) : (
                    <div className="glass-soft col-span-2 flex items-center justify-center rounded-[1.35rem] border-dashed px-4 py-6 text-center text-xs font-semibold text-[#8f98ab] sm:col-span-1">
                      {t('gen.build.noNeutral')}
                    </div>
                  )}
                </div>
              </div>
            )}

            <p className="flex items-center gap-2 text-xs leading-relaxed text-[#8f98ab]">
              <Pin size={13} className="shrink-0 text-amber-200/70" aria-hidden="true" />
              {t('gen.items.pinHint')}
            </p>

            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary flex-1 sm:flex-none" onClick={() => feedback(rollBuild())}>
                <RotateCcw size={16} aria-hidden="true" />
                {t('gen.build.roll')}
              </button>
            </div>
          </>
        )}
      </ResultShell>

      <ItemDetailModal itemKey={detailKey} onClose={() => setDetailKey(null)} onSelectItem={setDetailKey} />
      <HeroDetailModal heroId={profileId} onClose={() => setProfileId(null)} />
    </div>
  );
}
