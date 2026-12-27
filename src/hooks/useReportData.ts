import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DashboardEventsResponse,
  DashboardFavoriteArtistsResponse,
  DashboardUserProfileResponse
} from '~/components/dashboard/useDashboardAnalytics';
import { useLocale } from '~/contexts/LocaleContext';
import { attendanceUrl } from '~/shared/utils/attendanceUrl';
import { fetchJson } from '~/shared/utils/fetchJson';
import type { EventRange } from './useAttendedEvents';

const HALF_HOUR = 1000 * 60 * 30;

/** Loads a report in two steps: the event list first, then the performers of each event. */
export function useReportData(userId: string | null, range: EventRange, active: boolean) {
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const rereadProfile = useRef(false);
  const enabled = !!userId && active;
  const failed = t('Could not load events', 'イベントを読み込めませんでした');

  const full = useQuery<DashboardEventsResponse>({
    queryKey: ['events', userId, range],
    queryFn: () => fetchJson(attendanceUrl(userId!, range, { wait: '1' }), failed),
    enabled,
    staleTime: HALF_HOUR,
    placeholderData: (previous, query) => (query?.queryKey[1] === userId ? previous : undefined)
  });
  const complete = full.isPlaceholderData ? undefined : full.data;

  const list = useQuery<DashboardEventsResponse>({
    queryKey: ['events-list', userId, range],
    queryFn: () => fetchJson(attendanceUrl(userId!, range, { includeArtists: '0', wait: '1' }), failed),
    enabled: enabled && !complete,
    staleTime: HALF_HOUR,
    refetchInterval: query => (query.state.data?.data.searching ? 3000 : false)
  });

  const favorites = useQuery<DashboardFavoriteArtistsResponse>({
    queryKey: ['favoriteArtists', userId],
    queryFn: () => fetchJson(`/api/favorite-artists/user/${encodeURIComponent(userId!)}`, t('Could not load favorite artists', 'お気に入りアーティストを読み込めませんでした')),
    enabled
  });

  const progress = useQuery<{ stage: string; loaded: number; total: number }>({
    queryKey: ['attendance-progress', userId, range],
    queryFn: () => fetchJson(attendanceUrl(userId!, range, {}, 'events/user', '/progress'), t('Failed to fetch loading progress', '読み込み状況を取得できませんでした')),
    enabled: enabled && full.isFetching,
    refetchInterval: full.isFetching ? 1500 : false
  });

  const profile = useQuery<DashboardUserProfileResponse>({
    queryKey: ['userProfile', userId, range],
    queryFn: () => fetchJson(attendanceUrl(userId!, range, rereadProfile.current ? { refresh: '1', wait: '1' } : { wait: '1' }, 'user-profile'), t('Could not load favorite attendance', 'お気に入りアーティストの参加状況を読み込めませんでした')),
    enabled,
    staleTime: HALF_HOUR
  });

  const refresh = async () => {
    setRefreshing(true);
    try {
      const fresh = await fetchJson<DashboardEventsResponse>(attendanceUrl(userId!, range, { refresh: '1', wait: '1' }), t('Could not reload events', 'イベントを再読み込みできませんでした'));
      queryClient.setQueryData(['events', userId, range], fresh);
    } catch {
      await queryClient.invalidateQueries({ queryKey: ['events', userId, range] });
    } finally {
      setRefreshing(false);
    }
  };

  const events = complete ?? list.data ?? full.data;
  return {
    eventsData: events,
    outdated: !!events && events === full.data && full.isPlaceholderData,
    performersPending: !complete && events === list.data && !!events && !full.isError,
    performersFailed: !complete && !!list.data && full.isError && !full.isFetching,
    isFetching: full.isFetching,
    isError: full.isError && (list.isError || !list.data),
    error: full.error,
    retryEvents: () => { list.refetch(); full.refetch(); },
    favoriteArtistsData: favorites.data,
    favoritesFailed: favorites.isError,
    loadingProgress: progress.data,
    userProfileData: profile.data,
    isProfileLoading: profile.isLoading,
    isProfileFetching: profile.isFetching,
    profileError: profile.error,
    retryProfile: () => {
      rereadProfile.current = true;
      profile.refetch().finally(() => { rereadProfile.current = false; });
    },
    refresh,
    refreshing
  };
}
