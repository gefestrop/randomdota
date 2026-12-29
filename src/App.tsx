import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { BackgroundFX } from './components/BackgroundFX';
import { BrandLoader, Layout } from './components/Layout';
import { useT, type TranslationKey } from './lib/i18n';
import { useFavoritesStore } from './lib/userFavorites';
import { useHistoryStore } from './lib/userHistory';
import { About } from './pages/About';
import { Challenges } from './pages/Challenges';
import { Favorites } from './pages/Favorites';
import { Heroes } from './pages/Heroes';
import { History } from './pages/History';
import { Home } from './pages/Home';
import { Items } from './pages/Items';
import { NotFound } from './pages/NotFound';
import { Randomizer } from './pages/Randomizer';
import { Settings } from './pages/Settings';
import { useDataStore } from './store/useDataStore';
import { useSettingsStore } from './store/useSettingsStore';

const TITLES: Array<{ pattern: RegExp; key: TranslationKey }> = [
  { pattern: /^\/$/, key: 'nav.home' },
  { pattern: /^\/randomizer\/?$/, key: 'nav.randomizer' },
  { pattern: /^\/items\/?$/, key: 'nav.items' },
  { pattern: /^\/heroes\/?$/, key: 'nav.heroes' },
  { pattern: /^\/challenges\/?$/, key: 'nav.challenges' },
  { pattern: /^\/favorites\/?$/, key: 'nav.favorites' },
  { pattern: /^\/history\/?$/, key: 'nav.history' },
  { pattern: /^\/settings\/?$/, key: 'nav.settings' },
  { pattern: /^\/about\/?$/, key: 'nav.about' },
];

function AppShell() {
  const { t, language } = useT();
  const db = useDataStore((state) => state.db);
  const loading = useDataStore((state) => state.loading);
  const error = useDataStore((state) => state.error);
  const load = useDataStore((state) => state.load);
  const animations = useSettingsStore((state) => state.animations);
  const location = useLocation();
  const booted = useRef(false);

  // Boot: load the Dota database and hydrate local user data once.
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    void useDataStore.getState().load();
    void useFavoritesStore.getState().hydrate();
    void useHistoryStore.getState().hydrate();
  }, []);

  // Reflect interface language on <html lang>.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Respect the "animations" accessibility/performance setting.
  useEffect(() => {
    document.documentElement.dataset.animations = animations ? 'on' : 'off';
  }, [animations]);

  // Per-route document title.
  const titleKey = TITLES.find((entry) => entry.pattern.test(location.pathname))?.key;
  useEffect(() => {
    document.title = titleKey
      ? titleKey === 'nav.home'
        ? `Dota Random — ${t('brand.tagline')}`
        : `${t(titleKey)} — Dota Random`
      : `${t('notFound.title')} — Dota Random`;
  }, [titleKey, language, t]);

  // Scroll handling: anchors scroll to their target, route changes go to the top,
  // search-only changes (modals, tabs) leave the scroll position untouched.
  // The anchor lookup retries for a moment, so deep links such as
  // #/settings#excluded-items also scroll on a cold load, when the routed page
  // only mounts after the database has been fetched.
  const lastNav = useRef<string | null>(null);
  useEffect(() => {
    const hash = location.hash.replace(/^#/, '');
    const navKey = `${location.pathname}|${hash}`;
    const navChanged = lastNav.current !== navKey;
    lastNav.current = navKey;

    if (hash) {
      let attempts = 0;
      let timer = 0;
      const tryScroll = () => {
        const target = document.getElementById(hash);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        attempts += 1;
        if (attempts < 40) timer = window.setTimeout(tryScroll, 100);
      };
      timer = window.setTimeout(tryScroll, 80);
      return () => window.clearTimeout(timer);
    }

    // Re-runs caused by a database refresh (e.g. "Проверить обновления") must not
    // move the scroll position; only real route changes scroll back to the top.
    if (navChanged) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [db, location.pathname, location.hash]);

  if (!db) {
    if (error === 'load-failed') {
      return (
        <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
          <BackgroundFX />
          <div className="glass relative w-full max-w-md rounded-[1.75rem] p-7 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/30 bg-rose-500/15 text-rose-300">
              <AlertTriangle size={26} aria-hidden="true" />
            </span>
            <h1 className="mt-5 font-display text-xl font-extrabold text-white">{t('common.error')}</h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#a3aabb]">{t('errors.load-failed')}</p>
            <button type="button" className="btn btn-primary mt-6" onClick={() => void load()} disabled={loading}>
              <RotateCcw size={16} aria-hidden="true" />
              {t('common.retry')}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-5 px-4">
        <BackgroundFX />
        <BrandLoader />
        <p className="relative text-sm font-semibold text-[#9299a8]" role="status">
          {t('common.loading')}
        </p>
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/randomizer" element={<Randomizer />} />
        <Route path="/items" element={<Items />} />
        <Route path="/heroes" element={<Heroes />} />
        <Route path="/challenges" element={<Challenges />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <HashRouter>
      <AppShell />
    </HashRouter>
  );
}
