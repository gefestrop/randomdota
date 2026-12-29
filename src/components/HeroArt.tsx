import type { HeroAttribute, HeroLite } from '../../shared/types';
import { initials } from '../lib/format';
import { OptimizedImage } from './OptimizedImage';

type HeroArtHero = Pick<HeroLite, 'key' | 'nameEn' | 'image' | 'icon' | 'primaryAttr'>;

export const ATTR_GRADIENTS: Record<HeroAttribute, string> = {
  str: 'from-rose-500/45 via-orange-600/20 to-slate-950',
  agi: 'from-emerald-500/45 via-teal-600/20 to-slate-950',
  int: 'from-sky-500/45 via-indigo-600/20 to-slate-950',
  all: 'from-amber-400/40 via-fuchsia-600/20 to-slate-950',
};

export const ATTR_ACCENTS: Record<HeroAttribute, string> = {
  str: 'text-rose-300',
  agi: 'text-emerald-300',
  int: 'text-sky-300',
  all: 'text-amber-200',
};

interface HeroArtProps {
  hero: HeroArtHero;
  variant?: 'portrait' | 'icon';
  className?: string;
  imgClassName?: string;
  eager?: boolean;
}

/** Official hero portrait / icon with an attribute-coloured monogram fallback. */
export function HeroArt({ hero, variant = 'portrait', className, imgClassName = '', eager = false }: HeroArtProps) {
  const gradient = ATTR_GRADIENTS[hero.primaryAttr] ?? ATTR_GRADIENTS.all;
  const label = hero.nameEn || hero.key;
  const monogram = initials(label);
  const src = variant === 'icon' ? hero.icon || hero.image : hero.image;
  const wrapperClass =
    className ??
    (variant === 'icon'
      ? 'relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/12'
      : 'relative aspect-[16/9] w-full overflow-hidden');

  return (
    <div className={`relative isolate overflow-hidden ${wrapperClass}`}>
      <div className={`absolute inset-0 -z-10 bg-gradient-to-br ${gradient}`} aria-hidden="true" />
      {variant === 'portrait' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center font-display text-6xl font-black leading-none text-white/[0.07]"
        >
          {monogram}
        </span>
      )}
      <OptimizedImage
        src={src}
        alt={label}
        eager={eager}
        className={`relative z-10 h-full w-full ${
          variant === 'icon' ? 'object-cover' : 'object-cover object-top'
        } ${imgClassName}`}
        fallback={
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1">
            <span
              className={`font-display font-black leading-none text-white/90 drop-shadow-[0_4px_14px_rgba(0,0,0,0.6)] ${
                variant === 'icon' ? 'text-sm' : 'text-3xl sm:text-4xl'
              }`}
            >
              {monogram}
            </span>
            {variant === 'portrait' && (
              <span className="max-w-[80%] truncate text-[10px] font-bold uppercase tracking-[0.24em] text-white/50">
                {label}
              </span>
            )}
          </div>
        }
      />
    </div>
  );
}
