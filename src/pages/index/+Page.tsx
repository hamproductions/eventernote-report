import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, VStack } from 'styled-system/jsx';
import { token } from 'styled-system/tokens';
import { domToPng } from 'modern-screenshot';
import { useReport } from '../../contexts/ReportContext';
import { useColorMode } from '../../contexts/ColorModeContext';
import { useLocale } from '~/contexts/LocaleContext';
import { Button } from '~/components/ui/button';
import {
  DashboardHeader,
  FilterControls
} from '~/components/dashboard';
import { DashboardReportContent } from '~/components/dashboard/DashboardReportContent';
import { DashboardUserEntry } from '~/components/dashboard/DashboardUserEntry';
import { UpcomingSchedule } from '~/components/dashboard/UpcomingSchedule';
import { useDashboardAnalytics, type DashboardEventsResponse, type DashboardFavoriteArtistsResponse, type DashboardUserProfileResponse } from '~/components/dashboard/useDashboardAnalytics';
import { formatDate } from '~/shared/utils/dateUtils';
import { formatDashboardDate, formatDashboardNumber } from '~/components/dashboard/formatting';
import { fetchJson } from '~/shared/utils/fetchJson';
import { parseUserInput } from '~/shared/utils/parseUserInput';
import { ReceiptPanel } from '~/components/receipt/ReceiptPanel';
import { PeopleDrawer, type PeopleTab } from '~/components/dashboard/PeopleDrawer';
import { CompareDrawer } from '~/components/dashboard/CompareDrawer';
import { ShareImageDrawer } from '~/components/share/ShareImageDrawer';
import type { PosterData } from '~/components/share/SharePoster';

