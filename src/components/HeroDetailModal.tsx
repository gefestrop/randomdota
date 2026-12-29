import { Ban, RotateCcw, Star } from 'lucide-react';
import { useMemo } from 'react';
import type { Hero } from '../../shared/types';
import { toHeroLite } from '../lib/entities';
import { useT } from '../lib/i18n';
import { useFavoritesStore } from '../lib/userFavorites';
import { useDataStore } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { toast } from '../store/useToastStore';
import { AttrBadge, ComplexityMeter } from './badges';
import { HeroArt } from './HeroArt';
import { HeroGrowthGrid, HeroStatsGrid } from './HeroStats';
import { Modal } from './ui';

interface HeroDetailModalProps {
  heroId: number | null;
  onClose: () => void;
}

export function HeroDetailModal({ heroId, onClose }: HeroDetailModalProps) {
  const { t } = useT();
  const db = useDataStore((state) => state.db);
  const favorites = useFavoritesStore((state) => state.favorites);
  const excludedHeroes = useSettingsStore((state) => state.excludedHeroes);
  const toggleHeroExcluded = useSettingsStore((state) => state.toggleHeroExcluded);

  const hero = useMemo<Hero | null>(() => {
    if (heroId === null || !db) return null;
    return db.heroes.find((candidate) => candidate.id === heroId) ?? null;
  }, [db, heroId]);

  if (!hero) {
    return <Modal open={false} onClose={onClose} />;
  }

  const favorite = favorites.some((record) => record.id === `hero:${hero.key}`);
  const excluded = excludedHeroes.includes(hero.key);

  const handleFavorite = async () => {
    const added = await useFavoritesStore.getState().toggle({
      id: `hero:${hero.key}`,
      type: 'hero',
      refId: hero.key,
      createdAt: Date.now(),
      snapshot: { hero: toHeroLite(hero) },
    });
    toast(added ? t('toast.savedFavorite') : t('toast.removedFavorite'), added ? 'success' : 'default');
  };

  const handleExclude = () => {
    const nowExcluded = toggleHeroExcluded(hero.key);
    toast(nowExcluded ? t('toast.heroExcluded') : t('toast.heroIncluded'), nowExcluded ? 'info' : 'success');
  };

  return (
    <Modal open onClose={onClose} size="lg" ariaLabel={`${hero.nameEn} — ${t('heroes.profile')}`}>
      <div className="relative overflow-hidden rounded-[1.4rem]">
        <HeroArt
          hero={hero}
          variant="portrait"
          className="aspect-[16/7] w-full overflow-hidden rounded-[1.4rem]"
          imgClassName="transition-transform duration-700"
          eager
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0e18] via-[#0a0e18]/35 to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-4 bottom-3.5 sm:inset-x-5 sm:bottom-4">
          <span className="eyebrow eyebrow-plain">{t('heroes.heroLabel')}</span>
          <h2 className="mt-1 pr-10 font-display text-2xl font-extrabold leading-tight tracking-[-0.01em] text-white drop-shadow-[0_3px_16px_rgba(0,0,0,0.85)] sm:text-3xl">
            {hero.nameEn}
          </h2>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <AttrBadge attribute={hero.primaryAttr} />
        <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">{t(`attack.${hero.attackType}`)}</span>
        <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
          {t('heroes.complexityLabel')}: <ComplexityMeter value={hero.complexity} withLabel />
        </span>
        <span className={`chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem] ${excluded ? 'chip-ember' : 'chip-success'}`}>
          {excluded ? t('heroes.excludedFromPool') : t('heroes.availableInPool')}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {hero.roles.map((role) => (
          <span key={role} className="chip chip-gold !min-h-[1.6rem] !px-2.5 !text-[0.68rem]">
            {t(`role.${role}`)}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={handleFavorite} className={`btn btn-sm ${favorite ? 'btn-gold' : 'btn-secondary'}`}>
          <Star size={15} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
          {favorite ? t('common.saved') : t('common.addFavorite')}
        </button>
        <button type="button" onClick={handleExclude} className={`btn btn-sm ${excluded ? 'btn-secondary' : 'btn-danger'}`}>
          {excluded ? <RotateCcw size={15} aria-hidden="true" /> : <Ban size={15} aria-hidden="true" />}
          {excluded ? t('heroes.includeToggle') : t('heroes.excludeToggle')}
        </button>
      </div>

      <section className="mt-6">
        <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('heroes.baseStats')}</h3>
        <HeroStatsGrid hero={hero} />
      </section>

      <section className="mt-6">
        <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('heroes.attrGrowth')}</h3>
        <HeroGrowthGrid hero={hero} />
      </section>
    </Modal>
  );
}
