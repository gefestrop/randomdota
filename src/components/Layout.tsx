import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  Dices,
  Flame,
  Home,
  Languages,
  Menu,
  Package,
  Settings,
  Shield,
  Star,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { relativeTime } from '../lib/format';
import { useT, type TranslationKey } from '../lib/i18n';
import { useNow } from '../lib/useNow';
import { useFavoritesStore } from '../lib/userFavorites';
import { useDataStore } from '../store/useDataStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { BackgroundFX } from './BackgroundFX';
import { Logo, LogoMark } from './Logo';
import { Toaster } from './Toaster';

interface NavItem {
  to: string;
  key: TranslationKey;
  icon: LucideIcon;
  end?: boolean;
  accent?: 'ember' | 'arcane';
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/', key: 'nav.home', icon: Home, end: true },
  { to: '/randomizer', key: 'nav.randomizer', icon: Dices, accent: 'ember' },
  { to: '/items', key: 'nav.items', icon: Package },
  { to: '/heroes', key: 'nav.heroes', icon: Shield },
  { to: '/challenges', key: 'nav.challenges', icon: Flame, accent: 'ember' },
  { to: '/favorites', key: 'nav.favorites', icon: Star },
  { to: '/settings', key: 'nav.settings', icon: Settings },
];

