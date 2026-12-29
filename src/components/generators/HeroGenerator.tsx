import { Ban, Copy, Dices, Pin, PinOff, RefreshCw, Settings2, Star, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { HeroAttribute } from '../../../shared/types';
import { copyHeroText } from '../../lib/copyText';
import { toHeroLite } from '../../lib/entities';
import { copyToClipboard } from '../../lib/format';
import { getHeroPool } from '../../lib/generators';
import { useT } from '../../lib/i18n';
import { sfx } from '../../lib/sound';
import { useFavoritesStore } from '../../lib/userFavorites';
import { useDataStore } from '../../store/useDataStore';
import { resolveDbHero, useGeneratorStore } from '../../store/useGeneratorStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { toast } from '../../store/useToastStore';
import { AttrBadge, ComplexityMeter } from '../badges';
import { HeroArt } from '../HeroArt';
import { HeroDetailModal } from '../HeroDetailModal';
import { HeroGrowthGrid, HeroStatsGrid } from '../HeroStats';
import { ChipGroup, FieldLabel, Panel, PoolSummary, ResultShell, useFeedback, type ChipOption } from './shared';

const ATTRIBUTES: Array<HeroAttribute | 'any'> = ['any', 'str', 'agi', 'int', 'all'];
const COMPLEXITIES: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];

