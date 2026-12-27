import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useReport } from '../../contexts/ReportContext';
import { useAttendedEvents } from '../../hooks/useAttendedEvents';
import { getTodayJstIso } from '~/shared/utils/dateUtils';
import { normalizeRecapLog, type RecapViewerEvent } from './normalizeRecapLog';
import { matomeShareMeta } from './matomeShareMeta';
import { DEFAULT_PALETTE_ID, RECAP_PALETTES } from './recapPalettes';
import { useRecapArtistAttendance } from './useRecapArtistAttendance';
import { useRecapVenues } from './useRecapVenues';
import { parseUserInput } from '~/shared/utils/parseUserInput';
import { fetchJson } from '~/shared/utils/fetchJson';
import { captureRecapPage } from './captureRecapPage';
import { RecapLoading } from './RecapLoading';
import { COPY, RECAP_YEAR } from './recapCopy';
import { useLocale } from '~/contexts/LocaleContext';
import './recap.css';

const EMPTY_EVENTS: RecapViewerEvent[] = [];
const EMPTY_IDS: string[] = [];
type Locale = keyof typeof COPY;

export function RecapPage() {
  const { userId, setUserId } = useReport();
  const { locale, setLocale } = useLocale();
  const [draftUser, setDraftUser] = useState(userId ?? '');
  const [entered, setEntered] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [theme, setTheme] = useState<string>(DEFAULT_PALETTE_ID);
  const [acceptedFor, setAcceptedFor] = useState<string | null>(null);
  const [viewerReady, setViewerReady] = useState(false);
  const [viewerLoaded, setViewerLoaded] = useState(false);
  const [exclusions, setExclusions] = useState<Record<string, string[]>>({});
  const excludedIds = exclusions[userId ?? ''] ?? EMPTY_IDS;
  useEffect(() => {
    if (!userId) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const shared = params.get('user') === userId ? params.get('excluded') : null;
      const saved = JSON.parse(localStorage.getItem(`recap-excluded:${RECAP_YEAR}:${userId}`) ?? '[]');
      const ids = shared !== null ? shared.split(',').filter(id => /^\d+$/.test(id)).slice(0, 100) : Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
      setExclusions(value => ({ ...value, [userId]: ids }));
    } catch {}
  }, [userId]);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const range = useMemo(() => ({ start: `${RECAP_YEAR}-01-01`, end: [getTodayJstIso(), `${RECAP_YEAR}-12-31`].sort()[0] }), []);
  const previousRange = useMemo(() => ({ start: `${RECAP_YEAR - 1}-01-01`, end: `${RECAP_YEAR - 1}${range.end.slice(4)}` }), [range]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFavoritesOnly(params.get('favorites') === 'only');
    const savedTheme = (() => {
      try { return localStorage.getItem('recap-theme'); } catch { return null; }
    })();
    const urlTheme = params.get('theme') ?? savedTheme;
    if (urlTheme && RECAP_PALETTES.some((p) => p.id === urlTheme)) setTheme(urlTheme);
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
  const activePalette = useMemo(() => RECAP_PALETTES.find((p) => p.id === theme) ?? RECAP_PALETTES[0], [theme]);
  const t = COPY[locale];
  const { events, loaded, incomplete, isFetching, error, retry, progress } = useAttendedEvents(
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
  const favoriteList = useMemo(() => favorites.data?.data ?? [], [favorites.data]);
  const favoriteNames = useMemo(() => favoriteList.map((artist) => artist.name), [favoriteList]);
  const venues = useRecapVenues(events, Boolean(activeUserId && loaded));
  const loading = !!activeUserId && !error && !favorites.isError && (!loaded || favorites.isPending || (!previous.loaded && !previous.error));

  const normalized = useMemo(
    () => (activeUserId ? normalizeRecapLog(activeUserId, events, RECAP_YEAR, getTodayJstIso(), { favorites: favoriteNames, favoritesOnly, excludedIds, previousEvents: previous.loaded ? previous.events : undefined }) : null),
    [activeUserId, events, favoriteNames, favoritesOnly, previous.loaded, previous.events, excludedIds]
  );

  const unread = incomplete + previous.incomplete;
  const rereading = isFetching || previous.isFetching;
  const askFirst = loaded && unread > 0 && acceptedFor !== activeUserId;
  const viewing = Boolean(!askFirst && loaded && !loading && !error && !favorites.isError && normalized?.elapsedCount);
  const attendance = useRecapArtistAttendance(
    activeUserId,
    favoriteList,
    normalized?.log.events ?? EMPTY_EVENTS,
    range,
    Boolean(activeUserId && loaded && !loading && !favorites.isError && normalized && normalized.elapsedCount > 0)
  );

  useEffect(() => { setViewerReady(false); setViewerLoaded(false); }, [activeUserId, excludedIds]);

  const replaceExclusions = (ids: string[]) => {
    if (!activeUserId) return;
    try { localStorage.setItem(`recap-excluded:${RECAP_YEAR}:${activeUserId}`, JSON.stringify(ids)); } catch {}
    const url = new URL(window.location.href);
    if (ids.length) url.searchParams.set('excluded', ids.join(','));
    else url.searchParams.delete('excluded');
    window.history.replaceState({}, '', url);
    setViewerReady(false);
    setViewerLoaded(false);
    setExclusions(value => ({ ...value, [activeUserId]: ids }));
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'recap:ready') {
        setViewerReady(true);
      } else if (event.data?.type === 'recap:loaded') {
        setViewerLoaded(true);
      } else if (event.data?.type === 'recap:locale' && ['ja', 'en'].includes(event.data.locale)) {
        setLocale(event.data.locale);
        const url = new URL(window.location.href);
        url.searchParams.set('lang', event.data.locale);
        window.history.replaceState({}, '', url);
      } else if (event.data?.type === 'recap:capture') {
        const frame = iframeRef.current;
        const requestId = event.data.requestId;
        if (frame && typeof requestId === 'string') captureRecapPage(frame).then(blob => {
          if (frame === iframeRef.current) frame.contentWindow?.postMessage({ type: 'recap:captured', requestId, blob }, window.location.origin);
        }).catch(() => frame.contentWindow?.postMessage({ type: 'recap:captured', requestId, error: true }, window.location.origin));
      } else if (event.data?.type === 'recap:exclude' && activeUserId) {
        const id = String(event.data.id);
        if (!normalized?.log.events.some(row => row.id === id)) return;
        replaceExclusions([...new Set([...excludedIds, id])]);
      } else if (event.data?.type === 'recap:restore') {
        replaceExclusions([]);
      } else if (event.data?.type === 'recap:retry-places') {
        venues.retry();
      } else if (event.data?.type === 'recap:retry-comparison') {
        previous.retry();
      } else if (event.data?.type === 'recap:reset') {
        setEntered(false);
        setViewerReady(false);
        setViewerLoaded(false);
        if (event.data.clear) {
          const url = new URL(window.location.href);
          url.searchParams.delete('user');
          url.searchParams.delete('excluded');
          window.history.replaceState({}, '', url);
          setDraftUser('');
          setUserId('');
        }
      } else if (event.data?.type === 'recap:retry-attendance') {
        attendance.retry();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [attendance.retry, venues.retry, previous.retry, activeUserId, normalized, excludedIds, setUserId, setLocale]);

  useEffect(() => {
    if (!viewerReady || !loaded || !normalized || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { type: 'recap:init', log: { ...normalized.log, places: venues.places }, locale, theme },
      window.location.origin
    );
  }, [viewerReady, loaded, normalized, locale, theme, venues.places]);

  useEffect(() => {
    if (!viewerReady || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage({ type: 'recap:places', places: venues.places }, window.location.origin);
  }, [viewerReady, venues.places]);

  useEffect(() => {
    if (!viewerReady || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      {
        type: 'recap:attendance',
        attendance: {
          status: attendance.status,
          loaded: attendance.loaded,
          total: attendance.total,
          failed: attendance.failed,
          rows: attendance.rows
        }
      },
      window.location.origin
    );
  }, [viewerReady, attendance.status, attendance.loaded, attendance.total, attendance.failed, attendance.rows]);

  useEffect(() => {
    if (!viewerReady || !iframeRef.current?.contentWindow) return;
    const shareUrl = matomeShareMeta({ user: activeUserId ?? undefined, lang: locale, theme, favorites: favoritesOnly ? 'only' : undefined, excluded: excludedIds.length ? excludedIds.join(',') : undefined }).url;
    iframeRef.current.contentWindow.postMessage({ type: 'recap:context', placesFailed: venues.failed > 0, comparisonFailed: Boolean(previous.error), excludedCount: excludedIds.length, shareUrl }, window.location.origin);
  }, [viewerReady, venues.failed, previous.error, excludedIds, activeUserId, locale, theme, favoritesOnly]);

  const toggleLocale = () => {
    const next: Locale = locale === 'ja' ? 'en' : 'ja';
    setLocale(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const selectTheme = (id: string) => {
    setTheme(id);
    try { localStorage.setItem('recap-theme', id); } catch {}
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('theme', id);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = parseUserInput(draftUser);
    if (!next) return;
    setViewerReady(false);
    setViewerLoaded(false);
    setUserId(next);
    setEntered(true);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next !== userId) url.searchParams.delete('excluded');
      url.searchParams.set('user', next);
      if (favoritesOnly) url.searchParams.set('favorites', 'only');
      else url.searchParams.delete('favorites');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleReset = () => {
    setViewerReady(false);
    setViewerLoaded(false);
    setEntered(false);
    setFavoritesOnly(false);
    setUserId('');
    setDraftUser('');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('user');
      url.searchParams.delete('excluded');
      url.searchParams.delete('favorites');
      window.history.replaceState({}, '', url.toString());
    }
  };

  if (!activeUserId) {
    return (
      <div style={{ minHeight: '100dvh', background: activePalette.blue, color: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <main style={{ width: '100%', maxWidth: '440px', minHeight: '100dvh', background: activePalette.blue, padding: '24px 22px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ fontWeight: 800, fontSize: '19px', letterSpacing: '0.06em', textTransform: 'uppercase', color: '#FFFFFF' }}>
              {t.brand}
            </span>
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t.langAria}
              style={{ background: '#1B1B1B', color: '#FFFFFF', border: 0, borderRadius: '6px', padding: '8px 12px', minHeight: '44px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
            >
              {t.langSwitch}
            </button>
          </div>
          <div>
            <p style={{ margin: 0, fontWeight: 900, fontSize: '56px', lineHeight: 0.9, letterSpacing: '-0.02em', color: '#FFFFFF' }}>{RECAP_YEAR}</p>
            <h1 style={{ fontSize: '26px', lineHeight: 1.2, margin: '10px 0 8px', color: '#FFFFFF' }}>{t.title}</h1>
            <p style={{ color: '#FFFFFF', margin: 0, fontSize: '19px', fontWeight: 700, lineHeight: 1.5 }}>{t.subtitle}</p>
          </div>
          <div role="radiogroup" aria-label={t.themeLabel} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', fontWeight: 700, color: '#FFFFFF', background: '#1B1B1B', padding: '6px 8px', borderRadius: '4px' }}>
              <span>{t.themeLabel}</span>
              <span style={{ background: '#1B1B1B', color: activePalette.cyan, padding: '2px 8px', borderRadius: '4px' }}>
                {activePalette[locale]}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {RECAP_PALETTES.map((p) => {
                const selected = p.id === theme;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    aria-label={p[locale]}
                    title={p[locale]}
                    onClick={() => selectTheme(p.id)}
                    onKeyDown={(event) => {
                      const directions: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 };
                      const index = RECAP_PALETTES.indexOf(p);
                      const next = event.key === 'Home' ? 0 : event.key === 'End' ? RECAP_PALETTES.length - 1 : event.key in directions ? (index + directions[event.key] + RECAP_PALETTES.length) % RECAP_PALETTES.length : null;
                      if (next === null) return;
                      event.preventDefault();
                      selectTheme(RECAP_PALETTES[next].id);
                      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      borderRadius: '10px',
                      background: p.blue,
                      border: selected ? '3px solid #FFFFFF' : '2px solid rgba(255,255,255,0.35)',
                      boxShadow: selected ? '0 0 0 2px #1B1B1B' : 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 0
                    }}
                  >
                    <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: p.cyan, border: '1px solid #1B1B1B' }} />
                  </button>
                );
              })}
            </div>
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
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px', fontWeight: 700, cursor: 'pointer' }}>
              <input type="checkbox" checked={favoritesOnly} onChange={event => setFavoritesOnly(event.target.checked)} style={{ width: '20px', height: '20px', accentColor: activePalette.cyan }} />
              {locale === 'ja' ? 'お気に入りの出演イベントのみ' : 'Favorites only'}
            </label>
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
    <div className="recap-shell" data-viewing={viewing}>
      {!viewing && <header className="recap-nav" style={{ width: '100%', maxWidth: '440px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <a href={`/?user=${encodeURIComponent(activeUserId)}&lang=${locale}`} style={{ color: activePalette.cyan, fontWeight: 700, textDecoration: 'none', fontSize: '13px' }}>
            {t.dashboard}
          </a>
          <button
            type="button"
            onClick={handleReset}
            style={{ background: 'transparent', color: '#EFEFF4', border: '1px solid #666666', borderRadius: '6px', padding: '4px 10px', minHeight: '36px', fontSize: '12px', cursor: 'pointer' }}
          >
            {t.switchUser}
          </button>
        </div>
      </header>}

      {loading && (
        <RecapLoading locale={locale} userId={activeUserId} year={RECAP_YEAR} color={activePalette.blue} stage={loaded ? 'comparison' : progress?.stage === 'details' ? 'artists' : 'events'} progress={!loaded ? progress : null} />
      )}

      {(error || favorites.isError) && (
        <section style={{ maxWidth: '420px', textAlign: 'center', padding: '32px 16px' }} role="alert">
          <p style={{ margin: '0 0 12px', color: '#EFEFF4' }}>{error ? (error.message.includes('HTTP 404') ? t.unknownUser(activeUserId) : t.eventsUnavailable) : t.favoritesUnavailable}</p>
          <button
            type="button"
            onClick={() => error ? retry() : favorites.refetch()}
            style={{ background: activePalette.blue, color: '#FFFFFF', border: 0, borderRadius: '6px', padding: '8px 16px', fontWeight: 700, fontSize: '19px', cursor: 'pointer' }}
          >
            {t.retry}
          </button>
        </section>
      )}

      {askFirst && !loading && !error && !favorites.isError && (
        <section style={{ maxWidth: '420px', textAlign: 'center', padding: '32px 16px' }} role="alert">
          <p style={{ margin: '0 0 16px', color: '#EFEFF4', lineHeight: 1.6 }}>{t.incomplete(unread)}</p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" disabled={rereading} onClick={() => { if (incomplete) retry(); if (previous.incomplete) previous.retry(); }} style={{ background: activePalette.blue, color: '#FFFFFF', border: 0, borderRadius: '6px', padding: '8px 16px', minHeight: '44px', fontWeight: 700, fontSize: '16px', cursor: 'pointer', opacity: rereading ? 0.6 : 1 }}>
              {rereading ? t.retrying : t.retry}
            </button>
            <button type="button" onClick={() => setAcceptedFor(activeUserId)} style={{ background: 'transparent', color: '#EFEFF4', border: '1px solid #666666', borderRadius: '6px', padding: '8px 16px', minHeight: '44px', fontWeight: 700, fontSize: '16px', cursor: 'pointer' }}>
              {t.showAnyway}
            </button>
          </div>
        </section>
      )}

      {!askFirst && loaded && !loading && !error && !favorites.isError && normalized && (
        <>
          {!viewing && !venues.loading && venues.failed > 0 && (
            <p className="recap-period" role="status" style={{ margin: 0, fontSize: '12px' }}>
              {t.placesUnavailable}{' '}
              <button type="button" onClick={venues.retry} style={{ background: 'transparent', color: activePalette.cyan, border: 0, textDecoration: 'underline', cursor: 'pointer' }}>{t.retry}</button>
            </p>
          )}
          {!viewing && previous.error && (
            <p role="status" style={{ margin: 0, fontSize: '12px', color: '#EFEFF4' }}>
              {t.prevUnavailable}{' '}
              <button type="button" onClick={() => previous.retry()} style={{ background: 'transparent', color: activePalette.cyan, border: 0, textDecoration: 'underline', cursor: 'pointer' }}>
                {t.prevRetry}
              </button>
            </p>
          )}
          {!viewing && normalized.isPartialYear && (
            <p className="recap-period" style={{ margin: 0, fontSize: '12px', color: '#EFEFF4', textAlign: 'center', maxWidth: '430px' }}>
              {t.ytd(normalized.cutoffDate, normalized.futureExcludedCount)}
            </p>
          )}
          {normalized.elapsedCount === 0 ? (
            <section style={{ maxWidth: '420px', textAlign: 'center', padding: '48px 16px' }}>
              <p style={{ margin: 0, fontWeight: 700 }}>{favoritesOnly ? (locale === 'ja' ? 'お気に入りの出演イベントがありません。' : 'No events featuring your favorites.') : t.empty(activeUserId)}</p>
              {excludedIds.length > 0 && <button type="button" onClick={() => replaceExclusions([])} style={{ color: activePalette.cyan, cursor: 'pointer' }}>{locale === 'ja' ? '除外したイベントを戻す' : 'Restore excluded events'}</button>}
              {normalized.futureExcludedCount > 0 && (
                <p style={{ margin: '8px 0 0', color: activePalette.cyan, fontSize: '13px' }}>
                  {t.futureNote(normalized.futureExcludedCount)}
                </p>
              )}
            </section>
          ) : (
            <div className="recap-player">
              {!viewerLoaded && <RecapLoading overlay locale={locale} userId={activeUserId} year={RECAP_YEAR} color={activePalette.blue} stage="viewer" />}
              <iframe
                key={`${activeUserId}:${excludedIds.join(",")}`}
                ref={iframeRef}
                src={`/recap-viewer.html?v=${import.meta.env.VITE_VIEWER_REVISION}`}
                title={t.iframeTitle}
                className="recap-viewer"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