const SECONDARY_NAV: NavItem[] = [
  { to: '/history', key: 'nav.history', icon: Clock },
  { to: '/about', key: 'nav.about', icon: Users },
];

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold transition-all duration-200 ${
    isActive
      ? 'border border-white/12 bg-white/[0.09] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_22px_-14px_rgba(0,0,0,0.9)]'
      : 'border border-transparent text-[#a3aabb] hover:bg-white/[0.055] hover:text-white'
  }`;
}

function Header() {
  const { t, language } = useT();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const favoritesCount = useFavoritesStore((state) => state.favorites.length);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const now = useNow(60_000);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const toggleLanguage = () => setLanguage(language === 'ru' ? 'en' : 'ru');

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#080a10]/72 backdrop-blur-2xl">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-200/25 to-transparent" aria-hidden="true" />
        <div className="mx-auto flex h-[68px] w-full max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label={t('footer.sections')}>
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                  {item.to === '/favorites' ? (
                    <>
                      <Icon size={14} aria-hidden="true" />
                      <span>{t(item.key)}</span>
                      {favoritesCount > 0 && (
                        <span className="ml-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gradient-to-br from-[#f6dfb1] to-[#d9b36c] px-1 text-[10px] font-extrabold text-[#1c1509]">
                          {favoritesCount}
                        </span>
                      )}
                    </>
                  ) : item.to === '/randomizer' ? (
                    <>
                      <Icon size={14} aria-hidden="true" />
                      <span>{t(item.key)}</span>
                    </>
                  ) : (
                    <span>{t(item.key)}</span>
                  )}
                </NavLink>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <NavLink
              to="/history"
              className={({ isActive }) =>
                `icon-btn hidden sm:inline-flex ${isActive ? 'is-active-gold' : ''}`
              }
              aria-label={t('nav.historyTitle')}
              title={t('nav.historyTitle')}
            >
              <Clock size={16} aria-hidden="true" />
            </NavLink>
            <button
              type="button"
              onClick={toggleLanguage}
              className="hidden h-[2.35rem] items-center gap-1.5 rounded-[0.8rem] border border-white/10 bg-white/[0.045] px-2.5 text-[12px] font-extrabold tracking-wide text-[#c8cdd9] transition-all hover:border-white/22 hover:bg-white/[0.1] hover:text-white sm:inline-flex"
              aria-label={t('settings.language')}
              title={t('settings.language')}
            >
              <Languages size={14} aria-hidden="true" />
              {language === 'ru' ? 'RU' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="icon-btn lg:hidden"
              aria-label={t('nav.openMenu')}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              <Menu size={19} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden" id="mobile-menu">
            <motion.div
              className="absolute inset-0 bg-[#04060c]/70 backdrop-blur-md"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.18, ease: 'easeIn' } }}
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('nav.openMenu')}
              className="glass-strong absolute inset-y-0 right-0 flex w-[min(88vw,370px)] flex-col overflow-y-auto p-5"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%', transition: { duration: 0.22, ease: 'easeIn' } }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            >
              <div className="flex items-center justify-between">
                <Logo compact onClick={() => setMenuOpen(false)} />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="icon-btn"
                  aria-label={t('nav.closeMenu')}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <nav className="mt-7 flex flex-col gap-1.5" aria-label={t('footer.sections')}>
                {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between rounded-2xl border px-4 py-3 text-[15px] font-bold transition-all ${
                          isActive
                            ? 'border-amber-300/30 bg-gradient-to-r from-amber-300/[0.14] to-white/[0.03] text-white'
                            : 'border-white/[0.06] bg-white/[0.025] text-[#b3bac9] hover:bg-white/[0.06] hover:text-white'
                        }`
                      }
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={18} className={item.accent === 'ember' ? 'text-[#ef6b76]' : 'text-amber-200/80'} aria-hidden="true" />
                        {t(item.key)}
                      </span>
                      {item.to === '/favorites' && favoritesCount > 0 && (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#f6dfb1] to-[#d9b36c] px-1.5 text-[11px] font-extrabold text-[#1c1509]">
                          {favoritesCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
              <div className="mt-auto pt-8">
                <button type="button" onClick={toggleLanguage} className="btn btn-secondary w-full">
                  <Languages size={16} aria-hidden="true" />
                  {language === 'ru' ? 'Русский · RU' : 'English · EN'}
                </button>
                <p className="mt-4 text-center text-[11px] text-[#7f8798]">
                  {t('brand.tagline')} · {new Date(now).getFullYear()}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function Footer() {
  const { t } = useT();
  const db = useDataStore((state) => state.db);
  const now = useNow(30_000);
  const meta = db?.meta;
  const synced = Boolean(meta?.lastSyncOk);
  const statusTime = meta ? (synced ? meta.lastSyncAt : meta.lastAttemptAt) : null;
  const year = new Date(now).getFullYear();

  const linkClass = 'text-sm text-[#9aa3b5] transition-colors hover:text-white';

  return (
    <footer className="relative mt-8 border-t border-white/[0.07] bg-[#070910]/45">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" aria-hidden="true" />
      <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.5fr_1fr_1fr_1.25fr] lg:px-8 lg:py-14">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#9299a8]">{t('home.subtitle')}</p>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-amber-200/70">{t('brand.tagline')}</p>
        </div>
        <div>
          <h3 className="mb-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-white/80">{t('footer.sections')}</h3>
          <ul className="flex flex-col gap-2.5">
            <li><Link to="/" className={linkClass}>{t('nav.home')}</Link></li>
            <li><Link to="/randomizer" className={linkClass}>{t('nav.randomizer')}</Link></li>
            <li><Link to="/challenges" className={linkClass}>{t('nav.challenges')}</Link></li>
            <li><Link to="/history" className={linkClass}>{t('nav.history')}</Link></li>
            <li><Link to="/favorites" className={linkClass}>{t('nav.favorites')}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-white/80">{t('footer.catalogs')}</h3>
          <ul className="flex flex-col gap-2.5">
            <li><Link to="/items" className={linkClass}>{t('nav.items')}</Link></li>
            <li><Link to="/heroes" className={linkClass}>{t('nav.heroes')}</Link></li>
            <li><Link to="/settings" className={linkClass}>{t('nav.settings')}</Link></li>
            <li><Link to="/about" className={linkClass}>{t('nav.about')}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-white/80">{t('footer.data')}</h3>
          <div className="glass-soft rounded-2xl p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-white/90">
              <span
                className={`h-2 w-2 rounded-full ${
                  synced ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]' : 'bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.9)]'
                }`}
                aria-hidden="true"
              />
              {synced ? t('home.fresh.synced') : t('home.fresh.cache')}
            </p>
            {statusTime && (
              <p className="mt-2 text-xs leading-relaxed text-[#9299a8]">
                {synced ? t('footer.syncOk', { time: relativeTime(statusTime, now, t) }) : t('footer.syncCache', { time: relativeTime(statusTime, now, t) })}
              </p>
            )}
            {meta && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#7f8798]">
                {t('home.fresh.version')}: <span className="font-mono text-[#aab2c2]">{meta.version.slice(0, 10)}</span>
                <br />
                {meta.counts.items} {t('home.fresh.itemsWord')} · {meta.counts.heroes} {t('home.fresh.heroesWord')}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-2 px-4 py-5 text-xs text-[#7a8294] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>{t('footer.rights', { year })}</p>
          <p className="max-w-xl sm:text-right">{t('footer.disclaimer')}</p>
        </div>
      </div>
    </footer>
  );
}

export function Layout() {
  const { t } = useT();
  const location = useLocation();

  return (
    <div className="relative flex min-h-screen flex-col">
      <BackgroundFX />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-[#151b2b] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        {t('nav.home')}
      </a>
      <Header />
      <main id="main-content" className="flex-1">
        <div className="mx-auto w-full max-w-[1320px] px-4 pb-16 pt-8 sm:px-6 sm:pt-10 lg:px-8 lg:pb-20 lg:pt-12">
          <div key={location.pathname} className="reveal">
            <Outlet />
          </div>
        </div>
      </main>
      <Footer />
      <Toaster />
    </div>
  );
}

export function BrandLoader({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <span className={compact ? '' : 'animate-float-y'}>
        <LogoMark size={compact ? 44 : 68} />
      </span>
      {!compact && (
        <span className="font-display text-lg font-extrabold tracking-[0.04em] text-white">
          DOTA<span className="text-ember-gradient"> RANDOM</span>
        </span>
      )}
    </div>
  );
}
