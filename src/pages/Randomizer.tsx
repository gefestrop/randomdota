import { Layers, Package, UserRound, type LucideIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { BuildGenerator } from '../components/generators/BuildGenerator';
import { HeroGenerator } from '../components/generators/HeroGenerator';
import { ItemGenerator } from '../components/generators/ItemGenerator';
import { PageHeader } from '../components/ui';
import { useT, type TranslationKey } from '../lib/i18n';

type Mode = 'items' | 'hero' | 'build';

interface ModeTab {
  id: Mode;
  labelKey: TranslationKey;
  icon: LucideIcon;
}

const MODE_TABS: ModeTab[] = [
  { id: 'build', labelKey: 'randomizer.tab.build', icon: Layers },
  { id: 'items', labelKey: 'randomizer.tab.items', icon: Package },
  { id: 'hero', labelKey: 'randomizer.tab.hero', icon: UserRound },
];

function parseMode(value: string | null): Mode {
  return value === 'items' || value === 'hero' ? value : 'build';
}

export function Randomizer() {
  const { t } = useT();
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = parseMode(searchParams.get('mode'));

  const setMode = (next: Mode) => {
    if (next === mode) return;
    const params = new URLSearchParams(searchParams);
    params.set('mode', next);
    setSearchParams(params, { replace: true });
  };

  return (
    <div>
      <PageHeader
        eyebrow={t('randomizer.eyebrow')}
        title={t('randomizer.title')}
        accent={t('randomizer.titleAccent')}
        subtitle={t('randomizer.subtitle')}
      />

      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label={t('nav.randomizer')}
          className="glass inline-flex w-full gap-1 rounded-2xl p-1.5 sm:w-auto"
        >
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === mode;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`mode-tab-${tab.id}`}
                aria-selected={active}
                aria-controls={`mode-panel-${tab.id}`}
                onClick={() => setMode(tab.id)}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-extrabold transition-all duration-200 sm:flex-none ${
                  active
                    ? 'border border-amber-300/40 bg-gradient-to-br from-amber-300/25 to-amber-500/10 text-white shadow-[0_10px_26px_-14px_rgba(217,179,108,0.75),inset_0_1px_0_rgba(255,255,255,0.18)]'
                    : 'border border-transparent text-[#a3aabb] hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                {t(tab.labelKey)}
              </button>
            );
          })}
        </div>
        <p className="hidden text-xs font-semibold text-[#7f8798] sm:block">{t('brand.tagline')}</p>
      </div>

      <div
        role="tabpanel"
        id={`mode-panel-${mode}`}
        aria-labelledby={`mode-tab-${mode}`}
        key={mode}
        className="reveal"
      >
        {mode === 'items' && <ItemGenerator />}
        {mode === 'hero' && <HeroGenerator />}
        {mode === 'build' && <BuildGenerator />}
      </div>
    </div>
  );
}
