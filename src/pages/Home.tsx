import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Coins,
  Database,
  Dices,
  Flame,
  Gem,
  Layers,
  Package,
  RefreshCw,
  Shield,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { DotaDatabase, DotaMeta, Item } from '../../shared/types';
import { HeroArt } from '../components/HeroArt';
import { HistoryCard } from '../components/HistoryCard';
import { ItemArt } from '../components/ItemArt';
import { EmptyState, SectionTitle } from '../components/ui';
import { itemName } from '../lib/entities';
import { formatDateTime, formatNumber, relativeTime } from '../lib/format';
import { generateBuild } from '../lib/generators';
import { useT, type TranslationKey } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { useHistoryActions } from '../lib/useHistoryActions';
import { useNow } from '../lib/useNow';
import { useHistoryStore } from '../lib/userHistory';
import { useDataStore } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { toast } from '../store/useToastStore';
import { AttrBadge, ComplexityMeter } from '../components/badges';

interface Showcase {
  heroId: number;
  items: string[];
  neutral: string | null;
  totalCost: number;
}

/** Pure teaser roll — respects the user's exclusions, falls back to the full pool when nothing is left. */
function createShowcase(db: DotaDatabase, excludedItems: readonly string[], excludedHeroes: readonly string[]): Showcase | null {
  const attempts = [
    { excludedItems, excludedHeroes },
    { excludedItems: [], excludedHeroes },
  ];
  for (const attempt of attempts) {
    try {
      const roll = generateBuild({
        items: db.items,
        heroes: db.heroes,
        mode: 'free',
        attribute: 'any',
        complexity: 0,
        category: 'all',
        includeNeutral: true,
        excludedItems: attempt.excludedItems,
        excludedHeroes: attempt.excludedHeroes,
      });
      return { heroId: roll.heroId, items: roll.items, neutral: roll.neutral, totalCost: roll.totalCost };
    } catch {
      // Try the next pool configuration.
    }
  }
  return null;
}

function sourceLabelKey(id: string): TranslationKey | null {
  if (id === 'dota-items') return 'about.sourceValveItems';
  if (id === 'dota-heroes') return 'about.sourceValveHeroes';
  if (id.startsWith('opendota')) return 'about.sourceOpenDota';
  return null;
}

interface FeatureDef {
  key: 'items' | 'hero' | 'build' | 'challenge';
  icon: LucideIcon;
  to: string;
  tile: string;
  glow: string;
}

const FEATURES: FeatureDef[] = [
  {
    key: 'items',
    icon: Package,
    to: '/randomizer?mode=items',
    tile: 'border-amber-300/25 bg-amber-300/10 text-amber-200',
    glow: 'rgba(217,179,108,0.2)',
  },
  {
    key: 'hero',
    icon: UserRound,
    to: '/randomizer?mode=hero',
    tile: 'border-sky-400/25 bg-sky-400/10 text-sky-200',
    glow: 'rgba(120,155,255,0.22)',
  },
  {
    key: 'build',
    icon: Layers,
    to: '/randomizer?mode=build',
    tile: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
    glow: 'rgba(52,211,153,0.18)',
  },
  {
    key: 'challenge',
    icon: Flame,
    to: '/challenges',
    tile: 'border-rose-400/25 bg-rose-400/10 text-rose-200',
    glow: 'rgba(217,68,80,0.24)',
  },
];

interface ChangeChip {
  key: string;
  label: string;
  names: string;
  tone: string;
}

function buildChangeChips(t: ReturnType<typeof useT>['t'], changes: DotaMeta['changes']): ChangeChip[] {
  const chips: ChangeChip[] = [];
  const push = (key: string, label: string, refs: Array<{ name: string }>, tone: string) => {
    if (refs.length === 0) return;
    chips.push({ key, label: `${label}: ${refs.length}`, names: refs.map((ref) => ref.name).join(', '), tone });
  };
  push('added-items', `${t('home.fresh.added')} · ${t('home.fresh.itemsWord')}`, changes.addedItems, 'chip-success');
  push('removed-items', `${t('home.fresh.removed')} · ${t('home.fresh.itemsWord')}`, changes.removedItems, 'chip-ember');
  push('added-heroes', `${t('home.fresh.added')} · ${t('home.fresh.heroesWord')}`, changes.addedHeroes, 'chip-success');
  push('removed-heroes', `${t('home.fresh.removed')} · ${t('home.fresh.heroesWord')}`, changes.removedHeroes, 'chip-ember');
  return chips;
}

