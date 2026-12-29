import {
  Ban,
  Check,
  Coins,
  Copy,
  Dices,
  Flame,
  Gem,
  Layers,
  RotateCcw,
  Save,
  Shuffle,
  SlidersHorizontal,
  Star,
  UserRound,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  BUILD_CATEGORIES,
  type ChallengeCategoryMode,
  type FavoriteRecord,
  type HeroAttribute,
  type ItemLite,
  type PriceMode,
} from '../../../shared/types';
import { copyChallengeText } from '../../lib/copyText';
import { itemName } from '../../lib/entities';
import { copyToClipboard, formatNumber } from '../../lib/format';
import {
  CHALLENGE_PRESETS,
  constraintsEqual,
  type ChallengePresetId,
} from '../../lib/generators';
import { useT, type TranslationKey } from '../../lib/i18n';
import { challengeSignature } from '../../lib/signatures';
import { sfx } from '../../lib/sound';
import { useFavoritesStore } from '../../lib/userFavorites';
import { useDataStore } from '../../store/useDataStore';
import { useGeneratorStore } from '../../store/useGeneratorStore';
import { toast } from '../../store/useToastStore';
import { AttrBadge, CategoryBadge, ComplexityMeter } from '../badges';
import { HeroArt } from '../HeroArt';
import { HeroDetailModal } from '../HeroDetailModal';
import { ItemArt } from '../ItemArt';
import { ItemDetailModal } from '../ItemDetailModal';
import { Toggle } from '../ui';
import { ChipGroup, FieldLabel, Panel, ResultShell, useFeedback, type ChipOption } from './shared';

const PRESET_ICONS: Record<ChallengePresetId, LucideIcon> = {
  random: Dices,
  cheap: Coins,
  expensive: Gem,
  category: Layers,
  noNeutral: Ban,
  short: Zap,
};

const DIFFICULTY_TONE: Record<'easy' | 'medium' | 'hard', string> = {
  easy: 'chip-success',
  medium: 'chip-gold',
  hard: 'chip-ember',
};

const PRICE_OPTIONS: Array<{ value: PriceMode; key: TranslationKey }> = [
  { value: 'any', key: 'price.any' },
  { value: 'cheap', key: 'price.cheap' },
  { value: 'expensive', key: 'price.expensive' },
];

const CATEGORY_MODES: Array<{ value: ChallengeCategoryMode; key: TranslationKey }> = [
  { value: 'any', key: 'challenges.categoryAny' },
  { value: 'random', key: 'challenges.categoryRandom' },
  ...BUILD_CATEGORIES.map((category) => ({ value: category as ChallengeCategoryMode, key: `cat.${category}` as TranslationKey })),
];

const ATTRIBUTE_OPTIONS: Array<HeroAttribute | 'any'> = ['any', 'str', 'agi', 'int', 'all'];
const COMPLEXITY_OPTIONS: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];

interface ChallengeItemTileProps {
  item: ItemLite;
  onOpen?: () => void;
}

function ChallengeItemTile({ item, onOpen }: ChallengeItemTileProps) {
  const { t, language, locale } = useT();
  const name = itemName(item, language);
  const costLabel = item.cost && item.cost > 0 ? formatNumber(item.cost, locale) : t('common.free');
  const body = (
    <>
      <ItemArt
        item={item}
        className="slot-icon-wrap !aspect-square !w-14 shrink-0 !rounded-xl"
        imgClassName="p-1"
        showWatermark={false}
      />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[13px] font-extrabold leading-snug text-white">{name}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-amber-200/95">
            <Coins size={11} aria-hidden="true" />
            {costLabel}
          </span>
        </span>
        <span className="mt-1.5 block">
          <CategoryBadge category={item.category} isNeutral={item.isNeutral} neutralTier={item.neutralTier} />
        </span>
      </span>
    </>
  );

  if (onOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="glass-soft flex w-full items-center gap-3 rounded-2xl p-2.5 pr-3 text-left transition-all duration-200 hover:border-white/25 hover:bg-white/[0.08]"
        aria-label={`${name} — ${t('common.details')}`}
      >
        {body}
      </button>
    );
  }
  return <div className="glass-soft flex items-center gap-3 rounded-2xl p-2.5 pr-3">{body}</div>;
}

