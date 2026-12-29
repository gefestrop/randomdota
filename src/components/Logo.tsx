import { Link } from 'react-router-dom';

interface LogoProps {
  onClick?: () => void;
  compact?: boolean;
}

export function LogoMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="drop-shadow-[0_8px_20px_rgba(217,68,80,0.4)]">
      <defs>
        <linearGradient id="logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1d2538" />
          <stop offset="1" stopColor="#080a10" />
        </linearGradient>
        <linearGradient id="logo-ember" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a92" />
          <stop offset="0.55" stopColor="#d94450" />
          <stop offset="1" stopColor="#9f2833" />
        </linearGradient>
        <linearGradient id="logo-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1cf" />
          <stop offset="1" stopColor="#d9b36c" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill="url(#logo-bg)" />
      <rect x="1" y="1" width="62" height="62" rx="16" fill="none" stroke="rgba(255,255,255,0.18)" />
      <path d="M18 14h14c12.5 0 21 6.8 21 18s-8.5 18-21 18H18V14Zm11 10v16h3c6 0 9.6-2.6 9.6-8S38 26 32 26h-3Z" fill="url(#logo-ember)" />
      <path d="M12 46 47 11" stroke="url(#logo-gold)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="47.5" cy="10.5" r="3.5" fill="#fff1cf" />
    </svg>
  );
}

export function Logo({ onClick, compact = false }: LogoProps) {
  return (
    <Link
      to="/"
      onClick={onClick}
      aria-label="Dota Random — на главную"
      className="group flex shrink-0 items-center gap-2.5 rounded-xl outline-none"
    >
      <span className="transition-transform duration-500 group-hover:rotate-[-6deg] group-hover:scale-105">
        <LogoMark size={compact ? 34 : 38} />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[15px] font-extrabold tracking-[0.02em] text-white sm:text-base">
          DOTA<span className="text-ember-gradient"> RANDOM</span>
        </span>
        {!compact && (
          <span className="mt-1 hidden text-[9px] font-bold uppercase tracking-[0.26em] text-[#9299a8] sm:block">
            roll · build · play
          </span>
        )}
      </span>
    </Link>
  );
}
