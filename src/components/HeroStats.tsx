import { Crosshair, Droplets, HeartPulse, Shield, Swords, Wind } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Hero } from '../../shared/types';
import { heroLevelHealth, heroLevelMana } from '../lib/copyText';
import { formatNumber } from '../lib/format';
import { useT } from '../lib/i18n';

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
}

function StatCard({ icon, label, value, hint }: StatCardProps) {
  return (
    <div className="glass-soft flex items-center gap-3 rounded-2xl px-3.5 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-amber-200/90">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#838ca0]">{label}</span>
        <span className="mt-0.5 block text-[15px] font-extrabold leading-none text-white">{value}</span>
        {hint && <span className="mt-1 block text-[11px] font-semibold text-[#9299a8]">{hint}</span>}
      </span>
    </div>
  );
}

export function HeroStatsGrid({ hero }: { hero: Hero }) {
  const { t, locale } = useT();
  const lvl = t('heroes.baseStats').toLowerCase().includes('базов') ? '1 ур.' : 'lvl 1';
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <StatCard
        icon={<HeartPulse size={17} aria-hidden="true" />}
        label={t('heroes.health')}
        value={formatNumber(heroLevelHealth(hero.stats), locale)}
        hint={lvl}
      />
      <StatCard
        icon={<Droplets size={17} aria-hidden="true" />}
        label={t('heroes.mana')}
        value={formatNumber(heroLevelMana(hero.stats), locale)}
        hint={lvl}
      />
      <StatCard icon={<Shield size={17} aria-hidden="true" />} label={t('heroes.armor')} value={String(hero.stats.baseArmor)} />
      <StatCard
        icon={<Swords size={17} aria-hidden="true" />}
        label={t('heroes.damage')}
        value={`${hero.stats.baseAttackMin}–${hero.stats.baseAttackMax}`}
      />
      <StatCard icon={<Wind size={17} aria-hidden="true" />} label={t('heroes.speed')} value={String(hero.stats.moveSpeed)} />
      <StatCard icon={<Crosshair size={17} aria-hidden="true" />} label={t('heroes.range')} value={String(hero.stats.attackRange)} />
    </div>
  );
}

export function HeroGrowthGrid({ hero }: { hero: Hero }) {
  const { t } = useT();
  const attrGrowth = [
    { label: t('attr.str'), value: hero.stats.str, gain: hero.stats.strGain, dot: 'bg-rose-400' },
    { label: t('attr.agi'), value: hero.stats.agi, gain: hero.stats.agiGain, dot: 'bg-emerald-400' },
    { label: t('attr.int'), value: hero.stats.int, gain: hero.stats.intGain, dot: 'bg-sky-400' },
  ];
  const lvlSuffix = t('heroes.baseStats').toLowerCase().includes('базов') ? 'ур.' : 'lvl';
  return (
    <div className="grid grid-cols-3 gap-2">
      {attrGrowth.map((attr) => (
        <div key={attr.label} className="glass-soft rounded-2xl px-3.5 py-3 text-center">
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#838ca0]">
            <span className={`h-1.5 w-1.5 rounded-full ${attr.dot}`} aria-hidden="true" />
            {attr.label}
          </span>
          <p className="mt-1 text-lg font-extrabold leading-none text-white">{attr.value}</p>
          <p className="mt-1 text-[11px] font-bold text-emerald-300/85">
            +{attr.gain} / {lvlSuffix}
          </p>
        </div>
      ))}
    </div>
  );
}
