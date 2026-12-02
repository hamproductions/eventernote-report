import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { RecapViewerEvent } from './normalizeRecapLog';

export interface RecapAttendanceRow {
  name: string;
  href: string;
  attended: number;
  total: number;
  rate: number;
  catalog: { id: string; date: string }[];
}

export interface RecapAttendanceState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  loaded: number;
  total: number;
  failed: number;
  rows: RecapAttendanceRow[];
}

function eventIdFromHref(href: string): string {
  const m = href.match(/\/events\/(\d+)/);
  return m?.[1] ?? href;
}

async function fetchCatalog(href: string, start: string, end: string): Promise<{ events: { href: string; date: string }[] }> {
  const params = new URLSearchParams({ href, startDate: start, endDate: end });
  const res = await fetch(`/api/artists/catalog?${params}`);
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.error || 'Artist lookup failed');
  return json.data;
}

export function useRecapArtistAttendance(
  userId: string | null,
  favorites: { name: string; href: string }[],
  events: RecapViewerEvent[],
  range: { start: string; end: string },
  enabled: boolean
) {
  const queryClient = useQueryClient();
  const [runId, setRunId] = useState(0);
  const [state, setState] = useState<RecapAttendanceState>({
    status: 'idle',
    loaded: 0,
    total: 0,
    failed: 0,
    rows: []
  });
  const abortRef = useRef(0);
  const pool = useMemo(() => {
    if (favorites.length) return favorites;
    const artists = new Map<string, { events: Set<string>; dates: Set<string> }>();
    for (const event of events) for (const actor of event.actors) {
      const row = artists.get(actor.name) ?? { events: new Set<string>(), dates: new Set<string>() };
      row.events.add(event.id);
      row.dates.add(event.date);
      artists.set(actor.name, row);
    }
    return [...artists].sort(([a, x], [b, y]) => y.events.size - x.events.size || y.dates.size - x.dates.size || (a < b ? -1 : a > b ? 1 : 0)).slice(0, 5).map(([name]) => ({ name, href: '' }));
  }, [favorites, events]);

  const retry = useCallback(() => setRunId((n) => n + 1), []);

  useEffect(() => {
    const token = ++abortRef.current;
    if (!enabled || !userId || !pool.length) {
      setState({ status: 'idle', loaded: 0, total: pool.length, failed: 0, rows: [] });
      return;
    }

    const attendedIds = new Set(events.map((e) => e.id));
    const queue = [...pool];
    const total = queue.length;
    let loaded = 0;
    let failed = 0;
    const rows: RecapAttendanceRow[] = [];

    setState({ status: 'loading', loaded: 0, total, failed: 0, rows: [] });

    const worker = async () => {
      while (queue.length && abortRef.current === token) {
        const artist = queue.shift();
        if (!artist) break;
        try {
          let href = artist.href;
          if (!href) {
            const matches = await queryClient.fetchQuery<{ name: string; href: string }[]>({
              queryKey: ['artist-search', artist.name],
              queryFn: async () => {
                const res = await fetch(`/api/artists/search?${new URLSearchParams({ q: artist.name })}`);
                const json = await res.json();
                if (!res.ok || !json.success) throw new Error('Artist search failed');
                return json.data;
              },
              staleTime: 30 * 60 * 1000
            });
            const exact = matches.filter((match) => match.name === artist.name);
            if (exact.length !== 1) throw new Error('Artist identity is ambiguous');
            href = exact[0].href;
          }
          const data = await queryClient.fetchQuery({
            queryKey: ['artist-catalog', href, range.start, range.end],
            queryFn: () => fetchCatalog(href, range.start, range.end),
            staleTime: 30 * 60 * 1000
          });
          if (abortRef.current !== token) return;
          const eligible = data.events.filter((ev) => ev.date >= range.start && ev.date <= range.end);
          if (eligible.length > 0) {
            const uniqueCatalogIds = new Set(eligible.map((ev) => eventIdFromHref(ev.href)));
            let attended = 0;
            for (const id of uniqueCatalogIds) {
              if (attendedIds.has(id)) attended += 1;
            }
            const denom = uniqueCatalogIds.size;
            if (denom > 0) {
              rows.push({
                name: artist.name,
                href,
                attended,
                total: denom,
                rate: Math.round((attended / denom) * 1000) / 10,
                catalog: [...new Map(eligible.map(event => [eventIdFromHref(event.href), { id: eventIdFromHref(event.href), date: event.date }])).values()]
              });
            }
          }
          loaded += 1;
        } catch {
          if (abortRef.current !== token) return;
          failed += 1;
        }
        setState({
          status: loaded + failed < total ? 'loading' : failed === total ? 'error' : 'ready',
          loaded,
          total,
          failed,
          rows: [...rows]
        });
      }
    };

    Promise.all([worker(), worker()]).then(() => {
      if (abortRef.current !== token) return;
      setState({
        status: failed === total && total > 0 ? 'error' : 'ready',
        loaded,
        total,
        failed,
        rows: [...rows]
      });
    });

    return () => {
      abortRef.current += 1;
    };
  }, [userId, pool, events, range.start, range.end, enabled, queryClient, runId]);

  return { ...state, retry };
}
