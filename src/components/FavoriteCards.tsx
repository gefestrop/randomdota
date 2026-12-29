import { ArrowUpRight, Coins, ExternalLink, Flame, Gem, Trash2 } from 'lucide-react';
import type { BuildSnapshot, ChallengeResult, FavoriteRecord } from '../../shared/types';
import { itemName } from '../lib/entities';
import { formatDateTime, formatNumber } from '../lib/format';
import { useT } from '../lib/i18n';
import { AttrBadge, CategoryBadge, ComplexityMeter } from './badges';
import { HeroArt } from './HeroArt';
import { ItemArt } from './ItemArt';

const DIFFICULTY_TONE: Record<ChallengeResult['difficulty'], string> = {
  easy: 'chip-success',
  medium: 'chip-gold',
  hard: 'chip-ember',
};

interface FavoriteCardProps {
  record: FavoriteRecord;
  onOpen: () => void;
  onRemove: () => void;
}

/** Saved full build (hero + up to 6 items + neutral artifact) rendered from its snapshot. */
export function BuildFavoriteCard({ record, onOpen, onRemove }: FavoriteCardProps) {
  const { t, language, locale } = useT();
  if (!('build' in record.snapshot)) return null;
  const build: BuildSnapshot = record.snapshot.build;
  const mode = build.modeLabel ?? t(`buildMode.${build.mode}`);

  return (
    <article className="glass glass-hover sheen relative flex flex-col overflow-hidden rounded-[1.5rem]">
      <div className="relative">
        <HeroArt
          hero={build.hero}
          variant="portrait"
          className="aspect-[16/7] w-full overflow-hidden"
          imgClassName="object-cover object-top"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0e18] via-[#0a0e18]/35 to-transparent" aria-hidden="true" />
        <div className="absolute inset-x-4 bottom-3.5 sm:inset-x-5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="chip chip-gold !min-h-[1.55rem] !bg-[#0b0f19]/60 !px-2.5 !text-[0.66rem] backdrop-blur-md">{mode}</span>
            <span className="chip !min-h-[1.55rem] !bg-[#0b0f19]/60 !px-2.5 !text-[0.66rem] backdrop-blur-md">
              <Coins size={11} className="text-amber-300" aria-hidden="true" />
              {formatNumber(build.totalCost, locale)}
            </span>
          </div>
          <h3 className="mt-1.5 font-display text-xl font-extrabold leading-tight tracking-[-0.01em] text-white drop-shadow-[0_3px_16px_rgba(0,0,0,0.85)] sm:text-2xl">
            {build.hero.nameEn}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <AttrBadge attribute={build.hero.primaryAttr} />
            <ComplexityMeter value={build.hero.complexity} />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {build.items.map((item, index) => (
            <div key={`${item.key}-${index}`} className="flex min-w-0 flex-col items-center gap-1.5" title={itemName(item, language)}>
              <ItemArt
                item={item}
                className="slot-icon-wrap !aspect-square !w-full !rounded-xl"
                imgClassName="p-1.5"
                showWatermark={false}
              />
              <span className="w-full truncate text-center text-[10.5px] font-bold leading-tight text-[#c8cdd9]">
                {itemName(item, language)}
              </span>
            </div>
          ))}
        </div>

        {build.neutral && (
          <div className="glass-soft flex items-center gap-2.5 rounded-xl p-2 pr-3">
            <ItemArt
              item={build.neutral}
              className="slot-icon-wrap !aspect-square !w-10 shrink-0 !rounded-lg"
              imgClassName="p-1"
              showWatermark={false}
            />
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Gem size={13} className="shrink-0 text-amber-200/80" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#838ca0]">
                  {t('gen.build.neutral')}
                </span>
                <span className="block truncate text-xs font-bold text-white/90">{itemName(build.neutral, language)}</span>
              </span>
            </span>
            <CategoryBadge category={build.neutral.category} isNeutral={build.neutral.isNeutral} neutralTier={build.neutral.neutralTier} />
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5">
          <span className="text-[11px] font-semibold text-[#838ca0]">
            {t('favorites.savedAt')}: {formatDateTime(record.createdAt, locale)}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-sm btn-primary" onClick={onOpen}>
              <ArrowUpRight size={14} aria-hidden="true" />
              {t('favorites.open')}
            </button>
            <button
              type="button"
              className="icon-btn hover:!border-rose-400/45 hover:!bg-rose-500/15 hover:!text-rose-200"
              onClick={onRemove}
              aria-label={t('favorites.remove')}
              title={t('favorites.remove')}
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Saved challenge rendered from its snapshot. */
export function ChallengeFavoriteCard({ record, onOpen, onRemove }: FavoriteCardProps) {
  const { t, language, locale } = useT();
  if (!('challenge' in record.snapshot)) return null;
  const challenge: ChallengeResult = record.snapshot.challenge;
  const title = language === 'ru' ? challenge.titleRu : challenge.titleEn;

  return (
    <article className="glass glass-hover sheen relative flex flex-col overflow-hidden rounded-[1.5rem] p-4 sm:p-5">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-70"
        style={{ background: 'radial-gradient(60% 100% at 20% 0%, rgba(217,68,80,0.22) 0%, transparent 75%)' }}
        aria-hidden="true"
      />
      <header className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-amber-200/75">
            <Flame size={12} aria-hidden="true" />
            {t('type.challenge')}
          </span>
          <h3 className="mt-1.5 font-display text-lg font-extrabold leading-tight text-white sm:text-xl">{title}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className={`chip !min-h-[1.55rem] !px-2.5 !text-[0.66rem] ${DIFFICULTY_TONE[challenge.difficulty]}`}>
              {t('challenges.difficultyLabel')}: {t(`difficulty.${challenge.difficulty}`)}
            </span>
            <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.66rem]">
              <Coins size={11} className="text-amber-300" aria-hidden="true" />
              {formatNumber(challenge.totalCost, locale)}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className="icon-btn hover:!border-rose-400/45 hover:!bg-rose-500/15 hover:!text-rose-200"
            onClick={onRemove}
            aria-label={t('favorites.remove')}
            title={t('favorites.remove')}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="relative mt-4 flex items-center gap-3">
        <HeroArt
          hero={challenge.hero}
          variant="portrait"
          className="aspect-square w-16 shrink-0 overflow-hidden rounded-xl border border-white/10"
          imgClassName="object-cover object-top"
        />
        <div className="min-w-0">
          <p className="truncate font-display text-base font-extrabold text-white">{challenge.hero.nameEn}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <AttrBadge attribute={challenge.hero.primaryAttr} />
            <ComplexityMeter value={challenge.hero.complexity} />
          </div>
        </div>
      </div>

      <div className="relative mt-4 flex flex-wrap gap-1.5">
        {challenge.items.map((item, index) => (
          <span
            key={`${item.key}-${index}`}
            className="glass-soft inline-flex items-center gap-1.5 rounded-lg py-1 pl-1 pr-2 text-[11px] font-bold text-[#c8cdd9]"
            title={itemName(item, language)}
          >
            <ItemArt
              item={item}
              className="slot-icon-wrap !aspect-square !w-6 !rounded-md"
              imgClassName="p-0.5"
              showWatermark={false}
            />
            <span className="max-w-[7.5rem] truncate">{itemName(item, language)}</span>
          </span>
        ))}
        {challenge.neutral && (
          <span
            className="glass-soft inline-flex items-center gap-1.5 rounded-lg border-amber-300/25 py-1 pl-1 pr-2 text-[11px] font-bold text-amber-100"
            title={itemName(challenge.neutral, language)}
          >
            <Gem size={11} aria-hidden="true" />
            <span className="max-w-[8.5rem] truncate">{itemName(challenge.neutral, language)}</span>
          </span>
        )}
      </div>

      <ul className="relative mt-3 flex flex-wrap gap-1.5">
        {challenge.rules.slice(0, 6).map((rule) => (
          <li
            key={rule.id}
            className="rounded-md border border-white/[0.07] bg-white/[0.035] px-2 py-0.5 text-[10.5px] font-semibold text-[#aab2c2]"
          >
            {language === 'ru' ? rule.labelRu : rule.labelEn}
          </li>
        ))}
      </ul>

      <footer className="relative mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5">
        <span className="text-[11px] font-semibold text-[#838ca0]">
          {t('favorites.savedAt')}: {formatDateTime(record.createdAt, locale)}
        </span>
        <button type="button" className="btn btn-sm btn-primary" onClick={onOpen}>
          <ExternalLink size={14} aria-hidden="true" />
          {t('favorites.open')}
        </button>
      </footer>
    </article>
  );
}
