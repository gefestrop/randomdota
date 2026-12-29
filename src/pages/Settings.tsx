import {
  Ban,
  CheckCircle2,
  Database,
  Dices,
  Info,
  Languages,
  Package,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import type { Hero, Item } from '../../shared/types';
import { AttrBadge } from '../components/badges';
import { Panel } from '../components/generators/shared';
import { HeroArt } from '../components/HeroArt';
import { ItemArt } from '../components/ItemArt';
import { ConfirmDialog, PageHeader, SearchInput, Toggle } from '../components/ui';
import { itemName } from '../lib/entities';
import { translate, useT, type Language } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { useHistoryStore } from '../lib/userHistory';
import { useDataStore } from '../store/useDataStore';
import { useGeneratorStore } from '../store/useGeneratorStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { toast } from '../store/useToastStore';

const COUNT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
const MAX_SUGGESTIONS = 8;

/* --------------------------- Excluded items panel -------------------------- */

function ExcludedItemsPanel() {
  const { t, language, locale } = useT();
  const db = useDataStore((state) => state.db);
  const excludedItems = useSettingsStore((state) => state.excludedItems);
  const excludeItem = useSettingsStore((state) => state.excludeItem);
  const includeItem = useSettingsStore((state) => state.includeItem);
  const clearExcludedItems = useSettingsStore((state) => state.clearExcludedItems);
  const [query, setQuery] = useState('');

  if (!db) return null;

  const excludedSet = new Set(excludedItems);
  const available = db.items.filter((item) => item.available);
  const q = query.trim().toLowerCase();
  const matches = q
    ? available.filter(
        (item) =>
          item.nameRu.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.key.toLowerCase().includes(q),
      )
    : [];
  const suggestions = matches.filter((item) => !excludedSet.has(item.key)).slice(0, MAX_SUGGESTIONS);

  const excludedEntries = excludedItems
    .map((key) => ({ key, item: db.items.find((candidate) => candidate.key === key) ?? null }))
    .sort((a, b) => {
      const nameA = a.item ? itemName(a.item, language) : a.key;
      const nameB = b.item ? itemName(b.item, language) : b.key;
      return nameA.localeCompare(nameB, locale);
    });

  const handleExclude = (item: Item) => {
    excludeItem(item.key);
    sfx.click();
    toast(t('toast.itemExcluded'), 'info');
    setQuery('');
  };

  const handleInclude = (key: string) => {
    includeItem(key);
    sfx.click();
    toast(t('toast.itemIncluded'), 'success');
  };

  const handleClear = () => {
    clearExcludedItems();
    toast(t('toast.itemIncluded'), 'success');
  };

  return (
    <Panel
      title={t('settings.excludedItems.title')}
      subtitle={t('settings.excludedItems.desc')}
      icon={<Package size={18} aria-hidden="true" />}
      headerAction={
        <span className={`chip !min-h-[1.9rem] !px-3 !text-[0.7rem] ${excludedItems.length > 0 ? 'chip-gold' : ''}`}>
          {t('settings.excludedCount', { count: excludedItems.length })}
        </span>
      }
    >
      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder={t('settings.searchItem')}
        ariaLabel={t('settings.searchItem')}
      />

      {q !== '' && (
        <div className="mt-3">
          {suggestions.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {suggestions.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => handleExclude(item)}
                    className="glass-soft flex w-full items-center gap-3 rounded-xl p-2 pr-2.5 text-left transition-all duration-200 hover:border-rose-400/30 hover:bg-white/[0.08]"
                  >
                    <ItemArt
                      item={item}
                      className="slot-icon-wrap !aspect-square !w-10 shrink-0 !rounded-lg"
                      imgClassName="p-1"
                      showWatermark={false}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-white">{itemName(item, language)}</span>
                      <span className="block truncate text-[11px] text-[#8f98ab]">
                        {item.nameEn} · ID {item.id}
                      </span>
                    </span>
                    <span className="chip chip-ember !min-h-[1.8rem] !px-2.5 !text-[0.66rem]">
                      <Ban size={11} aria-hidden="true" />
                      {t('common.exclude')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-xs font-semibold text-[#9299a8]">
              {matches.length > 0 ? t('settings.allItemsExcluded') : t('common.noResults')}
            </p>
          )}
        </div>
      )}

      <div className="mt-4">
        {excludedEntries.length === 0 ? (
          <p className="glass-soft flex items-center justify-center gap-2 rounded-xl px-4 py-5 text-center text-xs font-semibold text-[#8f98ab]">
            <CheckCircle2 size={15} className="text-emerald-300/80" aria-hidden="true" />
            {t('settings.noExcludedItems')}
          </p>
        ) : (
          <>
            <ul className="grid gap-2 sm:grid-cols-2">
              {excludedEntries.map(({ key, item }) => (
                <li key={key} className="glass-soft flex items-center gap-2.5 rounded-xl p-2 pr-2">
                  {item ? (
                    <ItemArt
                      item={item}
                      className="slot-icon-wrap !aspect-square !w-10 shrink-0 !rounded-lg"
                      imgClassName="p-1"
                      showWatermark={false}
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8f98ab]">
                      <Package size={16} aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-white/90">
                      {item ? itemName(item, language) : key}
                    </span>
                    <span className="block truncate text-[10.5px] text-[#8f98ab]">
                      {item ? `${item.nameEn} · ID ${item.id}` : key}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleInclude(key)}
                    className="icon-btn !h-8 !w-8 shrink-0 hover:!border-emerald-400/45 hover:!bg-emerald-400/15 hover:!text-emerald-200"
                    aria-label={t('common.include')}
                    title={t('common.include')}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-end">
              <button type="button" className="btn btn-sm btn-ghost" onClick={handleClear}>
                <Trash2 size={14} aria-hidden="true" />
                {t('settings.clearList')}
              </button>
            </div>
          </>
        )}
      </div>
    </Panel>
  );
}

/* --------------------------- Excluded heroes panel ------------------------- */

function ExcludedHeroesPanel() {
  const { t, locale } = useT();
  const db = useDataStore((state) => state.db);
  const excludedHeroes = useSettingsStore((state) => state.excludedHeroes);
  const excludeHero = useSettingsStore((state) => state.excludeHero);
  const includeHero = useSettingsStore((state) => state.includeHero);
  const clearExcludedHeroes = useSettingsStore((state) => state.clearExcludedHeroes);
  const [query, setQuery] = useState('');

  if (!db) return null;

  const excludedSet = new Set(excludedHeroes);
  const available = db.heroes.filter((hero) => hero.available);
  const q = query.trim().toLowerCase();
  const matches = q
    ? available.filter(
        (hero) =>
          hero.nameEn.toLowerCase().includes(q) ||
          hero.key.toLowerCase().includes(q) ||
          hero.roles.some((role) => role.toLowerCase().includes(q) || t(`role.${role}`).toLowerCase().includes(q)),
      )
    : [];
  const suggestions = matches.filter((hero) => !excludedSet.has(hero.key)).slice(0, MAX_SUGGESTIONS);

  const excludedEntries = excludedHeroes
    .map((key) => ({ key, hero: db.heroes.find((candidate) => candidate.key === key) ?? null }))
    .sort((a, b) => {
      const nameA = a.hero ? a.hero.nameEn : a.key;
      const nameB = b.hero ? b.hero.nameEn : b.key;
      return nameA.localeCompare(nameB, locale);
    });

  const handleExclude = (hero: Hero) => {
    excludeHero(hero.key);
    sfx.click();
    toast(t('toast.heroExcluded'), 'info');
    setQuery('');
  };

  const handleInclude = (key: string) => {
    includeHero(key);
    sfx.click();
    toast(t('toast.heroIncluded'), 'success');
  };

  const handleClear = () => {
    clearExcludedHeroes();
    toast(t('toast.heroIncluded'), 'success');
  };

  return (
    <Panel
      title={t('settings.excludedHeroes.title')}
      subtitle={t('settings.excludedHeroes.desc')}
      icon={<Shield size={18} aria-hidden="true" />}
      headerAction={
        <span className={`chip !min-h-[1.9rem] !px-3 !text-[0.7rem] ${excludedHeroes.length > 0 ? 'chip-gold' : ''}`}>
          {t('settings.excludedCount', { count: excludedHeroes.length })}
        </span>
      }
    >
      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder={t('settings.searchHero')}
        ariaLabel={t('settings.searchHero')}
      />

      {q !== '' && (
        <div className="mt-3">
          {suggestions.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {suggestions.map((hero) => (
                <li key={hero.key}>
                  <button
                    type="button"
                    onClick={() => handleExclude(hero)}
                    className="glass-soft flex w-full items-center gap-3 rounded-xl p-2 pr-2.5 text-left transition-all duration-200 hover:border-rose-400/30 hover:bg-white/[0.08]"
                  >
                    <HeroArt
                      hero={hero}
                      variant="icon"
                      className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/12"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-white">{hero.nameEn}</span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        <AttrBadge attribute={hero.primaryAttr} />
                        <span className="truncate text-[11px] text-[#8f98ab]">{hero.roles.map((role) => t(`role.${role}`)).slice(0, 2).join(' · ')}</span>
                      </span>
                    </span>
                    <span className="chip chip-ember !min-h-[1.8rem] !shrink-0 !px-2.5 !text-[0.66rem]">
                      <Ban size={11} aria-hidden="true" />
                      {t('common.exclude')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-xs font-semibold text-[#9299a8]">
              {matches.length > 0 ? t('settings.allItemsExcluded') : t('common.noResults')}
            </p>
          )}
        </div>
      )}

      <div className="mt-4">
        {excludedEntries.length === 0 ? (
          <p className="glass-soft flex items-center justify-center gap-2 rounded-xl px-4 py-5 text-center text-xs font-semibold text-[#8f98ab]">
            <CheckCircle2 size={15} className="text-emerald-300/80" aria-hidden="true" />
            {t('settings.noExcludedHeroes')}
          </p>
        ) : (
          <>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {excludedEntries.map(({ key, hero }) => (
                <li key={key} className="glass-soft flex items-center gap-2.5 rounded-xl p-2 pr-2">
                  {hero ? (
                    <HeroArt
                      hero={hero}
                      variant="icon"
                      className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/12"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8f98ab]">
                      <Shield size={16} aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-white/90">{hero ? hero.nameEn : key}</span>
                    <span className="block truncate text-[10.5px] text-[#8f98ab]">
                      {hero ? `${t(`attr.${hero.primaryAttr}`)} · ID ${hero.id}` : key}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleInclude(key)}
                    className="icon-btn !h-8 !w-8 shrink-0 hover:!border-emerald-400/45 hover:!bg-emerald-400/15 hover:!text-emerald-200"
                    aria-label={t('common.include')}
                    title={t('common.include')}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-end">
              <button type="button" className="btn btn-sm btn-ghost" onClick={handleClear}>
                <Trash2 size={14} aria-hidden="true" />
                {t('settings.clearList')}
              </button>
            </div>
          </>
        )}
      </div>
    </Panel>
  );
}

/* --------------------------------- Settings -------------------------------- */

export function Settings() {
  const { t, language } = useT();
  const sound = useSettingsStore((state) => state.sound);
  const animations = useSettingsStore((state) => state.animations);
  const itemCount = useSettingsStore((state) => state.itemCount);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const setSound = useSettingsStore((state) => state.setSound);
  const setAnimations = useSettingsStore((state) => state.setAnimations);
  const setDefaultCount = useSettingsStore((state) => state.setItemCount);
  const resetSettings = useSettingsStore((state) => state.resetSettings);
  const historyCount = useHistoryStore((state) => state.entries.length);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmHistory, setConfirmHistory] = useState(false);

  const handleLanguage = (next: Language) => {
    if (next === language) return;
    setLanguage(next);
    sfx.click();
    toast(translate(next, 'settings.languageChanged'), 'success');
  };

  const handleSound = (checked: boolean) => {
    setSound(checked);
    if (checked) sfx.click();
  };

  const handleCount = (count: number) => {
    setDefaultCount(count);
    useGeneratorStore.getState().setItemCount(count);
    sfx.click();
  };

  const handleReset = () => {
    resetSettings();
    useGeneratorStore.getState().setItemCount(6);
    toast(translate('ru', 'toast.settingsReset'), 'success');
  };

  const handleClearHistory = () => {
    void useHistoryStore
      .getState()
      .clear()
      .catch(() => undefined);
    toast(t('toast.historyCleared'), 'success');
  };

  return (
    <div>
      <PageHeader eyebrow={t('settings.eyebrow')} title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <div className="flex flex-col gap-5">
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          {/* Interface */}
          <Panel
            title={t('settings.interface.title')}
            subtitle={t('settings.interface.desc')}
            icon={<SlidersHorizontal size={18} aria-hidden="true" />}
          >
            <div className="flex flex-col gap-4">
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8f98ab]">
                    <Languages size={13} aria-hidden="true" />
                    {t('settings.language')}
                  </span>
                </div>
                <div className="segmented" role="group" aria-label={t('settings.language')}>
                  {(['ru', 'en'] as Language[]).map((code) => {
                    const active = language === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleLanguage(code)}
                        className={`segmented-item ${active ? 'is-active' : ''}`}
                      >
                        {code === 'ru' ? 'RU' : 'EN'} · {t(`settings.language.${code}`)}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-[#8f98ab]">{t('settings.languageHint')}</p>
              </div>

              <Toggle
                checked={sound}
                onChange={handleSound}
                label={
                  <span className="flex items-center gap-2">
                    <Volume2 size={15} className="text-amber-200/85" aria-hidden="true" />
                    {t('settings.sound')}
                  </span>
                }
                hint={t('settings.soundHint')}
              />
              <Toggle
                checked={animations}
                onChange={setAnimations}
                label={
                  <span className="flex items-center gap-2">
                    <Sparkles size={15} className="text-amber-200/85" aria-hidden="true" />
                    {t('settings.animations')}
                  </span>
                }
                hint={t('settings.animationsHint')}
              />
            </div>
          </Panel>

          {/* Generator defaults */}
          <Panel
            title={t('settings.generator.title')}
            subtitle={t('settings.generator.desc')}
            icon={<Dices size={18} aria-hidden="true" />}
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8f98ab]">
                {t('settings.defaultCount')}
              </span>
              <span className="text-xs font-extrabold text-amber-200/90">
                {itemCount} {t('common.pcs')}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={t('settings.defaultCount')}>
              {COUNT_OPTIONS.map((count) => {
                const active = itemCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleCount(count)}
                    className={`flex h-12 items-center justify-center rounded-xl border text-base font-extrabold transition-all duration-200 ${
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
            <p className="mt-3 text-xs leading-relaxed text-[#8f98ab]">{t('settings.defaultCountHint')}</p>
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
              <Sparkles size={15} className="shrink-0 text-amber-200/80" aria-hidden="true" />
              <p className="text-xs font-semibold leading-relaxed text-[#a3aabb]">{t('gen.items.fullInventoryHint')}</p>
            </div>
          </Panel>
        </div>

        {/* Exclusions */}
        <div id="excluded-items" className="scroll-mt-28">
          <ExcludedItemsPanel />
        </div>
        <div id="excluded-heroes" className="scroll-mt-28">
          <ExcludedHeroesPanel />
        </div>

        {/* Data */}
        <Panel
          title={t('settings.data.title')}
          subtitle={t('settings.data.desc')}
          icon={<Database size={18} aria-hidden="true" />}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="glass-soft flex flex-col rounded-2xl p-4">
              <p className="text-sm font-extrabold text-white">{t('settings.clearHistory')}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9299a8]">
                {t('settings.clearHistoryHint', { count: historyCount })}
              </p>
              <button
                type="button"
                className="btn btn-sm btn-danger mt-4 self-start"
                onClick={() => setConfirmHistory(true)}
                disabled={historyCount === 0}
              >
                <Trash2 size={14} aria-hidden="true" />
                {t('settings.clearHistory')}
              </button>
            </div>
            <div className="glass-soft flex flex-col rounded-2xl p-4">
              <p className="text-sm font-extrabold text-white">{t('settings.resetSettings')}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9299a8]">{t('settings.resetSettingsHint')}</p>
              <button type="button" className="btn btn-sm btn-secondary mt-4 self-start" onClick={() => setConfirmReset(true)}>
                <RotateCcw size={14} aria-hidden="true" />
                {t('settings.resetSettings')}
              </button>
            </div>
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-[#7f8798]">
            <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            {t('settings.aboutData')}
          </p>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title={t('settings.resetSettings')}
        description={t('settings.resetConfirm')}
        confirmLabel={t('settings.resetSettings')}
        onConfirm={handleReset}
        onCancel={() => setConfirmReset(false)}
      />
      <ConfirmDialog
        open={confirmHistory}
        title={t('settings.clearHistory')}
        description={t('settings.clearHistoryConfirm')}
        confirmLabel={t('settings.clearHistory')}
        onConfirm={handleClearHistory}
        onCancel={() => setConfirmHistory(false)}
      />
    </div>
  );
}
