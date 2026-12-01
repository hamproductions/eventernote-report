import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useReport } from '../../contexts/ReportContext';
import { useAttendedEvents } from '../../hooks/useAttendedEvents';
import { getTodayJstIso, normalizeRecapLog } from './normalizeRecapLog';
import { parseUserInput } from '~/shared/utils/parseUserInput';
import { fetchJson } from '~/shared/utils/fetchJson';
import { Spinner } from '~/components/ui/spinner';

const RECAP_YEAR = 2026;
type Locale = 'ja' | 'en';

const COPY = {
  ja: {
    brand: 'Eventernote',
    title: `Eventernote ${RECAP_YEAR}まとめ`,
    subtitle: 'EventernoteのユーザーIDを入力して、今年の現場ログを振り返る。',
    placeholder: 'Eventernote ID',
    inputLabel: 'Eventernote ユーザーID',
    cta: 'まとめを見る',
    langSwitch: 'EN',
    langAria: 'Switch to English',
    dashboard: '← ダッシュボード',
    switchUser: 'IDを変更',
    favorites: 'お気に入りのみ',
    favoritesTitle: '現在のお気に入り登録アーティストで絞り込みます',
    loading: (id: string) => `${id} の${RECAP_YEAR}年ログを読み込み中…`,
    loadingPrev: '前年との比較を読み込み中…',
    retry: '再試行',
    prevUnavailable: '前年との比較を読み込めませんでした。',
    prevRetry: '比較を再試行',
    ytd: (cutoff: string, future: number) =>
      `${RECAP_YEAR}年 ${cutoff} まで（JST）${future > 0 ? ` · 今後の予定 ${future}件は除外` : ''}`,
    emptyFav: `現在のお気に入り出演者の${RECAP_YEAR}年イベントはまだありません。`,
    empty: (id: string) => `${id} の${RECAP_YEAR}年イベントはまだありません。`,
    futureNote: (n: number) => `今後の予定 ${n}件は開催日を過ぎてから集計されます。`,
    iframeTitle: `Eventernote ${RECAP_YEAR}まとめ`
  },
  en: {
    brand: 'Eventernote',
    title: `${RECAP_YEAR} Recap`,
    subtitle: 'Enter your Eventernote user ID to look back on your year of events.',
    placeholder: 'Eventernote ID',
    inputLabel: 'Eventernote user ID',
    cta: 'Get your recap',
    langSwitch: '日本語',
    langAria: '日本語に切り替える',
    dashboard: '← Dashboard',
    switchUser: 'Switch ID',
    favorites: 'Favorites only',
    favoritesTitle: 'Uses your current favorite artists',
    loading: (id: string) => `Loading ${id} (${RECAP_YEAR})…`,
    loadingPrev: 'Loading last year’s comparison…',
    retry: 'Retry',
    prevUnavailable: 'Last year’s comparison is unavailable.',
    prevRetry: 'Retry comparison',
    ytd: (cutoff: string, future: number) =>
      `${RECAP_YEAR} YTD through ${cutoff} (JST)${future > 0 ? ` · ${future} upcoming excluded` : ''}`,
    emptyFav: `No ${RECAP_YEAR} events with your current favorites yet.`,
    empty: (id: string) => `No ${RECAP_YEAR} events yet for ${id}.`,
    futureNote: (n: number) => `${n} upcoming ${RECAP_YEAR} registrations are excluded until their date passes.`,
    iframeTitle: `Eventernote ${RECAP_YEAR} Recap`
  }
} as const;

