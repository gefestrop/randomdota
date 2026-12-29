import { ArrowLeft, Compass, Dices } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useT } from '../lib/i18n';

export function NotFound() {
  const { t } = useT();

  return (
    <div className="relative mx-auto flex max-w-2xl flex-col items-center px-2 py-8 text-center sm:py-16">
      <div className="glass relative w-full overflow-hidden rounded-[1.9rem] px-6 py-12 sm:px-10 sm:py-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background:
              'radial-gradient(55% 55% at 50% 0%, rgba(217,68,80,0.24) 0%, transparent 70%), radial-gradient(45% 45% at 85% 100%, rgba(120,155,255,0.18) 0%, transparent 70%)',
          }}
          aria-hidden="true"
        />
        <span className="eyebrow eyebrow-center eyebrow-plain relative justify-center">404</span>
        <p className="text-ember-gradient relative mt-2 font-display text-[5.5rem] font-black leading-none tracking-[-0.04em] drop-shadow-[0_20px_60px_rgba(217,68,80,0.35)] sm:text-[7.5rem]">
          404
        </p>
        <span className="animate-float-y relative mx-auto mt-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/12 bg-gradient-to-br from-amber-300/20 via-ember/15 to-white/[0.02] text-amber-100 shadow-[0_20px_50px_-20px_rgba(217,68,80,0.7)]">
          <Compass size={28} aria-hidden="true" />
        </span>
        <h1 className="relative mt-6 font-display text-2xl font-extrabold leading-tight tracking-[-0.01em] text-white sm:text-3xl">
          {t('notFound.title')}
        </h1>
        <p className="relative mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#a3aabb] sm:text-base">{t('notFound.desc')}</p>
        <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="btn btn-secondary btn-lg">
            <ArrowLeft size={17} aria-hidden="true" />
            {t('notFound.home')}
          </Link>
          <Link to="/randomizer" className="btn btn-primary btn-lg">
            <Dices size={18} aria-hidden="true" />
            {t('notFound.generator')}
          </Link>
        </div>
      </div>
    </div>
  );
}