export function ChallengeBuilder() {
  const { t, language, locale } = useT();
  const db = useDataStore((state) => state.db);
  const favorites = useFavoritesStore((state) => state.favorites);
  const feedback = useFeedback();
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);

  const {
    challengeConstraints: constraints,
    challengeResult: result,
    setChallengeConstraints,
    resetChallengeConstraints,
    rollChallenge,
    rollRandomChallenge,
    applyChallengePreset,
  } = useGeneratorStore();

  const signature = useMemo(() => (result ? challengeSignature(result) : ''), [result]);
  const saved = Boolean(result) && favorites.some((record) => record.id === `challenge:${signature}`);

  const priceOptions: ChipOption<PriceMode>[] = PRICE_OPTIONS.map((option) => ({ value: option.value, label: t(option.key) }));
  const attributeOptions: ChipOption<HeroAttribute | 'any'>[] = ATTRIBUTE_OPTIONS.map((attribute) => ({
    value: attribute,
    label: t(attribute === 'any' ? 'attr.any' : `attr.${attribute}`),
  }));
  const complexityOptions: ChipOption<0 | 1 | 2 | 3>[] = COMPLEXITY_OPTIONS.map((complexity) => ({
    value: complexity,
    label: t(complexity === 0 ? 'complexity.any' : (`complexity.${complexity}` as 'complexity.1')),
  }));

  const handleSave = async () => {
    if (!result) return;
    const record: FavoriteRecord = {
      id: `challenge:${signature}`,
      type: 'challenge',
      refId: signature,
      createdAt: Date.now(),
      snapshot: { challenge: result },
    };
    const added = await useFavoritesStore.getState().toggle(record);
    if (added) sfx.save();
    toast(added ? t('toast.challengeSaved') : t('toast.removedFavorite'), added ? 'success' : 'default');
  };

  const handleCopy = async () => {
    if (!result) return;
    const ok = await copyToClipboard(copyChallengeText(result, language, locale));
    if (ok) {
      sfx.copy();
      toast(t('toast.copied'), 'success');
    } else {
      sfx.error();
      toast(t('errors.copy-failed'), 'error');
    }
  };

  const openItem = (item: ItemLite) => {
    if (db?.items.some((candidate) => candidate.key === item.key)) setDetailKey(item.key);
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Presets */}
      <section aria-labelledby="challenge-presets-title">
        <div className="mb-3.5 flex items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80" id="challenge-presets-title">
            {t('challenges.presets')}
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-white/12 to-transparent" aria-hidden="true" />
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {CHALLENGE_PRESETS.map((preset) => {
            const Icon = PRESET_ICONS[preset.id];
            const active = Boolean(result) && constraintsEqual(constraints, preset.constraints);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => feedback(applyChallengePreset(preset.id))}
                aria-pressed={active}
                className={`glass-soft group flex items-start gap-3 rounded-2xl p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.075] ${
                  active ? '!border-amber-300/45 !bg-amber-300/[0.09] shadow-[0_14px_34px_-20px_rgba(217,179,108,0.7)]' : ''
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    active
                      ? 'border-amber-300/40 bg-amber-300/20 text-amber-100'
                      : 'border-white/10 bg-white/[0.05] text-amber-200/85 group-hover:text-amber-100'
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-extrabold leading-snug text-white">{t(preset.titleKey)}</span>
                  <span className="mt-1 block text-[11.5px] leading-relaxed text-[#9299a8]">{t(preset.descKey)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
        {/* Builder */}
        <Panel
          title={t('challenges.builder')}
          subtitle={t('challenges.subtitle')}
          icon={<SlidersHorizontal size={18} aria-hidden="true" />}
          className="lg:sticky lg:top-[92px]"
        >
          <div className="flex flex-col gap-5">
            <div>
              <FieldLabel>{t('challenges.price')}</FieldLabel>
              <ChipGroup
                options={priceOptions}
                value={constraints.priceMode}
                onChange={(priceMode) => setChallengeConstraints({ priceMode })}
                ariaLabel={t('challenges.price')}
              />
            </div>

            <div>
              <FieldLabel>{t('challenges.category')}</FieldLabel>
              <select
                className="field"
                value={constraints.categoryMode}
                onChange={(event) => setChallengeConstraints({ categoryMode: event.target.value as ChallengeCategoryMode })}
                aria-label={t('challenges.category')}
              >
                {CATEGORY_MODES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.key)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <FieldLabel>{t('challenges.heroAttribute')}</FieldLabel>
              <ChipGroup
                options={attributeOptions}
                value={constraints.attribute}
                onChange={(attribute) => setChallengeConstraints({ attribute })}
                ariaLabel={t('challenges.heroAttribute')}
              />
            </div>

            <div>
              <FieldLabel>{t('challenges.heroComplexity')}</FieldLabel>
              <ChipGroup
                options={complexityOptions}
                value={constraints.complexity}
                onChange={(complexity) => setChallengeConstraints({ complexity })}
                ariaLabel={t('challenges.heroComplexity')}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Toggle
                checked={constraints.fullInventory}
                onChange={(fullInventory) => setChallengeConstraints({ fullInventory })}
                label={t('challenges.fullInventory')}
                hint={t('challenges.fullInventoryHint')}
                compact
              />
              <Toggle
                checked={constraints.strictUnique}
                onChange={(strictUnique) => setChallengeConstraints({ strictUnique })}
                label={t('challenges.strictUnique')}
                hint={t('challenges.strictUniqueHint')}
                compact
              />
            </div>

            <div className="flex flex-col gap-2">
              <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => feedback(rollChallenge())}>
                <Dices size={19} aria-hidden="true" />
                {t('challenges.roll')}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => feedback(rollRandomChallenge())}>
                  <Shuffle size={15} aria-hidden="true" />
                  {t('challenges.randomRoll')}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetChallengeConstraints}>
                  <RotateCcw size={15} aria-hidden="true" />
                  {t('common.reset')}
                </button>
              </div>
            </div>
          </div>
        </Panel>

        {/* Result */}
        <ResultShell>
          {!result ? (
            <div className="glass relative flex flex-col items-center overflow-hidden rounded-[1.6rem] px-6 py-14 text-center sm:py-20">
              <div
                className="pointer-events-none absolute inset-0 opacity-80"
                style={{
                  background:
                    'radial-gradient(55% 60% at 50% 0%, rgba(217,68,80,0.24) 0%, transparent 70%), radial-gradient(45% 45% at 85% 100%, rgba(217,179,108,0.18) 0%, transparent 70%)',
                }}
                aria-hidden="true"
              />
              <span className="animate-float-y relative mb-6 flex h-20 w-20 items-center justify-center rounded-[1.6rem] border border-white/12 bg-gradient-to-br from-ember/30 via-amber-300/20 to-white/[0.02] text-amber-100 shadow-[0_24px_60px_-22px_rgba(217,68,80,0.75)]">
                <Flame size={36} aria-hidden="true" />
              </span>
              <h2 className="relative font-display text-xl font-extrabold text-white sm:text-2xl">{t('challenges.resultLabel')}</h2>
              <p className="relative mt-3 max-w-md text-sm leading-relaxed text-[#9aa3b5]">{t('challenges.subtitle')}</p>
              <button type="button" className="btn btn-primary btn-lg relative mt-7" onClick={() => feedback(rollChallenge())}>
                <Dices size={19} aria-hidden="true" />
                {t('challenges.roll')}
              </button>
            </div>
          ) : (
            <article key={result.id} className="glass relative overflow-hidden rounded-[1.6rem] p-4 sm:p-6">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-70"
                style={{ background: 'radial-gradient(60% 100% at 30% 0%, rgba(217,68,80,0.22) 0%, transparent 75%)' }}
                aria-hidden="true"
              />
              <header className="relative flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="eyebrow eyebrow-plain">{t('challenges.resultLabel')}</span>
                  <h2 className="mt-1.5 font-display text-[1.45rem] font-extrabold leading-tight tracking-[-0.01em] text-white sm:text-3xl">
                    {language === 'ru' ? result.titleRu : result.titleEn}
                  </h2>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className={`chip !min-h-[1.6rem] !px-2.5 !text-[0.68rem] ${DIFFICULTY_TONE[result.difficulty]}`}>
                      <Flame size={11} aria-hidden="true" />
                      {t('challenges.difficultyLabel')}: {t(`difficulty.${result.difficulty}`)}
                    </span>
                    <span className="chip !min-h-[1.6rem] !px-2.5 !text-[0.68rem]">
                      {t('gen.build.items')}: {result.items.length}
                    </span>
                    <span className="chip !min-h-[1.6rem] !px-2.5 !text-[0.68rem]">
                      <Coins size={11} className="text-amber-300" aria-hidden="true" />
                      {formatNumber(result.totalCost, locale)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSave}
                    aria-pressed={saved}
                    className={`btn btn-sm ${saved ? 'btn-gold' : 'btn-secondary'}`}
                  >
                    {saved ? <Star size={14} fill="currentColor" aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
                    {saved ? t('challenges.saved') : t('challenges.save')}
                  </button>
                  <button type="button" onClick={handleCopy} className="btn btn-sm btn-secondary btn-icon" aria-label={t('common.copy')} title={t('common.copy')}>
                    <Copy size={15} aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* Hero */}
              <section className="relative mt-6">
                <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('gen.build.hero')}</h3>
                <div className="glass-soft flex flex-col gap-4 rounded-2xl p-3 sm:flex-row sm:items-center">
                  <HeroArt
                    hero={result.hero}
                    variant="portrait"
                    className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl sm:w-52"
                    imgClassName="object-cover object-top"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="font-display text-xl font-extrabold leading-tight text-white">{result.hero.nameEn}</h4>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <AttrBadge attribute={result.hero.primaryAttr} />
                      <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">{t(`attack.${result.hero.attackType}`)}</span>
                      <span className="chip !min-h-[1.55rem] !px-2.5 !text-[0.68rem]">
                        <ComplexityMeter value={result.hero.complexity} withLabel />
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {result.hero.roles.map((role) => (
                        <span key={role} className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-bold text-[#b3bac9]">
                          {t(`role.${role}`)}
                        </span>
                      ))}
                    </div>
                    {db?.heroes.some((hero) => hero.id === result.hero.id) && (
                      <button
                        type="button"
                        onClick={() => setProfileId(result.hero.id)}
                        className="btn btn-sm btn-ghost mt-2 -ml-2"
                      >
                        <UserRound size={14} aria-hidden="true" />
                        {t('gen.hero.openProfile')}
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Items */}
              <section className="mt-6">
                <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">
                  {t('gen.build.items')} <span className="text-[#7f8798]">· {result.items.length}</span>
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {result.items.map((item, index) => (
                    <ChallengeItemTile key={`${item.key}-${index}`} item={item} onOpen={() => openItem(item)} />
                  ))}
                </div>
              </section>

              {/* Neutral */}
              {result.neutral && (
                <section className="mt-6">
                  <h3 className="mb-2.5 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">
                    <Gem size={13} aria-hidden="true" />
                    {t('gen.build.neutral')}
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ChallengeItemTile item={result.neutral} onOpen={() => openItem(result.neutral as ItemLite)} />
                  </div>
                </section>
              )}

              {/* Rules */}
              <section className="mt-6">
                <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-200/80">{t('challenges.rules')}</h3>
                <ul className="flex flex-wrap gap-1.5">
                  {result.rules.map((rule) => (
                    <li key={rule.id} className="chip chip-gold !min-h-[1.9rem] !whitespace-normal !px-3 !py-1.5 !text-[0.72rem]">
                      <Check size={12} className="shrink-0" aria-hidden="true" />
                      {language === 'ru' ? rule.labelRu : rule.labelEn}
                    </li>
                  ))}
                </ul>
              </section>

              {/* Footer actions */}
              <footer className="mt-7 flex flex-col gap-2 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center">
                <button type="button" className="btn btn-primary flex-1" onClick={() => feedback(rollChallenge())}>
                  <Dices size={17} aria-hidden="true" />
                  {t('challenges.reroll')}
                </button>
                <button type="button" className="btn btn-secondary sm:flex-none" onClick={handleSave}>
                  {saved ? <Star size={15} fill="currentColor" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}
                  {saved ? t('challenges.saved') : t('challenges.save')}
                </button>
              </footer>
            </article>
          )}
        </ResultShell>
      </div>

      <ItemDetailModal itemKey={detailKey} onClose={() => setDetailKey(null)} onSelectItem={setDetailKey} />
      <HeroDetailModal heroId={profileId} onClose={() => setProfileId(null)} />
    </div>
  );
}