export function Home() {
  const { t, language, locale } = useT();
  const db = useDataStore((state) => state.db);
  const syncing = useDataStore((state) => state.syncing);
  const refresh = useDataStore((state) => state.refresh);
  const historyEntries = useHistoryStore((state) => state.entries);
  const now = useNow(30_000);
  const { repeat, exact } = useHistoryActions();
  const [showcase, setShowcase] = useState<Showcase | null>(null);
  const [checking, setChecking] = useState(false);

  const rollShowcase = useCallback((withSound: boolean) => {
    const currentDb = useDataStore.getState().db;
    if (!currentDb) return;
    const settings = useSettingsStore.getState();
    const next = createShowcase(currentDb, settings.excludedItems, settings.excludedHeroes);
    if (!next) return;
    setShowcase(next);
    if (withSound) sfx.roll();
  }, []);

  useEffect(() => {
    rollShowcase(false);
  }, [rollShowcase]);

  const showcaseHero = useMemo(() => {
    if (!db || !showcase) return null;
    return db.heroes.find((hero) => hero.id === showcase.heroId) ?? null;
  }, [db, showcase]);

  const showcaseItems = useMemo<Item[]>(() => {
    if (!db || !showcase) return [];
    const byKey = new Map(db.items.map((item) => [item.key, item]));
    return showcase.items
      .map((key) => byKey.get(key))
      .filter((item): item is Item => Boolean(item));
  }, [db, showcase]);

  const showcaseNeutral = useMemo<Item | null>(() => {
    if (!db || !showcase?.neutral) return null;
    return db.items.find((item) => item.key === showcase.neutral) ?? null;
  }, [db, showcase]);

  if (!db) return null;

  const meta = db.meta;
  const counts = meta.counts;
  const changes = meta.changes;
  const changeChips = buildChangeChips(t, changes);
  const synced = meta.lastSyncOk && meta.source === 'live';
  const statusTime = synced ? meta.lastSyncAt : meta.lastAttemptAt;
  // The schedule is stored in the snapshot metadata; a past timestamp simply
  // means the published snapshot is older than its own refresh interval.
  const nextSyncMs = new Date(meta.nextSyncAt).getTime();
  const nextSyncLabel = Number.isNaN(nextSyncMs) ? '—' : relativeTime(nextSyncMs, now, t);
  const fallbackNote = !meta.lastSyncOk ? t('home.fresh.fallback') : meta.lastError ? `${t('home.fresh.fallback')} (${meta.lastError})` : null;

  const stats = [
    { value: counts.items, label: t('home.statItems') },
    { value: counts.heroes, label: t('home.statHeroes') },
    { value: counts.neutralItems, label: t('home.statNeutrals') },
    { value: 6, label: t('home.statSlots') },
  ];

  const handleSync = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const result = await refresh();
      if (result.error === 'sync-in-progress') {
        toast(t('home.fresh.syncing'), 'info');
      } else if (!result.ok) {
        sfx.error();
        toast(t('toast.syncFailed'), 'error');
      } else {
        sfx.save();
        toast(result.changed ? t('toast.syncSuccess') : t('toast.syncNoChanges'), 'success');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleDeleteHistory = (id: string) => {
    void useHistoryStore
      .getState()
      .remove(id)
      .then(() => toast(t('history.removed'), 'default'))
      .catch(() => undefined);
  };

  const busy = checking || syncing;

  return (
    <div className="flex flex-col gap-16 sm:gap-20 lg:gap-24">
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="relative">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-10">
          <div className="reveal relative">
            <span className="eyebrow">{t('home.eyebrow')}</span>
            <h1 className="mt-5 font-display text-[3.1rem] font-black leading-[0.92] tracking-[-0.03em] sm:text-[4.4rem] lg:text-[5.1rem]">
              <span className="text-steel-gradient block">{t('home.titleA')}</span>
              <span className="text-ember-gradient block drop-shadow-[0_18px_50px_rgba(217,68,80,0.3)]">{t('home.titleB')}</span>
            </h1>
            <p className="mt-5 max-w-xl text-[0.97rem] leading-relaxed text-[#a3aabb] sm:text-lg">{t('home.subtitle')}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/randomizer" className="btn btn-primary btn-lg">
                <Dices size={19} aria-hidden="true" />
                {t('home.ctaPrimary')}
              </Link>
              <Link to="/challenges?preset=random" className="btn btn-secondary btn-lg">
                <Flame size={18} className="text-[#ef6b76]" aria-hidden="true" />
                {t('home.ctaSecondary')}
              </Link>
            </div>

            <dl className="mt-9 grid max-w-xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.label} className="glass-soft rounded-2xl px-3.5 py-3">
                  <dt className="sr-only">{stat.label}</dt>
                  <dd>
                    <span className="block font-display text-2xl font-extrabold leading-none text-white">{stat.value}</span>
                    <span className="mt-1.5 block text-[11px] font-semibold leading-snug text-[#9299a8]">{stat.label}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Live showcase */}
          <div className="glass sheen relative overflow-hidden rounded-[1.75rem] p-4 sm:p-5">
            <div
              className="pointer-events-none absolute inset-0 opacity-80"
              style={{
                background:
                  'radial-gradient(55% 45% at 85% 0%, rgba(217,68,80,0.22) 0%, transparent 70%), radial-gradient(45% 45% at 5% 100%, rgba(120,155,255,0.16) 0%, transparent 70%)',
              }}
              aria-hidden="true"
            />
            <div className="relative flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-[12px] font-extrabold uppercase tracking-[0.18em] text-white/90">
                <Sparkles size={15} className="text-amber-200" aria-hidden="true" />
                {t('home.showcase.title')}
              </h2>
              <span className="chip chip-success !min-h-[1.6rem] !px-2.5 !text-[0.65rem] uppercase tracking-wider">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" aria-hidden="true" />
                {t('home.showcase.live')}
              </span>
            </div>

            {showcase && showcaseHero ? (
              <div key={`${showcase.heroId}-${showcase.items.join('-')}-${showcase.neutral ?? ''}`} className="reveal relative">
                <div className="relative mt-4 overflow-hidden rounded-[1.3rem] border border-white/10 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.95)]">
                  <HeroArt
                    hero={showcaseHero}
                    variant="portrait"
                    className="aspect-[16/7] w-full sm:aspect-[16/6]"
                    imgClassName="object-cover object-top"
                    eager
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070a12] via-[#070a12]/35 to-transparent" aria-hidden="true" />
                  <div className="absolute inset-x-4 bottom-3.5">
                    <span className="eyebrow eyebrow-plain">{t('home.showcase.hero')}</span>
                    <h3 className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-[-0.01em] text-white drop-shadow-[0_3px_16px_rgba(0,0,0,0.9)] sm:text-[1.9rem]">
                      {showcaseHero.nameEn}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <AttrBadge attribute={showcaseHero.primaryAttr} />
                      <span className="chip !min-h-[1.55rem] !bg-[#0b0f19]/55 !px-2.5 !text-[0.68rem] backdrop-blur-md">
                        <ComplexityMeter value={showcaseHero.complexity} withLabel />
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8f98ab]">
                      {t('home.showcase.items')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-200" title={t('home.showcase.total')}>
                      <Coins size={13} aria-hidden="true" />
                      {formatNumber(showcase.totalCost, locale)}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-2">
                    {showcaseItems.map((item, index) => (
                      <div key={`${item.key}-${index}`} className="flex min-w-0 flex-col items-center gap-1.5" title={itemName(item, language)}>
                        <ItemArt
                          item={item}
                          className="slot-icon-wrap !aspect-square !w-full !rounded-xl"
                          imgClassName="p-1.5"
                          showWatermark={false}
                        />
                        <span className="hidden w-full truncate text-center text-[10.5px] font-bold leading-tight text-[#b3bac9] sm:block">
                          {itemName(item, language)}
                        </span>
                      </div>
                    ))}
                  </div>
                  {showcaseNeutral && (
                    <div className="glass-soft mt-3 flex items-center gap-2.5 rounded-xl p-2 pr-3">
                      <ItemArt
                        item={showcaseNeutral}
                        className="slot-icon-wrap !aspect-square !w-9 shrink-0 !rounded-lg"
                        imgClassName="p-1"
                        showWatermark={false}
                      />
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <Gem size={13} className="shrink-0 text-amber-200/80" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#838ca0]">
                            {t('home.showcase.neutral')}
                          </span>
                          <span className="block truncate text-xs font-bold text-white/90">{itemName(showcaseNeutral, language)}</span>
                        </span>
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => rollShowcase(true)}>
                    <RefreshCw size={14} aria-hidden="true" />
                    {t('home.showcase.reroll')}
                  </button>
                  <Link to="/randomizer?mode=build" className="btn btn-sm btn-primary flex-1 sm:flex-none">
                    <ArrowRight size={15} aria-hidden="true" />
                    {t('home.showcase.open')}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="relative flex min-h-[18rem] items-center justify-center text-sm text-[#9299a8]">{t('common.loading')}</div>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------ Features ----------------------------- */}
      <section>
        <SectionTitle eyebrow={t('home.features.eyebrow')} title={t('home.features.title')} subtitle={t('home.features.subtitle')} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.key}
                to={feature.to}
                className="glass glass-hover sheen group relative flex flex-col overflow-hidden rounded-[1.5rem] p-5"
              >
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-60 transition-opacity duration-300 group-hover:opacity-90"
                  style={{ background: `radial-gradient(70% 100% at 20% 0%, ${feature.glow} 0%, transparent 75%)` }}
                  aria-hidden="true"
                />
                <div className="relative flex items-start justify-between gap-2">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${feature.tile}`}>
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="chip !min-h-[1.7rem] !px-2.5 !text-[0.65rem]">{t(`home.feature.${feature.key}.tag`)}</span>
                </div>
                <h3 className="relative mt-5 font-display text-[1.08rem] font-extrabold leading-snug text-white">
                  {t(`home.feature.${feature.key}.title`)}
                </h3>
                <p className="relative mt-2 flex-1 text-[13px] leading-relaxed text-[#9aa3b5]">{t(`home.feature.${feature.key}.desc`)}</p>
                <span className="relative mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-extrabold text-amber-200/90 transition-colors group-hover:text-amber-100">
                  {t(`home.feature.${feature.key}.link`)}
                  <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>

        {/* Catalog wide card */}
        <div className="glass glass-hover sheen relative mt-4 flex flex-col gap-5 overflow-hidden rounded-[1.5rem] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{ background: 'radial-gradient(50% 120% at 100% 50%, rgba(120,155,255,0.16) 0%, transparent 70%)' }}
            aria-hidden="true"
          />
          <div className="relative flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-indigo-300/25 bg-indigo-400/10 text-indigo-200">
              <BookOpen size={22} aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-[1.08rem] font-extrabold leading-snug text-white">{t('home.feature.catalog.title')}</h3>
              <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#9aa3b5]">{t('home.feature.catalog.desc')}</p>
            </div>
          </div>
          <div className="relative flex shrink-0 flex-wrap gap-2">
            <Link to="/items" className="btn btn-sm btn-secondary">
              <Package size={15} aria-hidden="true" />
              {t('home.feature.catalog.link')}
            </Link>
            <Link to="/heroes" className="btn btn-sm btn-secondary">
              <Shield size={15} aria-hidden="true" />
              {t('nav.heroes')}
            </Link>
          </div>
        </div>
      </section>

      {/* --------------------------- Recent history -------------------------- */}
      <section>
        <SectionTitle
          eyebrow={t('home.recent.eyebrow')}
          title={t('home.recent.title')}
          action={
            historyEntries.length > 0 ? (
              <Link to="/history" className="btn btn-sm btn-secondary">
                <Clock3 size={15} aria-hidden="true" />
                {t('home.recent.all')}
              </Link>
            ) : undefined
          }
        />
        {historyEntries.length === 0 ? (
          <EmptyState
            icon={<Clock3 size={26} aria-hidden="true" />}
            title={t('home.recent.emptyTitle')}
            description={t('home.recent.emptyDesc')}
            action={
              <Link to="/randomizer" className="btn btn-primary">
                <Dices size={17} aria-hidden="true" />
                {t('home.recent.emptyCta')}
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-3">
            {historyEntries.slice(0, 3).map((entry) => (
              <HistoryCard
                key={entry.id}
                entry={entry}
                onRepeat={repeat}
                onExact={exact}
                onDelete={(item) => handleDeleteHistory(item.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* ------------------------------ Fresh data --------------------------- */}
      <section>
        <div className="glass relative overflow-hidden rounded-[1.75rem] p-5 sm:p-7">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              background:
                'radial-gradient(45% 55% at 0% 0%, rgba(120,155,255,0.16) 0%, transparent 70%), radial-gradient(40% 50% at 100% 100%, rgba(217,179,108,0.12) 0%, transparent 70%)',
            }}
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="eyebrow">{t('home.fresh.eyebrow')}</span>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-[-0.01em] text-white sm:text-3xl">
                {t('home.fresh.title')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#9aa3b5] sm:text-[0.95rem]">{t('home.fresh.subtitle')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`chip !min-h-[2.3rem] !px-3.5 !text-xs font-extrabold ${synced ? 'chip-success' : 'chip-gold'}`}>
                <span
                  className={`h-2 w-2 rounded-full ${
                    synced ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]' : 'bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.9)]'
                  }`}
                  aria-hidden="true"
                />
                {synced ? t('home.fresh.synced') : t('home.fresh.cache')}
              </span>
              <button type="button" className="btn btn-secondary" onClick={handleSync} disabled={busy}>
                <RefreshCw size={16} className={busy ? 'animate-spin' : ''} aria-hidden="true" />
                {busy ? t('home.fresh.checking') : t('home.fresh.check')}
              </button>
            </div>
          </div>

          <div className="relative mt-7 grid gap-4 lg:grid-cols-2">
            {/* Status */}
            <div className="glass-soft rounded-2xl p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-200/80">
                <Database size={14} aria-hidden="true" />
                {t('home.fresh.version')}
              </h3>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                  <dt className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#808a9d]">{t('home.fresh.lastSync')}</dt>
                  <dd className="mt-1 text-sm font-extrabold text-white">{relativeTime(statusTime, now, t)}</dd>
                  <dd className="mt-0.5 text-[11px] font-semibold text-[#808a9d]">{formatDateTime(statusTime, locale)}</dd>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                  <dt className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#808a9d]">{t('home.fresh.nextSync')}</dt>
                  <dd className="mt-1 text-sm font-extrabold text-white">{nextSyncLabel}</dd>
                  <dd className="mt-0.5 text-[11px] font-semibold text-[#808a9d]">{formatDateTime(meta.nextSyncAt, locale)}</dd>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                  <dt className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#808a9d]">{t('home.fresh.version')}</dt>
                  <dd className="mt-1 font-mono text-[13px] font-bold text-amber-100">{meta.version.slice(0, 12)}</dd>
                  <dd className="mt-0.5 text-[11px] font-semibold text-[#808a9d]">
                    {meta.generatedAt ? new Date(meta.generatedAt).toLocaleDateString(locale) : '—'}
                  </dd>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                  <dt className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#808a9d]">{t('common.pool')}</dt>
                  <dd className="mt-1 text-sm font-extrabold text-white">
                    {counts.itemsInPool} · {counts.heroesInPool}
                  </dd>
                  <dd className="mt-0.5 text-[11px] font-semibold text-[#808a9d]">
                    {t('home.fresh.itemsWord')} · {t('home.fresh.heroesWord')}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Sources */}
            <div className="glass-soft rounded-2xl p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-200/80">
                <Shield size={14} aria-hidden="true" />
                {t('home.fresh.sources')}
              </h3>
              <ul className="mt-4 flex flex-col gap-2">
                {meta.sources.map((source) => {
                  const labelKey = sourceLabelKey(source.id);
                  const label = labelKey ? t(labelKey) : source.label;
                  return (
                    <li
                      key={source.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            source.ok ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]' : 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.85)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-bold text-white/90">{label}</span>
                          <span className="block truncate text-[11px] text-[#808a9d]">
                            {source.records !== null ? `${source.records} ${t('common.pcs')}` : ''}
                            {source.latencyMs !== null ? ` · ${source.latencyMs} ms` : ''}
                            {source.lastSuccessAt ? ` · ${relativeTime(source.lastSuccessAt, now, t)}` : ''}
                            {!source.ok && source.lastError ? ` · ${source.lastError}` : ''}
                          </span>
                        </span>
                      </span>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="icon-btn shrink-0"
                        aria-label={label}
                        title={source.url}
                      >
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Changes */}
          <div className="relative mt-4 glass-soft rounded-2xl p-4 sm:p-5">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-200/80">{t('home.fresh.changes')}</h3>
            {changeChips.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {changeChips.map((chip) => (
                  <span key={chip.key} className={`chip !min-h-[2rem] !whitespace-normal !px-3 !py-1 !text-[0.72rem] ${chip.tone}`} title={chip.names}>
                    {chip.label}
                    <span className="max-w-[16rem] truncate font-semibold opacity-80">— {chip.names}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2.5 flex items-center gap-2 text-[13px] font-semibold text-[#a3aabb]">
                <CheckCircle2 size={15} className="text-emerald-300/85" aria-hidden="true" />
                {t('home.fresh.noChanges')}
              </p>
            )}
          </div>

          {fallbackNote && (
            <p className="relative mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-300/25 bg-amber-300/[0.08] px-4 py-3 text-[12.5px] font-semibold leading-relaxed text-amber-100/90">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{fallbackNote}</span>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
