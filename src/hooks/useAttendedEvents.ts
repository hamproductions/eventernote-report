import { useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AttendedList } from '~/shared/types/event';
import { attendanceUrl } from '~/shared/utils/attendanceUrl';
import { getTodayJstIso } from '~/shared/utils/dateUtils';
import { fetchJson } from '~/shared/utils/fetchJson';
import { requireComplete } from '~/shared/utils/requireComplete';

export interface EventRange {
  start: string | null;
  end: string | null;
}

/** Attended events for one person: same endpoint, cache key and date filtering as the dashboard. */
export function useAttendedEvents(userId: string | null, range: EventRange, options: { includeProfile?: boolean; cutoffDate?: string; completeOnly?: boolean } = {}) {
  const reread = useRef(false);
  const events = useQuery<{ data: AttendedList }>({
    queryKey: ['events', userId, range],
    queryFn: () => fetchJson(attendanceUrl(userId!, range, reread.current ? { refresh: '1', wait: '1' } : { wait: '1' }), 'Could not load events'),
    enabled: !!userId,
    select: options.completeOnly ? requireComplete : undefined,
    staleTime: 1000 * 60 * 30
  });

  const progress = useQuery<{ stage: string; loaded: number; total: number }>({
    queryKey: ['attendance-progress', userId, range],
    queryFn: () => fetchJson(attendanceUrl(userId!, range, {}, 'events/user', '/progress'), 'Could not load progress'),
    enabled: !!userId && events.isFetching,
    refetchInterval: events.isFetching ? 1500 : false
  });

  const profile = useQuery<{ data: { displayName: string; username: string } }>({
    queryKey: ['compare-name', userId],
    queryFn: () => fetchJson(`/api/user-profile/${encodeURIComponent(userId!)}?basic=1`, 'Could not load profile'),
    enabled: options.includeProfile !== false && !!userId && events.isSuccess,
    staleTime: 1000 * 60 * 60
  });

  const attended = useMemo(() => {
    const today = options.cutoffDate ?? getTodayJstIso();
    return (events.data?.data.events ?? []).filter((event) => {
      const date = event.date.slice(0, 10);
      return date <= today && (!range.start || date >= range.start) && (!range.end || date <= range.end);
    });
  }, [events.data, range.start, range.end, options.cutoffDate]);

  return {
    events: attended,
    incomplete: (events.data?.data.missing ?? 0) + (events.data?.data.unverified ?? 0),
    loaded: events.isSuccess,
    isFetching: events.isFetching,
    error: events.isError && !events.isFetching ? events.error : null,
    retry: () => {
      reread.current = true;
      return events.refetch().finally(() => { reread.current = false; });
    },
    progress: progress.data,
    label: profile.data?.data.displayName || profile.data?.data.username || userId || ''
  };
}