export default function Page() {
  const { t, locale, localeTag } = useLocale();
  const [view, setView] = useState<'report' | 'upcoming' | null>(null);
  useEffect(() => {
    const syncView = () => setView(new URLSearchParams(window.location.search).get('view') === 'upcoming' ? 'upcoming' : 'report');
    syncView();
    window.addEventListener('popstate', syncView);
    return () => window.removeEventListener('popstate', syncView);
  }, []);
  const changeView = (next: 'report' | 'upcoming') => {
    const url = new URL(window.location.href);
    if (next === 'upcoming') url.searchParams.set('view', 'upcoming');
    else url.searchParams.delete('view');
    url.hash = '';
    window.history.pushState(null, '', url);
    setView(next);
    window.scrollTo({ top: 0 });
  };
  const { userId, setUserId, dateRange, setDateRange, recentUsers, rememberUser, forgetUser } = useReport();
  const { colorMode, setColorMode } = useColorMode();
  const [inputValue, setInputValue] = useState(userId || '');
  const [artistsViewLimit, setArtistsViewLimit] = useState<number>(10);
  const [venuesViewLimit, setVenuesViewLimit] = useState<number>(10);
  const [filterByFavorites, setFilterByFavorites] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const [peopleTab, setPeopleTab] = useState<PeopleTab | null>(null);
  const eventsListRef = useRef<HTMLDivElement>(null);
  const dateChangeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const debouncedSetDateRange = useCallback((newRange: typeof dateRange) => {
    if (dateChangeTimeoutRef.current) {
      clearTimeout(dateChangeTimeoutRef.current);
    }
    dateChangeTimeoutRef.current = setTimeout(() => {
      setDateRange(newRange);
    }, 300);
  }, [setDateRange]);

  useEffect(() => {
    return () => {
      if (dateChangeTimeoutRef.current) {
        clearTimeout(dateChangeTimeoutRef.current);
      }
    };
  }, []);

  const dateRangeKey = useMemo(() => ({
    start: dateRange.startDate ? formatDate(dateRange.startDate) : null,
    end: dateRange.endDate ? formatDate(dateRange.endDate) : null
  }), [dateRange]);

  const {
    data: eventsData,
    isLoading,
    isError,
    error,
    refetch: refetchEvents,
    isFetching
  } = useQuery<DashboardEventsResponse>({
    queryKey: ['events', userId, dateRangeKey],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateRange.startDate) params.set('startDate', formatDate(dateRange.startDate));
      if (dateRange.endDate) params.set('endDate', formatDate(dateRange.endDate));
      return fetchJson<DashboardEventsResponse>(`/api/events/user/${encodeURIComponent(userId!)}?${params}`, t('Could not load events', 'イベントを読み込めませんでした'));
    },
    enabled: !!userId && view === 'report',
    retry: false,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
    placeholderData: (previousData, previousQuery) => (previousQuery?.queryKey[1] === userId ? previousData : undefined)
  });

  const { data: favoriteArtistsData, isError: favoritesFailed } = useQuery<DashboardFavoriteArtistsResponse>({
    queryKey: ['favoriteArtists', userId],
    queryFn: async () => fetchJson<DashboardFavoriteArtistsResponse>(`/api/favorite-artists/user/${encodeURIComponent(userId!)}`, t('Could not load favorite artists', 'お気に入りアーティストを読み込めませんでした')),
    enabled: !!userId && view === 'report'
  });

  const { data: loadingProgress } = useQuery<{ stage: string; loaded: number; total: number }>({
    queryKey: ['attendance-progress', userId, dateRangeKey],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateRangeKey.start) params.set('startDate', dateRangeKey.start);
      if (dateRangeKey.end) params.set('endDate', dateRangeKey.end);
      const response = await fetch(`/api/events/user/${encodeURIComponent(userId!)}/progress?${params}`);
      if (!response.ok) throw new Error(t('Failed to fetch loading progress', '読み込み状況を取得できませんでした'));
      return response.json();
    },
    enabled: !!userId && view === 'report' && isFetching,
    refetchInterval: isFetching ? 1500 : false,
    retry: false
  });

  const { data: userProfileData, isLoading: isProfileLoading, error: profileError, refetch: refetchProfile, isFetching: isProfileFetching } = useQuery<DashboardUserProfileResponse>({
    queryKey: ['userProfile', userId, dateRangeKey],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateRangeKey.start) params.set('startDate', dateRangeKey.start);
      if (dateRangeKey.end) params.set('endDate', dateRangeKey.end);
      return fetchJson<DashboardUserProfileResponse>(`/api/user-profile/${encodeURIComponent(userId!)}?${params}`, t('Could not load favorite attendance', 'お気に入りアーティストの参加状況を読み込めませんでした'));
    },
    enabled: !!userId && view === 'report',
    staleTime: 1000 * 60 * 30
  });

  const profileName = userProfileData?.data?.displayName || userProfileData?.data?.username;
  useEffect(() => {
    if (userId && eventsData?.success) rememberUser({ id: userId, name: profileName || userId });
  }, [userId, eventsData, profileName]);

  const {
    filteredEvents,
    chartFilteredEvents,
    analytics,
    chartAnalytics,
    filteredFavoriteArtistCounts,
    filteredArtistTotals,
    favoriteAttendanceData
  } = useDashboardAnalytics({
    eventsData,
    favoriteArtistsData,
    userProfileData,
    dateRange,
    filterByFavorites,
    artistsViewLimit
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setUserId(parseUserInput(inputValue));
  };

  const cycleArtistsView = (total: number) => {
    if (artistsViewLimit === 10) setArtistsViewLimit(50);
    else if (artistsViewLimit === 50) setArtistsViewLimit(100);
    else if (artistsViewLimit === 100) setArtistsViewLimit(total);
    else setArtistsViewLimit(10);
  };

  const cycleVenuesView = (total: number) => {
    if (venuesViewLimit === 10) setVenuesViewLimit(50);
    else if (venuesViewLimit === 50) setVenuesViewLimit(100);
    else if (venuesViewLimit === 100) setVenuesViewLimit(total);
    else setVenuesViewLimit(10);
  };

  const getArtistsViewLabel = (total: number) => {
    if (artistsViewLimit === 10) return t('Show Top 50', '上位50件を表示');
    if (artistsViewLimit === 50) return t('Show Top 100', '上位100件を表示');
    if (artistsViewLimit === 100) return t(`Show All (${formatDashboardNumber(total, localeTag)})`, `すべて表示（${formatDashboardNumber(total, localeTag)}）`);
    return t('Show Top 10', '上位10件を表示');
  };

  const getVenuesViewLabel = (total: number) => {
    if (venuesViewLimit === 10) return t('Show Top 50', '上位50件を表示');
    if (venuesViewLimit === 50) return t('Show Top 100', '上位100件を表示');
    if (venuesViewLimit === 100) return t(`Show All (${formatDashboardNumber(total, localeTag)})`, `すべて表示（${formatDashboardNumber(total, localeTag)}）`);
    return t('Show Top 10', '上位10件を表示');
  };

  const exportEventsListAsPNG = async () => {
    if (!eventsListRef.current) return;

    try {
      const dataUrl = await domToPng(eventsListRef.current, {
        scale: 2,
        backgroundColor: token.var('colors.bg.default')
      });

      const link = document.createElement('a');
      link.download = `${t('events', 'イベント一覧')}-${userId}-${new Date().toISOString().split('T')[0]}.png`;
      link.href = dataUrl;
      link.click();
    } catch (exportError) {
      console.error('Failed to export PNG:', exportError);
    }
  };

  const [activePreset, setActivePreset] = useState<string | null>('thisYear');

  const setPresetRange = useCallback((preset: string) => {
    const now = new Date();
    const currentYear = now.getFullYear();

    let newRange;
    switch (preset) {
      case 'thisYear':
        newRange = { startDate: new Date(currentYear, 0, 1), endDate: now };
        break;
      case 'last30Days':
        newRange = { startDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), endDate: now };
        break;
      case 'last6Months':
        newRange = { startDate: new Date(now.getFullYear(), now.getMonth() - 6, now.getDate()), endDate: now };
        break;
      case 'lastYear':
        newRange = { startDate: new Date(currentYear - 1, 0, 1), endDate: new Date(currentYear - 1, 11, 31) };
        break;
      case 'last2Years':
        newRange = { startDate: new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()), endDate: now };
        break;
      case 'last3Years':
        newRange = { startDate: new Date(now.getFullYear() - 3, now.getMonth(), now.getDate()), endDate: now };
        break;
      case 'allTime':
        newRange = { startDate: null, endDate: now };
        break;
      default:
        if (!preset.startsWith('year-')) return;
        newRange = { startDate: new Date(Number(preset.slice(5)), 0, 1), endDate: new Date(Number(preset.slice(5)), 11, 31) };
    }

    debouncedSetDateRange(newRange);
    setActivePreset(preset);
  }, [debouncedSetDateRange]);

  const posterData = useMemo<PosterData | null>(() => {
    if (!analytics || !chartAnalytics || !userId) return null;
    const eventDates = chartFilteredEvents.map(event => event.date.slice(0, 10)).sort();
    const today = formatDate(new Date());
    const best = [...favoriteAttendanceData].sort((a, b) => b.pct - a.pct)[0];
    const rangeStart = dateRange.startDate ? formatDate(dateRange.startDate) : eventDates[0] ?? today;
    const rangeEnd = dateRange.endDate ? [formatDate(dateRange.endDate), today].sort()[0] : today;
    const weekendKey = (time: number) => {
      const date = new Date(time);
      if (date.getDay() === 0) date.setDate(date.getDate() - 1);
      return formatDate(date);
    };
    const allWeekends = new Set<string>();
    for (let time = new Date(`${rangeStart}T00:00:00`).getTime(); time <= new Date(`${rangeEnd}T00:00:00`).getTime(); time += 86400000) {
      const day = new Date(time).getDay();
      if (day === 0 || day === 6) allWeekends.add(weekendKey(time));
    }
    const weekendsOut = new Set(eventDates.filter(date => [0, 6].includes(new Date(`${date}T00:00:00`).getDay())).map(date => weekendKey(new Date(`${date}T00:00:00`).getTime())));
    const totalDays = Math.round((new Date(`${rangeEnd}T00:00:00`).getTime() - new Date(`${rangeStart}T00:00:00`).getTime()) / 86400000) + 1;
    const shareUrl = new URL('/eventernote-matome', window.location.origin);
    shareUrl.searchParams.set('user', userId);
    shareUrl.searchParams.set('lang', locale);
    return {
      name: profileName || recentUsers.find(user => user.id === userId)?.name || userId,
      userId,
      period: dateRange.startDate
        ? `${formatDashboardDate(dateRange.startDate, localeTag)} ${t('to', '〜')} ${dateRange.endDate ? formatDashboardDate(dateRange.endDate, localeTag) : t('today', '今日')}`
        : t('All time', '全期間'),
      rangeStart,
      rangeEnd,
      favoritesOnly: filterByFavorites,
      eventDates,
      totalEvents: analytics.totalEvents,
      daysOut: analytics.uniqueDays,
      totalDays,
      venues: analytics.uniqueVenues,
      artists: analytics.uniqueArtists,
      weekendShare: analytics.weekendStats.weekendEventPercentage,
      weekendsOut: [weekendsOut.size, allWeekends.size],
      multiEventDays: analytics.multiEventDayStats.daysWithMultipleEvents,
      maxDay: { count: analytics.multiEventDayStats.maxEventsInDay, date: analytics.multiEventDayStats.maxEventsInDayDate },
      streak: {
        days: analytics.streaks.daily.longestStreak,
        start: analytics.streaks.daily.longestStreakStartDate,
        end: analytics.streaks.daily.longestStreakEndDate
      },
      weeklyStreak: analytics.streaks.weekly.longestStreak,
      busiestMonth: analytics.busiestMonth ?? null,
      topArtists: analytics.topArtists.slice(0, 8),
      topVenues: analytics.topVenues.slice(0, 3).map(([name, events]) => [name, events.length] as [string, number]),
      favoriteBest: best && best.total >= 3 ? { name: best.name, pct: best.pct } : null,
      url: shareUrl.toString()
    };
  }, [analytics, chartAnalytics, chartFilteredEvents, favoriteAttendanceData, profileName, recentUsers, userId, dateRange, filterByFavorites, locale, localeTag, t]);

  const resetView = () => {
    setUserId(null);
    setActivePreset('thisYear');
    setFilterByFavorites(false);
    setArtistsViewLimit(10);
    setVenuesViewLimit(10);
  };

  const refreshFromEventernote = async () => {
    const params = new URLSearchParams({ refresh: '1' });
    if (dateRangeKey.start) params.set('startDate', dateRangeKey.start);
    if (dateRangeKey.end) params.set('endDate', dateRangeKey.end);
    setRefreshing(true);
    try {
      const fresh = await fetchJson<DashboardEventsResponse>(`/api/events/user/${encodeURIComponent(userId!)}?${params}`, t('Could not reload events', 'イベントを再読み込みできませんでした'));
      queryClient.setQueryData(['events', userId, dateRangeKey], fresh);
    } catch {
      await queryClient.invalidateQueries({ queryKey: ['events', userId, dateRangeKey] });
    } finally {
      setRefreshing(false);
    }
  };

  const openUser = (id: string) => {
    setPeopleTab(null);
    setFilterByFavorites(false);
    setArtistsViewLimit(10);
    setVenuesViewLimit(10);
    setUserId(id);
    window.scrollTo({ top: 0 });
  };

  if (!userId) {
    return (
      <DashboardUserEntry
        inputValue={inputValue}
        recentUsers={recentUsers}
        onInputValueChange={setInputValue}
        onSelectUser={setUserId}
        onSubmit={handleSubmit}
      />
    );
  }

  const rangeLabel = dateRange.startDate
    ? `${formatDashboardDate(dateRange.startDate, localeTag)} ${t('to', '〜')} ${dateRange.endDate ? formatDashboardDate(dateRange.endDate, localeTag) : t('today', '今日')}`
    : t('all time', '全期間');

  return (
    <Box bg="bg.default" colorPalette="blue" minH="100vh" position="relative" overflowX="clip" px={{ base: '4', md: '8' }} pb={{ base: '10', md: '16' }}>
      <DashboardHeader
        view={view || 'report'}
        onViewChange={changeView}
        userId={userId}
        colorMode={colorMode}
        userProfile={userProfileData?.data}
        attendedCount={view === 'report' && analytics ? chartFilteredEvents.length : undefined}
        favoritesOnly={filterByFavorites}
        showSections={view === 'report' && !!analytics}
        onOpenReceipt={() => setReceiptOpen(true)}
        onOpenCompare={() => setCompareOpen(true)}
        onRefresh={refreshFromEventernote}
        refreshing={refreshing}
        recentUsers={recentUsers}
        onSelectUser={openUser}
        onForgetUser={forgetUser}
        onOpenPeople={setPeopleTab}
        onExportStats={() => setShareOpen(true)}
        onToggleColorMode={() => setColorMode?.(colorMode === 'dark' ? 'light' : 'dark')}
        onChangeUser={resetView}
        filters={
          <FilterControls
            dateRange={dateRange}
            activePreset={activePreset}
            filterByFavorites={filterByFavorites}
            favoriteArtists={favoriteArtistsData?.data}
            favoritesFailed={favoritesFailed}
            onPresetChange={setPresetRange}
            onDateRangeChange={debouncedSetDateRange}
            onFilterByFavoritesChange={setFilterByFavorites}
            onActivePresetChange={setActivePreset}
          />
        }
      />

      <VStack as="main" gap={{ base: '10', md: '14' }} alignItems="stretch" maxW="1400px" mx="auto" pt="6">
        {view === 'upcoming' ? <UpcomingSchedule key={userId} userId={userId} recentUsers={recentUsers} /> : (
          <DashboardReportContent
            userId={userId}
            recentUsers={recentUsers}
            dateRange={dateRange}
            dateRangeKey={dateRangeKey}
            filterByFavorites={filterByFavorites}
            onFilterByFavoritesChange={setFilterByFavorites}
            onSetPresetRange={setPresetRange}
            onResetView={resetView}
            isFetching={isFetching}
            isLoading={isLoading}
            isError={isError}
            error={error}
            isProfileLoading={isProfileLoading}
            isProfileFetching={isProfileFetching}
            profileError={profileError}
            eventsData={eventsData}
            loadingProgress={loadingProgress}
            onRetryEvents={() => { refetchEvents(); }}
            onRetryProfile={() => { refetchProfile(); }}
            analytics={analytics}
            chartAnalytics={chartAnalytics}
            filteredEvents={filteredEvents}
            chartFilteredEvents={chartFilteredEvents}
            favoriteAttendanceData={favoriteAttendanceData}
            filteredFavoriteArtistCounts={filteredFavoriteArtistCounts}
            filteredArtistTotals={filteredArtistTotals}
            userProfileData={userProfileData}
            artistsViewLimit={artistsViewLimit}
            venuesViewLimit={venuesViewLimit}
            onCycleArtistsView={cycleArtistsView}
            onCycleVenuesView={cycleVenuesView}
            getArtistsViewLabel={getArtistsViewLabel}
            getVenuesViewLabel={getVenuesViewLabel}
            onExportPNG={exportEventsListAsPNG}
            eventsListRef={eventsListRef}
          />
        )}
      </VStack>

      <ShareImageDrawer open={shareOpen} onOpenChange={setShareOpen} data={posterData} />

      <CompareDrawer
        open={compareOpen}
        onOpenChange={setCompareOpen}
        userId={userId}
        userLabel={profileName || userId}
        events={filteredEvents}
        range={dateRangeKey}
        rangeLabel={rangeLabel}
        recentUsers={recentUsers}
        onOpenUser={(id) => { setCompareOpen(false); openUser(id); }}
      />

      <PeopleDrawer
        open={peopleTab !== null}
        tab={peopleTab || 'following'}
        userId={userId}
        expected={userProfileData?.data ? { following: userProfileData.data.following, followers: userProfileData.data.followers } : undefined}
        onTabChange={setPeopleTab}
        onOpenChange={(open) => !open && setPeopleTab(null)}
        onSelect={openUser}
      />

      <ReceiptPanel
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        userId={userId}
        cardholder={userProfileData?.data?.displayName || userProfileData?.data?.username || userId}
        dashboardRange={dateRange}
        favoriteArtists={favoriteArtistsData?.data?.map(a => a.name) || []}
      />
    </Box>
  );
}