export function HeroGenerator() {
  const { t, language } = useT();
  const db = useDataStore((state) => state.db);
  const excludedHeroes = useSettingsStore((state) => state.excludedHeroes);
  const favorites = useFavoritesStore((state) => state.favorites);
  const gen = useGeneratorStore();
  const feedback = useFeedback();
  const [profileId, setProfileId] = useState<number | null>(null);

  const {
    heroAttribute,
    heroComplexity,
    heroId,
    heroPinned,
    heroHasRolled,
    setHeroAttribute,
    setHeroComplexity,
    rollHero,
    toggleHeroPin,
    excludeHeroAndReroll,
  } = gen;

  const pools = useMemo(() => {
    if (!db) return { total: 0, byAttribute: new Map<HeroAttribute | 'any', number>(), byComplexity: new Map<0 | 1 | 2 | 3, number>() };
    const byAttribute = new Map<HeroAttribute | 'any', number>();
    for (const attribute of ATTRIBUTES) {
      byAttribute.set(attribute, getHeroPool(db.heroes, { attribute, complexity: heroComplexity, excluded: excludedHeroes }).length);
    }
    const byComplexity = new Map<0 | 1 | 2 | 3, number>();
    for (const complexity of COMPLEXITIES) {
      byComplexity.set(complexity, getHeroPool(db.heroes, { attribute: heroAttribute, complexity, excluded: excludedHeroes }).length);
    }
    return {
      total: getHeroPool(db.heroes, { attribute: heroAttribute, complexity: heroComplexity, excluded: excludedHeroes }).length,
      byAttribute,
      byComplexity,
    };
  }, [db, excludedHeroes, heroAttribute, heroComplexity]);

  if (!db) return null;

  const hero = heroHasRolled ? resolveDbHero(db, heroId) : null;
  const favorite = hero ? favorites.some((record) => record.id === `hero:${hero.key}`) : false;
  const warning = pools.total === 0 ? t('errors.not-enough-heroes') : null;

  const attributeOptions: ChipOption<HeroAttribute | 'any'>[] = ATTRIBUTES.map((attribute) => ({
    value: attribute,
    label: `${t(attribute === 'any' ? 'attr.any' : `attr.${attribute}`)} · ${pools.byAttribute.get(attribute) ?? 0}`,
  }));
  const complexityOptions: ChipOption<0 | 1 | 2 | 3>[] = COMPLEXITIES.map((complexity) => ({
    value: complexity,
    label: `${t(complexity === 0 ? 'complexity.any' : (`complexity.${complexity}` as 'complexity.1'))} · ${pools.byComplexity.get(complexity) ?? 0}`,
  }));

  const handleFavorite = async () => {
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

  const handleCopy = async () => {
    if (!hero) return;
    const ok = await copyToClipboard(copyHeroText(hero, language));
    if (ok) {
      sfx.copy();
      toast(t('toast.copied'), 'success');
    } else {
      sfx.error();
      toast(t('errors.copy-failed'), 'error');
    }
  };

  const handleExclude = (key: string) => {
    const code = excludeHeroAndReroll(key);
    if (feedback(code)) toast(t('toast.heroExcluded'), 'info');
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
      <Panel
        title={t('gen.hero.title')}
        subtitle={t('gen.hero.subtitle')}
        icon={<Settings2 size={18} aria-hidden="true" />}
        className="lg:sticky lg:top-[92px]"
      >
        <div className="flex flex-col gap-5">
          <div>
            <FieldLabel>{t('gen.hero.attribute')}</FieldLabel>
            <ChipGroup options={attributeOptions} value={heroAttribute} onChange={setHeroAttribute} ariaLabel={t('gen.hero.attribute')} />
          </div>
          <div>
            <FieldLabel>{t('gen.hero.complexity')}</FieldLabel>
            <ChipGroup options={complexityOptions} value={heroComplexity} onChange={setHeroComplexity} ariaLabel={t('gen.hero.complexity')} />
          </div>

          <PoolSummary
            poolLabel={t('gen.hero.poolInfo', { count: pools.total })}
            excludedInfoLabel={t('gen.hero.excludedInfo', { count: excludedHeroes.length })}
            manageLabel={t('gen.items.manageExclusions')}
            warning={warning}
          />

          <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => feedback(rollHero())}>
            <Dices size={19} aria-hidden="true" />
            {heroHasRolled ? t('gen.hero.roll') : t('common.generate')}
          </button>
        </div>
      </Panel>

      <ResultShell>
        {!hero ? (
          <div className="glass relative flex flex-col items-center overflow-hidden rounded-[1.6rem] px-6 py-14 text-center sm:py-20">
            <div
              className="pointer-events-none absolute inset-0 opacity-80"
              style={{
                background:
                  'radial-gradient(55% 60% at 50% 0%, rgba(120,155,255,0.24) 0%, transparent 70%), radial-gradient(45% 45% at 15% 100%, rgba(217,68,80,0.2) 0%, transparent 70%)',
              }}
              aria-hidden="true"
            />
            <span className="animate-float-y relative mb-6 flex h-20 w-20 items-center justify-center rounded-[1.6rem] border border-white/12 bg-gradient-to-br from-sky-400/25 via-arcane/20 to-white/[0.02] text-sky-100 shadow-[0_24px_60px_-22px_rgba(120,155,255,0.7)]">
              <UserRound size={36} aria-hidden="true" />
            </span>
            <h2 className="relative font-display text-xl font-extrabold text-white sm:text-2xl">{t('gen.hero.title')}</h2>
            <p className="relative mt-3 max-w-md text-sm leading-relaxed text-[#9aa3b5]">{t('gen.hero.subtitle')}</p>
            <button type="button" className="btn btn-primary btn-lg relative mt-7" onClick={() => feedback(rollHero())}>
              <Dices size={19} aria-hidden="true" />
              {t('common.generate')}
            </button>
          </div>
        ) : (
          <>
            <div key={hero.id} className="reveal relative overflow-hidden rounded-[1.6rem] border border-white/10 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.95)]">
              <HeroArt
                hero={hero}
                variant="portrait"
                className="aspect-[16/11] w-full sm:aspect-[16/8]"
                imgClassName="object-cover object-top"
                eager
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070a12] via-[#070a12]/45 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
                <span className="chip chip-arcane !min-h-[1.8rem] !bg-[#0b0f19]/65 !backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" aria-hidden="true" />
                  {t('gen.hero.heroLabel')}
                </span>
                <div className="flex items-center gap-2">
                  {heroPinned && (
                    <span className="chip chip-gold !min-h-[1.8rem] !bg-[#0b0f19]/65 !backdrop-blur-md">
                      <Pin size={12} aria-hidden="true" />
                      {t('common.pinned')}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleFavorite}
                    aria-pressed={favorite}
                    aria-label={favorite ? t('common.removeFavorite') : t('common.addFavorite')}
                    title={favorite ? t('common.removeFavorite') : t('common.addFavorite')}
                    className={`icon-btn !bg-[#0b0f19]/65 backdrop-blur-md ${favorite ? 'is-active-gold' : ''}`}
                  >
                    <Star size={17} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="absolute inset-x-4 bottom-4 sm:inset-x-6 sm:bottom-5">
                <h2 className="font-display text-[1.7rem] font-extrabold leading-[1.05] tracking-[-0.01em] text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] sm:text-4xl">
                  {hero.nameEn}
                </h2>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <AttrBadge attribute={hero.primaryAttr} />
                  <span className="chip !min-h-[1.55rem] !bg-[#0b0f19]/55 !px-2.5 !text-[0.68rem] backdrop-blur-md">
                    {t(`attack.${hero.attackType}`)}
                  </span>
                  <span className="chip !min-h-[1.55rem] !bg-[#0b0f19]/55 !px-2.5 !text-[0.68rem] backdrop-blur-md">
                    <ComplexityMeter value={hero.complexity} withLabel />
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleHeroPin}
                aria-pressed={heroPinned}
                className={`btn btn-sm ${heroPinned ? 'btn-gold' : 'btn-secondary'}`}
              >
                {heroPinned ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />}
                {heroPinned ? t('gen.hero.pinned') : t('gen.hero.pinHero')}
              </button>
              <button
                type="button"
                onClick={() => feedback(rollHero())}
                className="btn btn-sm btn-primary"
                title={heroPinned ? t('errors.all-pinned') : t('gen.hero.roll')}
              >
                <RefreshCw size={15} aria-hidden="true" />
                {t('gen.hero.roll')}
              </button>
              <button type="button" onClick={handleCopy} className="btn btn-sm btn-secondary">
                <Copy size={14} aria-hidden="true" />
                {t('common.copy')}
              </button>
              <button type="button" onClick={() => setProfileId(hero.id)} className="btn btn-sm btn-secondary">
                <UserRound size={15} aria-hidden="true" />
                {t('gen.hero.openProfile')}
              </button>
              <button type="button" onClick={() => handleExclude(hero.key)} className="btn btn-sm btn-danger sm:ml-auto">
                <Ban size={15} aria-hidden="true" />
                {t('gen.hero.excludeHero')}
              </button>
            </div>

            <div className="glass rounded-[1.6rem] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('gen.hero.roles')}</h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hero.roles.map((role) => (
                  <span key={role} className="chip chip-gold !min-h-[1.8rem] !px-3 !text-[0.72rem]">
                    {t(`role.${role}`)}
                  </span>
                ))}
              </div>

              <h3 className="mb-3 mt-6 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('gen.hero.stats')}</h3>
              <HeroStatsGrid hero={hero} />

              <h3 className="mb-3 mt-6 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('heroes.attrGrowth')}</h3>
              <HeroGrowthGrid hero={hero} />
            </div>
          </>
        )}
      </ResultShell>

      <HeroDetailModal heroId={profileId} onClose={() => setProfileId(null)} />
    </div>
  );
}
