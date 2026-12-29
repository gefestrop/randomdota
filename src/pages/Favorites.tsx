import { ArrowRight, Coins, ExternalLink, Flame, Gem, Layers, Package, Shield, Star, Trash2, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { FavoriteRecord, FavoriteType, HistoryEntry } from '../../shared/types';
import { AttrBadge, CategoryBadge, ComplexityMeter } from '../components/badges';
import { BuildFavoriteCard, ChallengeFavoriteCard } from '../components/FavoriteCards';
import { HeroArt } from '../components/HeroArt';
import { ItemArt } from '../components/ItemArt';
import { ConfirmDialog, EmptyState, PageHeader } from '../components/ui';
import { itemName } from '../lib/entities';
import { formatNumber } from '../lib/format';
import { useT, type TranslationKey } from '../lib/i18n';
import { useHistoryActions } from '../lib/useHistoryActions';
import { useFavoritesStore } from '../lib/userFavorites';
import { toast } from '../store/useToastStore';

type Tab = 'all' | FavoriteType;

interface TabDef {
  id: Tab;
  labelKey: TranslationKey;
}

const TABS: TabDef[] = [
  { id: 'all', labelKey: 'favorites.tab.all' },
  { id: 'item', labelKey: 'favorites.tab.items' },
  { id: 'hero', labelKey: 'favorites.tab.heroes' },
  { id: 'build', labelKey: 'favorites.tab.builds' },
  { id: 'challenge', labelKey: 'favorites.tab.challenges' },
];

const EMPTY_ACTIONS: Record<Exclude<Tab, 'all'>, { labelKey: TranslationKey; to: string }> = {
  item: { labelKey: 'favorites.emptyItems', to: '/items' },
  hero: { labelKey: 'favorites.emptyHeroes', to: '/heroes' },
  build: { labelKey: 'favorites.emptyBuilds', to: '/randomizer?mode=build' },
  challenge: { labelKey: 'favorites.emptyChallenges', to: '/challenges' },
};

const EMPTY_ICONS: Record<Exclude<Tab, 'all'>, LucideIcon> = {
  item: Package,
  hero: Shield,
  build: Layers,
  challenge: Flame,
};

function sectionMeta(type: FavoriteType): { labelKey: TranslationKey; icon: LucideIcon; tile: string } {
  switch (type) {
    case 'build':
      return { labelKey: 'favorites.tab.builds', icon: Layers, tile: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200' };
    case 'challenge':
      return { labelKey: 'favorites.tab.challenges', icon: Flame, tile: 'border-rose-400/25 bg-rose-400/10 text-rose-200' };
    case 'item':
      return { labelKey: 'favorites.tab.items', icon: Package, tile: 'border-amber-300/25 bg-amber-300/10 text-amber-200' };
    default:
      return { labelKey: 'favorites.tab.heroes', icon: Shield, tile: 'border-sky-400/25 bg-sky-400/10 text-sky-200' };
  }
}

const SECTION_ORDER: FavoriteType[] = ['build', 'challenge', 'item', 'hero'];

export function Favorites() {
  const { t, language, locale } = useT();
  const favorites = useFavoritesStore((state) => state.favorites);
  const { exact } = useHistoryActions();
  const [tab, setTab] = useState<Tab>('all');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const counts = useMemo(() => {
    const result: Record<Tab, number> = { all: favorites.length, item: 0, hero: 0, build: 0, challenge: 0 };
    for (const record of favorites) result[record.type] += 1;
    return result;
  }, [favorites]);

  const filtered = useMemo(
    () => (tab === 'all' ? favorites : favorites.filter((record) => record.type === tab)),
    [favorites, tab],
  );

  const removeFavorite = (id: string) => {
    void useFavoritesStore
      .getState()
      .remove(id)
      .catch(() => undefined);
    toast(t('toast.removedFavorite'), 'default');
  };

  const handleClearAll = () => {
    void useFavoritesStore
      .getState()
      .clearAll()
      .catch(() => undefined);
    toast(t('favorites.cleared'), 'success');
  };

  const openBuild = (record: FavoriteRecord) => {
    if (!('build' in record.snapshot)) return;
    const build = record.snapshot.build;
    const title = t('gen.build.genTitle', { name: build.hero.nameEn });
    const entry: HistoryEntry = {
      id: `favorite-${record.id}`,
      createdAt: record.createdAt,
      type: 'build',
      titleRu: title,
      titleEn: title,
      subtitleRu: '',
      subtitleEn: '',
      payload: {
        mode: 'build',
        heroId: build.hero.id,
        items: build.items.map((item) => item.key),
        neutral: build.neutral ? build.neutral.key : null,
        pinned: [],
        settings: {
          attribute: 'any',
          complexity: 0,
          category: 'all',
          mode: build.mode,
          includeNeutral: build.neutral !== null,
        },
      },
    };
    exact(entry);
  };

  const openChallenge = (record: FavoriteRecord) => {
    if (!('challenge' in record.snapshot)) return;
    const challenge = record.snapshot.challenge;
    const entry: HistoryEntry = {
      id: `favorite-${record.id}`,
      createdAt: record.createdAt,
      type: 'challenge',
      titleRu: challenge.titleRu,
      titleEn: challenge.titleEn,
      subtitleRu: '',
      subtitleEn: '',
      payload: { mode: 'challenge', challenge },
    };
    exact(entry);
  };

  const renderBuilds = (records: FavoriteRecord[]) => (
    <div className="grid gap-4 xl:grid-cols-2">
      {records.map((record) => (
        <BuildFavoriteCard key={record.id} record={record} onOpen={() => openBuild(record)} onRemove={() => removeFavorite(record.id)} />
      ))}
    </div>
  );

  const renderChallenges = (records: FavoriteRecord[]) => (
    <div className="grid gap-4 xl:grid-cols-2">
      {records.map((record) => (
        <ChallengeFavoriteCard
          key={record.id}
          record={record}
          onOpen={() => openChallenge(record)}
          onRemove={() => removeFavorite(record.id)}
        />
      ))}
    </div>
  );

  const renderItems = (records: FavoriteRecord[]) => (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {records.map((record) => {
        if (!('item' in record.snapshot)) return null;
        const item = record.snapshot.item;
        const name = itemName(item, language);
        return (
          <article key={record.id} className="glass glass-hover flex items-center gap-3 rounded-2xl p-3.5">
            <ItemArt
              item={item}
              className="slot-icon-wrap !aspect-square !w-14 shrink-0 !rounded-xl"
              imgClassName="p-1"
              showWatermark={false}
            />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-extrabold leading-snug text-white" title={name}>
                {name}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <CategoryBadge category={item.category} isNeutral={item.isNeutral} neutralTier={item.neutralTier} />
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-200/95">
                  <Coins size={12} aria-hidden="true" />
                  {item.cost && item.cost > 0 ? formatNumber(item.cost, locale) : t('common.free')}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Link
                to={`/items?item=${encodeURIComponent(item.key)}`}
                className="icon-btn hover:!border-amber-300/45 hover:!bg-amber-300/15 hover:!text-amber-100"
                aria-label={`${t('favorites.open')}: ${name}`}
                title={t('favorites.open')}
              >
                <ExternalLink size={15} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="icon-btn hover:!border-rose-400/45 hover:!bg-rose-500/15 hover:!text-rose-200"
                onClick={() => removeFavorite(record.id)}
                aria-label={t('favorites.remove')}
                title={t('favorites.remove')}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );

  const renderHeroes = (records: FavoriteRecord[]) => (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {records.map((record) => {
        if (!('hero' in record.snapshot)) return null;
        const hero = record.snapshot.hero;
        return (
          <article key={record.id} className="glass glass-hover flex items-center gap-3 rounded-2xl p-3.5">
            <HeroArt
              hero={hero}
              variant="portrait"
              className="aspect-square w-16 shrink-0 overflow-hidden rounded-xl border border-white/10"
              imgClassName="object-cover object-top"
            />
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-[0.95rem] font-extrabold leading-snug text-white" title={hero.nameEn}>
                {hero.nameEn}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <AttrBadge attribute={hero.primaryAttr} />
                <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">{t(`attack.${hero.attackType}`)}</span>
                <ComplexityMeter value={hero.complexity} />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Link
                to={`/heroes?hero=${hero.id}`}
                className="icon-btn hover:!border-sky-400/45 hover:!bg-sky-400/15 hover:!text-sky-100"
                aria-label={`${t('favorites.open')}: ${hero.nameEn}`}
                title={t('favorites.open')}
              >
                <ExternalLink size={15} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="icon-btn hover:!border-rose-400/45 hover:!bg-rose-500/15 hover:!text-rose-200"
                onClick={() => removeFavorite(record.id)}
                aria-label={t('favorites.remove')}
                title={t('favorites.remove')}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );

  const renderSection = (type: FavoriteType, records: FavoriteRecord[]) => (
    <section key={type} aria-labelledby={`favorites-section-${type}`}>
      <div className="mb-4 flex items-center gap-2.5">
        {(() => {
          const meta = sectionMeta(type);
          const Icon = meta.icon;
          return (
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${meta.tile}`}>
              <Icon size={16} aria-hidden="true" />
            </span>
          );
        })()}
        <h2 id={`favorites-section-${type}`} className="font-display text-lg font-extrabold text-white sm:text-xl">
          {t(sectionMeta(type).labelKey)}
        </h2>
        <span className="chip chip-gold !min-h-[1.6rem] !px-2.5 !text-[0.68rem]">{records.length}</span>
      </div>
      {type === 'build' && renderBuilds(records)}
      {type === 'challenge' && renderChallenges(records)}
      {type === 'item' && renderItems(records)}
      {type === 'hero' && renderHeroes(records)}
    </section>
  );

  const renderEmpty = () => {
    if (tab === 'all') {
      return (
        <EmptyState
          icon={<Star size={26} aria-hidden="true" />}
          title={t('favorites.emptyTitle')}
          description={t('favorites.emptyDesc')}
          action={
            <>
              <Link to="/items" className="btn btn-primary">
                <Package size={16} aria-hidden="true" />
                {t('favorites.emptyItems')}
              </Link>
              <Link to="/randomizer?mode=build" className="btn btn-secondary">
                <Layers size={16} aria-hidden="true" />
                {t('favorites.emptyBuilds')}
              </Link>
            </>
          }
        />
      );
    }
    const action = EMPTY_ACTIONS[tab];
    const Icon = EMPTY_ICONS[tab];
    return (
      <EmptyState
        icon={<Icon size={26} aria-hidden="true" />}
        title={t('favorites.emptyTitle')}
        description={t('favorites.emptyDesc')}
        action={
          <Link to={action.to} className="btn btn-primary">
            {t(action.labelKey)}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      />
    );
  };

  const visibleSections = SECTION_ORDER.map((type) => ({
    type,
    records: filtered.filter((record) => record.type === type),
  })).filter((section) => section.records.length > 0);

  return (
    <div>
      <PageHeader eyebrow={t('favorites.eyebrow')} title={t('favorites.title')} subtitle={t('favorites.subtitle')} />

      <div className="mb-7 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label={t('nav.favorites')}
          className="segmented w-full overflow-x-auto lg:w-auto"
        >
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`segmented-item ${active ? 'is-active-ember' : ''}`}
              >
                {t(item.labelKey)}
                <span
                  className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-white/[0.08] text-[#a3aabb]'
                  }`}
                >
                  {counts[item.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold text-[#9299a8]">{t('favorites.count', { count: favorites.length })}</span>
          {favorites.length > 0 && (
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmOpen(true)}>
              <Trash2 size={14} aria-hidden="true" />
              {t('favorites.clearAll')}
            </button>
          )}
        </div>
      </div>

      {visibleSections.length === 0 ? (
        renderEmpty()
      ) : (
        <div className="flex flex-col gap-10">
          {visibleSections.map((section) => renderSection(section.type, section.records))}
        </div>
      )}

      {/* Small hint when a specific tab is empty but other favorites exist */}
      {visibleSections.length === 0 && tab === 'all' && counts.all === 0 && (
        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-[#7f8798]">
          <Gem size={13} aria-hidden="true" />
          {t('settings.aboutData')}
        </p>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={t('favorites.clearAll')}
        description={t('favorites.clearConfirm')}
        confirmLabel={t('favorites.clearAll')}
        onConfirm={handleClearAll}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
