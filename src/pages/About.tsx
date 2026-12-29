import {
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Database,
  Dices,
  Flame,
  Info,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Panel } from '../components/generators/shared';
import { PageHeader } from '../components/ui';
import { relativeTime } from '../lib/format';
import { useT, type TranslationKey } from '../lib/i18n';
import { useNow } from '../lib/useNow';
import { useDataStore } from '../store/useDataStore';

const STACK = [
  'React 18',
  'TypeScript',
  'Vite',
  'Tailwind CSS',
  'Framer Motion',
  'Zustand',
  'React Router',
  'GitHub Pages',
  'GitHub Actions',
  'Node.js',
  'LocalStorage',
  'Web Audio API',
];

const FEATURE_KEYS: TranslationKey[] = [
  'about.feature1',
  'about.feature2',
  'about.feature3',
  'about.feature4',
  'about.feature5',
  'about.feature6',
];

const DATA_POINT_KEYS: TranslationKey[] = ['about.dataPoint1', 'about.dataPoint2', 'about.dataPoint3', 'about.dataPoint4'];

function sourceLabelKey(id: string): TranslationKey | null {
  if (id === 'dota-items') return 'about.sourceValveItems';
  if (id === 'dota-heroes') return 'about.sourceValveHeroes';
  if (id.startsWith('opendota')) return 'about.sourceOpenDota';
  return null;
}

interface Highlight {
  icon: LucideIcon;
  tile: string;
  titleKey: TranslationKey;
  link: string;
  linkKey: TranslationKey;
}

const HIGHLIGHTS: Highlight[] = [
  {
    icon: Dices,
    tile: 'border-amber-300/25 bg-amber-300/10 text-amber-200',
    titleKey: 'home.feature.build.title',
    link: '/randomizer?mode=build',
    linkKey: 'home.feature.build.link',
  },
  {
    icon: Flame,
    tile: 'border-rose-400/25 bg-rose-400/10 text-rose-200',
    titleKey: 'home.feature.challenge.title',
    link: '/challenges',
    linkKey: 'home.feature.challenge.link',
  },
  {
    icon: Layers,
    tile: 'border-sky-400/25 bg-sky-400/10 text-sky-200',
    titleKey: 'home.feature.catalog.title',
    link: '/items',
    linkKey: 'home.feature.catalog.link',
  },
];

