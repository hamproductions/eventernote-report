import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePageContext } from 'vike-react/usePageContext';

export type Locale = 'en' | 'ja';

interface LocaleContextValue {
  locale: Locale;
  localeTag: 'en-US' | 'ja-JP';
  setLocale: (locale: Locale) => void;
  t: (english: string, japanese: string) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);
const STORAGE_KEY = 'eventernote-language';
const isLocale = (value: unknown): value is Locale => value === 'en' || value === 'ja';

export function LocaleProvider({ children }: { children: ReactNode }) {
  const pageContext = usePageContext();
  const pageUrl = new URL(pageContext.urlOriginal, 'http://eventernote.local');
  const requested = pageUrl.searchParams.get('lang');
  const fallback: Locale = pageUrl.pathname === '/eventernote-matome' ? 'ja' : 'en';
  const [locale, setCurrentLocale] = useState<Locale>(isLocale(requested) ? requested : fallback);

  const setLocale = useCallback((next: Locale) => {
    setCurrentLocale(next);
    document.documentElement.lang = next;
    try { localStorage.setItem(STORAGE_KEY, next); } catch {}
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next);
    window.history.replaceState(window.history.state, '', url);
  }, []);

  useEffect(() => {
    const restore = () => {
      const choice = new URLSearchParams(window.location.search).get('lang');
      let saved: string | null = null;
      try { saved = localStorage.getItem(STORAGE_KEY); } catch {}
      setLocale(isLocale(choice) ? choice : isLocale(saved) ? saved : fallback);
    };
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [fallback, pageContext.urlOriginal, setLocale]);

  const t = useCallback((english: string, japanese: string) => locale === 'ja' ? japanese : english, [locale]);
  const value = useMemo<LocaleContextValue>(() => ({ locale, localeTag: locale === 'ja' ? 'ja-JP' : 'en-US', setLocale, t }), [locale, setLocale, t]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used within LocaleProvider');
  return context;
}