export function RecapPage() {
  const { userId, setUserId } = useReport();
  const [draftUser, setDraftUser] = useState(userId ?? '');
  const [entered, setEntered] = useState(false);
  const [locale, setLocale] = useState<Locale>('ja');
  const [viewerReady, setViewerReady] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const range = useMemo(() => ({ start: `${RECAP_YEAR}-01-01`, end: [getTodayJstIso(), `${RECAP_YEAR}-12-31`].sort()[0] }), []);
  const previousRange = useMemo(() => ({ start: `${RECAP_YEAR - 1}-01-01`, end: `${RECAP_YEAR - 1}${range.end.slice(4)}` }), [range]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFavoritesOnly(params.get('favorites') === '1');
    const lang = params.get('lang');
    if (lang === 'en' || lang === 'ja') setLocale(lang);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('user')?.trim();
    if (param && param !== userId) {
      setUserId(param);
      setDraftUser(param);
    }
  }, [setUserId, userId]);

  useEffect(() => {
    if (userId) setDraftUser(userId);
  }, [userId]);

  const activeUserId = entered ? userId?.trim() || null : null;
  const t = COPY[locale];
  const { events, loaded, isFetching, error, retry, progress, label } = useAttendedEvents(
    activeUserId,
    range,
    { includeProfile: false, cutoffDate: range.end }
  );
  const previous = useAttendedEvents(loaded ? activeUserId : null, previousRange, { includeProfile: false, cutoffDate: previousRange.end });
  const favorites = useQuery<{ data: { name: string; href: string }[] }>({
    queryKey: ['favoriteArtists', activeUserId],
    queryFn: () => fetchJson(`/api/favorite-artists/user/${encodeURIComponent(activeUserId!)}`, 'Could not load favorites'),
    enabled: !!activeUserId,
    staleTime: 1000 * 60 * 30
  });
  const favoriteNames = useMemo(() => favorites.data?.data.map(artist => artist.name) ?? [], [favorites.data]);
  const loading = !!activeUserId && ((!loaded && isFetching) || favorites.isLoading || (loaded && previous.isFetching && !previous.loaded));
  const favoriteError = favoritesOnly && favorites.isError ? favorites.error : null;

  const normalized = useMemo(
    () => (activeUserId ? normalizeRecapLog(activeUserId, events, RECAP_YEAR, getTodayJstIso(), { favorites: favoriteNames, favoritesOnly, previousEvents: previous.loaded ? previous.events : undefined }) : null),
    [activeUserId, events, favoriteNames, favoritesOnly, previous.loaded, previous.events]
  );

  useEffect(() => setViewerReady(false), [normalized]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'recap:ready') {
        setViewerReady(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!viewerReady || !loaded || !normalized || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { type: 'recap:init', log: normalized.log, locale },
      window.location.origin
    );
  }, [viewerReady, loaded, normalized, locale]);

  const toggleLocale = () => {
    const next: Locale = locale === 'ja' ? 'en' : 'ja';
    setLocale(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = parseUserInput(draftUser);
    if (!next) return;
    setViewerReady(false);
    setUserId(next);
    setEntered(true);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('user', next);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleReset = () => {
    setViewerReady(false);
    setEntered(false);
    setUserId('');
    setDraftUser('');
    setFavoritesOnly(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('user');
      url.searchParams.delete('favorites');
      window.history.replaceState({}, '', url.toString());
    }
  };

  if (!activeUserId) {
    return (
      <div style={{ minHeight: '100dvh', background: '#1B1B1B', color: '#FFFFFF', padding: '24px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <main style={{ width: '100%', maxWidth: '400px', background: '#007AFF', borderRadius: '16px', padding: '28px 24px 32px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ fontWeight: 800, fontSize: '19px', letterSpacing: '0.06em', textTransform: 'uppercase', color: '#FFFFFF' }}>
              {t.brand}
            </span>
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t.langAria}
              style={{ background: '#1B1B1B', color: '#FFFFFF', border: 0, borderRadius: '6px', padding: '8px 12px', minHeight: '36px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
            >
              {t.langSwitch}
            </button>
          </div>
          <div>
            <p style={{ margin: 0, fontWeight: 900, fontSize: '56px', lineHeight: 0.9, letterSpacing: '-0.02em', color: '#FFFFFF' }}>{RECAP_YEAR}</p>
            <h1 style={{ fontSize: '26px', lineHeight: 1.2, margin: '10px 0 8px', color: '#FFFFFF' }}>{t.title}</h1>
            <p style={{ color: '#FFFFFF', margin: 0, fontSize: '19px', fontWeight: 700, lineHeight: 1.5 }}>{t.subtitle}</p>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label htmlFor="recap-user" style={{ background: '#1B1B1B', color: '#FFFFFF', padding: '6px 10px', fontSize: '14px' }}>{t.inputLabel}</label>
            <input
              id="recap-user"
              type="text"
              required
              autoComplete="username"
              value={draftUser}
              onChange={(e) => setDraftUser(e.target.value)}
              placeholder={t.placeholder}
              aria-label={t.inputLabel}
              style={{ background: '#FFFFFF', color: '#1B1B1B', border: 0, borderRadius: '8px', padding: '12px 14px', fontSize: '16px', width: '100%' }}
            />
            <button
              type="submit"
              style={{ background: '#1B1B1B', color: '#FFFFFF', border: 0, borderRadius: '8px', padding: '14px 16px', minHeight: '52px', fontWeight: 800, fontSize: '18px', cursor: 'pointer' }}
            >
              {t.cta}
            </button>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div style={{ height: '100dvh', minHeight: '480px', background: '#1B1B1B', color: '#FFFFFF', padding: '12px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
      <header style={{ width: '100%', maxWidth: '440px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <a href={`/?user=${encodeURIComponent(activeUserId)}`} style={{ color: '#49AFCD', fontWeight: 700, textDecoration: 'none', fontSize: '13px' }}>
            {t.dashboard}
          </a>
          <button
            type="button"
            onClick={handleReset}
            style={{ background: 'transparent', color: '#EFEFF4', border: '1px solid #666666', borderRadius: '6px', padding: '4px 10px', fontSize: '12px', cursor: 'pointer' }}
          >
            {t.switchUser}
          </button>
        </div>
        <label title={t.favoritesTitle} style={{ display: 'flex', gap: '8px', alignItems: 'center', minHeight: '36px', fontSize: '13px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={favoritesOnly}
            disabled={favorites.isLoading}
            onChange={(event) => {
              setFavoritesOnly(event.target.checked);
              const url = new URL(window.location.href);
              if (event.target.checked) url.searchParams.set('favorites', '1');
              else url.searchParams.delete('favorites');
              window.history.replaceState({}, '', url);
            }}
          />
          {t.favorites}
        </label>
      </header>

      {loading && (
        <section style={{ maxWidth: '420px', textAlign: 'center', padding: '48px 16px' }} role="status">
          <Spinner size="lg" label={t.loading(activeUserId)} style={{ color: '#49AFCD', margin: '0 auto 16px' }} />
          <p style={{ margin: '0 0 8px', fontWeight: 700 }}>{t.loading(activeUserId)}</p>
          {loaded && previous.isFetching && <p>{t.loadingPrev}</p>}
          {label && <p style={{ margin: '0 0 8px', color: '#49AFCD', fontSize: '13px' }}>{label}</p>}
          {progress && progress.total > 0 && (
            <progress value={progress.loaded} max={progress.total} style={{ width: '240px' }} />
          )}
        </section>
      )}

      {(error || favoriteError) && (
        <section style={{ maxWidth: '420px', textAlign: 'center', padding: '32px 16px' }} role="alert">
          <p style={{ margin: '0 0 12px', color: '#EFEFF4' }}>{String(error || favoriteError)}</p>
          <button
            type="button"
            onClick={() => (favoriteError ? favorites.refetch() : retry())}
            style={{ background: '#007AFF', color: '#FFFFFF', border: 0, borderRadius: '6px', padding: '8px 16px', fontWeight: 700, fontSize: '19px', cursor: 'pointer' }}
          >
            {t.retry}
          </button>
        </section>
      )}

      {loaded && !loading && !error && !favoriteError && normalized && (
        <>
          {previous.error && (
            <p role="status" style={{ margin: 0, fontSize: '12px', color: '#EFEFF4' }}>
              {t.prevUnavailable}{' '}
              <button type="button" onClick={() => previous.retry()} style={{ background: 'transparent', color: '#49AFCD', border: 0, textDecoration: 'underline', cursor: 'pointer' }}>
                {t.prevRetry}
              </button>
            </p>
          )}
          {normalized.isPartialYear && (
            <p style={{ margin: 0, fontSize: '12px', color: '#EFEFF4', textAlign: 'center', maxWidth: '430px' }}>
              {t.ytd(normalized.cutoffDate, normalized.futureExcludedCount)}
            </p>
          )}
          {normalized.elapsedCount === 0 ? (
            <section style={{ maxWidth: '420px', textAlign: 'center', padding: '48px 16px' }}>
              <p style={{ margin: 0, fontWeight: 700 }}>{favoritesOnly ? t.emptyFav : t.empty(activeUserId)}</p>
              {normalized.futureExcludedCount > 0 && (
                <p style={{ margin: '8px 0 0', color: '#49AFCD', fontSize: '13px' }}>
                  {t.futureNote(normalized.futureExcludedCount)}
                </p>
              )}
            </section>
          ) : (
            <iframe
              key={JSON.stringify(normalized.log)}
              ref={iframeRef}
              src={`/recap-viewer.html#lang=${locale}`}
              title={t.iframeTitle}
              style={{ width: 'min(100%, 440px)', flex: '1 1 0', minHeight: 0, maxHeight: '840px', border: 0, borderRadius: '12px', background: '#1B1B1B' }}
            />
          )}
        </>
      )}
    </div>
  );
}