export function About() {
  const { t } = useT();
  const db = useDataStore((state) => state.db);
  const now = useNow(60_000);
  if (!db) return null;
  const meta = db.meta;
  const synced = meta.lastSyncOk && meta.source === 'live';

  return (
    <div>
      <PageHeader eyebrow={t('about.eyebrow')} title={t('about.title')} subtitle={t('about.subtitle')}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip chip-gold !min-h-[2rem] !px-3 !text-[0.72rem]">
            {t('about.version', { version: meta.version.slice(0, 12) })}
          </span>
          <span className={`chip !min-h-[2rem] !px-3 !text-[0.72rem] ${synced ? 'chip-success' : 'chip-gold'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${synced ? 'bg-emerald-400' : 'bg-amber-300'}`} aria-hidden="true" />
            {synced ? t('home.fresh.synced') : t('home.fresh.cache')}
          </span>
        </div>
      </PageHeader>

      <div className="flex flex-col gap-5">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
          {/* Mission */}
          <Panel title={t('about.missionTitle')} icon={<Target size={18} aria-hidden="true" />}>
            <p className="text-sm leading-relaxed text-[#b3bac9] sm:text-[0.95rem]">{t('about.missionText')}</p>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
              {HIGHLIGHTS.map((highlight) => {
                const Icon = highlight.icon;
                return (
                  <Link
                    key={highlight.link}
                    to={highlight.link}
                    className="glass-soft group flex flex-col gap-2 rounded-2xl p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.08]"
                  >
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${highlight.tile}`}>
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <span className="text-[13px] font-extrabold leading-snug text-white">{t(highlight.titleKey)}</span>
                    <span className="mt-auto inline-flex items-center gap-1 text-[11.5px] font-bold text-amber-200/85 group-hover:text-amber-100">
                      {t(highlight.linkKey)}
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </Panel>

          {/* Data */}
          <Panel title={t('about.dataTitle')} icon={<Database size={18} aria-hidden="true" />}>
            <p className="text-sm leading-relaxed text-[#b3bac9]">{t('about.dataText')}</p>
            <ul className="mt-4 flex flex-col gap-2">
              {DATA_POINT_KEYS.map((key) => (
                <li key={key} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#c8cdd9]">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-300/85" aria-hidden="true" />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-5 grid grid-cols-2 gap-2">
              <div className="glass-soft rounded-xl px-3.5 py-3">
                <dt className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#808a9d]">{t('home.fresh.lastSync')}</dt>
                <dd className="mt-1 text-sm font-extrabold text-white">{relativeTime(meta.lastSyncAt, now, t)}</dd>
              </div>
              <div className="glass-soft rounded-xl px-3.5 py-3">
                <dt className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#808a9d]">{t('common.pool')}</dt>
                <dd className="mt-1 text-sm font-extrabold text-white">
                  {meta.counts.itemsInPool} · {meta.counts.heroesInPool}
                </dd>
              </div>
            </dl>
          </Panel>
        </div>

        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          {/* Sources */}
          <Panel title={t('about.sourcesTitle')} icon={<ShieldCheck size={18} aria-hidden="true" />}>
            <ul className="flex flex-col gap-2">
              {meta.sources.map((source) => {
                const labelKey = sourceLabelKey(source.id);
                const label = labelKey ? t(labelKey) : source.label;
                return (
                  <li
                    key={source.id}
                    className="glass-soft flex items-center justify-between gap-3 rounded-xl px-3.5 py-3"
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
                          {source.url.replace(/^https?:\/\//, '')}
                          {source.records !== null ? ` · ${source.records} ${t('common.pcs')}` : ''}
                          {source.latencyMs !== null ? ` · ${source.latencyMs} ms` : ''}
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
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-xs leading-relaxed text-[#9299a8]">
              <Sparkles size={14} className="mt-0.5 shrink-0 text-amber-200/75" aria-hidden="true" />
              <span>
                <span className="font-bold text-white/85">{t('about.sourceLocalization')}</span>
                {' · '}
                {meta.counts.localizedItems} / {meta.counts.items} {t('home.fresh.itemsWord')}
              </span>
            </p>
          </Panel>

          {/* Stack */}
          <Panel title={t('about.stackTitle')} icon={<Code2 size={18} aria-hidden="true" />}>
            <p className="text-sm leading-relaxed text-[#b3bac9]">{t('about.stackText')}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {STACK.map((tech) => (
                <span key={tech} className="chip !min-h-[1.95rem] !px-3 !text-[0.72rem]">
                  {tech}
                </span>
              ))}
            </div>
          </Panel>
        </div>

        {/* Features */}
        <Panel title={t('about.featuresTitle')} icon={<Sparkles size={18} aria-hidden="true" />}>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {FEATURE_KEYS.map((key, index) => (
              <li key={key} className="glass-soft flex items-start gap-3 rounded-2xl px-3.5 py-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/25 bg-amber-300/10 text-[11px] font-black text-amber-200">
                  {index + 1}
                </span>
                <span className="text-[13px] font-semibold leading-relaxed text-[#c8cdd9]">{t(key)}</span>
              </li>
            ))}
          </ul>
        </Panel>

        {/* Disclaimer + CTA */}
        <div className="glass relative overflow-hidden rounded-[1.6rem] p-5 sm:p-6">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              background:
                'radial-gradient(45% 80% at 100% 50%, rgba(217,68,80,0.18) 0%, transparent 70%), radial-gradient(40% 80% at 0% 50%, rgba(120,155,255,0.14) 0%, transparent 70%)',
            }}
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-2xl items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-amber-200/85">
                <Info size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm leading-relaxed text-[#b3bac9]">{t('about.disclaimer')}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#7f8798]">{t('footer.disclaimer')}</p>
              </div>
            </div>
            <Link to="/randomizer" className="btn btn-primary btn-lg shrink-0">
              <Dices size={19} aria-hidden="true" />
              {t('about.goGenerator')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
