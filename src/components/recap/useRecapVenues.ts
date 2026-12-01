import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { RecapEnhancedEvent } from './normalizeRecapLog';
import type { VenueDetailsResult } from '~/shared/types/venue';

type Places = Record<string, { address: string }>;

export function useRecapVenues(events: RecapEnhancedEvent[], enabled: boolean) {
  const queryClient = useQueryClient();
  const ids = useMemo(() => [...new Set(events.flatMap((event) => {
    const id = event.venueHref?.match(/^\/places\/([1-9]\d{0,9})$/)?.[1];
    return id && !event.place?.trim().startsWith('!_') ? [id] : [];
  }))].sort(), [events]);
  const key = ids.join(',');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ places: {} as Places, loading: false, loaded: 0, total: 0, failed: 0 });
  const known = useRef<Places>({});
  const retryFor = useRef<string | null>(null);
  const retry = useCallback(() => { retryFor.current = key; setAttempt((n) => n + 1); }, [key]);

  useEffect(() => {
    let cancelled = false;
    const retryErrors = retryFor.current === key;
    retryFor.current = null;
    if (!enabled || !key) {
      setState({ places: {}, loading: false, loaded: 0, total: 0, failed: 0 });
      return;
    }
    const selected = key.split(',');
    const places = Object.fromEntries(selected.filter((id) => known.current[id]).map((id) => [id, known.current[id]]));
    let loaded = 0;
    let failed = 0;
    const publish = (loading: boolean) => {
      if (!cancelled) setState({ places: { ...places }, loading, loaded, total: selected.length, failed });
    };
    publish(true);
    const load = async () => {
      for (let offset = 0; offset < selected.length && !cancelled; offset += 20) {
        const batch = selected.slice(offset, offset + 20);
        try {
          const results = await queryClient.fetchQuery<Record<string, VenueDetailsResult>>({
            queryKey: ['venue-metadata', batch],
            queryFn: async () => {
              const params = new URLSearchParams({ ids: batch.join(',') });
              if (retryErrors) params.set('retry', '1');
              const response = await fetch(`/api/places?${params}`);
              const json = await response.json();
              if (!response.ok || !json.success || !json.data?.places) throw new Error('Venue lookup failed');
              return json.data.places;
            },
            staleTime: retryErrors ? 0 : 30 * 60 * 1000,
            retry: false
          });
          if (cancelled) return;
          for (const id of batch) {
            const result = results[id];
            if (result?.status === 'ok' && result.address) {
              places[id] = { address: result.address };
              known.current[id] = places[id];
            } else if (result?.status === 'no-address' || result?.status === 'not-found') {
              delete places[id];
              delete known.current[id];
            } else failed++;
          }
        } catch {
          failed += batch.length;
        }
        loaded += batch.length;
        publish(offset + 20 < selected.length);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [key, enabled, attempt, queryClient]);

  return { ...state, retry };
}
