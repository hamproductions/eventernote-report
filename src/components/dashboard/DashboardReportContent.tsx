import { Suspense } from 'react';
import { Box, VStack, HStack, Grid } from 'styled-system/jsx';
import * as Card from '~/components/ui/styled/card';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';
import { useLocale } from '~/contexts/LocaleContext';
import { lazyPart } from '~/shared/utils/lazyPart';
import { useOnline } from '~/hooks/useOnline';
import type { DateRange } from '~/shared/types/event';
import type { RecentUser } from '~/contexts/ReportContext';
import { Highlights } from './Highlights';
import { LoadingStatus } from './LoadingStatus';
import { ManualArtistAttendance } from './ManualArtistAttendance';
import { MonthlyBreakdown } from './MonthlyBreakdown';
import { RecentEventsList } from './RecentEventsList';
import { ReportSection } from './ReportSection';
import { StatsCards } from './StatsCards';
import { TopArtistsVenues } from './TopArtistsVenues';
import { useDashboardAnalytics, type DashboardEventsResponse, type DashboardUserProfileResponse } from './useDashboardAnalytics';
import { FavoriteArtistsAttendance } from './FavoriteArtistsAttendance';
import { DataNotes } from './DataNotes';
import { WhenNear } from './WhenNear';
import { formatDashboardNumber } from './formatting';

const ArtistAttendanceGrowth = lazyPart(() => import('./ArtistAttendanceGrowth').then(module => module.ArtistAttendanceGrowth));
const DistributionCharts = lazyPart(() => import('./DistributionCharts').then(module => module.DistributionCharts));
const EventHeatmap = lazyPart(() => import('./EventHeatmap').then(module => module.EventHeatmap));
const RadarChart = lazyPart(() => import('./RadarChart').then(module => module.RadarChart));
const ConnectionsSection = lazyPart(() => import('~/components/connections/ConnectionsSection').then(module => module.ConnectionsSection));
const PERFORMER_STATS = new Set(['uniqueArtists', 'eventsWithoutFavorites']);

type DashboardAnalytics = ReturnType<typeof useDashboardAnalytics>;

interface DashboardReportContentProps {
  userId: string;
  recentUsers: RecentUser[];
  dateRange: DateRange;
  dateRangeKey: { start: string | null; end: string | null };
  filterByFavorites: boolean;
  onFilterByFavoritesChange: (value: boolean) => void;
  onSetPresetRange: (preset: string) => void;
  onResetView: () => void;
  isFetching: boolean;
  outdated: boolean;
  performersPending: boolean;
  performersFailed: boolean;
  waitsForPerformers: boolean;
  onReread: () => void;
  rereading: boolean;
  isError: boolean;
  error?: Error | null;
  isProfileLoading: boolean;
  isProfileFetching: boolean;
  profileError?: Error | null;
  eventsData?: DashboardEventsResponse;
  loadingProgress?: { stage: string; loaded: number; total: number };
  onRetryEvents: () => void;
  onRetryProfile: () => void;
  analytics: DashboardAnalytics['analytics'];
  chartAnalytics: DashboardAnalytics['chartAnalytics'];
  filteredEvents: DashboardAnalytics['filteredEvents'];
  chartFilteredEvents: DashboardAnalytics['chartFilteredEvents'];
  favoriteAttendanceData: DashboardAnalytics['favoriteAttendanceData'];
  filteredFavoriteArtistCounts: DashboardAnalytics['filteredFavoriteArtistCounts'];
  filteredArtistTotals: DashboardAnalytics['filteredArtistTotals'];
  userProfileData?: DashboardUserProfileResponse;
  artistsViewLimit: number;
  venuesViewLimit: number;
  onCycleArtistsView: (total: number) => void;
  onCycleVenuesView: (total: number) => void;
  getArtistsViewLabel: (total: number) => string;
  getVenuesViewLabel: (total: number) => string;
  onExportPNG: () => Promise<void>;
  eventsListRef: { current: HTMLDivElement | null };
}

export function DashboardReportContent({
  userId,
  recentUsers,
  dateRange,
  dateRangeKey,
  filterByFavorites,
  onFilterByFavoritesChange,
  onSetPresetRange,
  onResetView,
  isFetching,
  outdated,
  performersPending,
  performersFailed,
  waitsForPerformers,
  onReread,
  rereading,
  isError,
  error,
  isProfileLoading,
  isProfileFetching,
  profileError,
  eventsData,
  loadingProgress,
  onRetryEvents,
  onRetryProfile,
  analytics,
  chartAnalytics,
  filteredEvents,
  chartFilteredEvents,
  favoriteAttendanceData,
  filteredFavoriteArtistCounts,
  filteredArtistTotals,
  userProfileData,
  artistsViewLimit,
  venuesViewLimit,
  onCycleArtistsView,
  onCycleVenuesView,
  getArtistsViewLabel,
  getVenuesViewLabel,
  onExportPNG,
  eventsListRef
}: DashboardReportContentProps) {
  const { t, localeTag } = useLocale();
  const number = (value: number) => formatDashboardNumber(value, localeTag);
  const withPerformers = !performersPending && !performersFailed;
  const profileName = userProfileData?.data?.displayName || userProfileData?.data?.username;

  const online = useOnline();
  const progressDetail = !online
    ? t("You are offline. Loading goes on by itself once you are back.", "オフラインです。接続が戻ると自動で続きを読み込みます。")
    : loadingProgress?.stage === 'details'
    ? t(`${number(loadingProgress.loaded)} of ${number(loadingProgress.total)} events checked`, `${number(loadingProgress.total)}件中${number(loadingProgress.loaded)}件を確認済み`)
    : t("Finding events in this date range", "この期間のイベントを検索中");
  const searching = eventsData?.data.searching ?? 0;
  const loadingLabel = !performersPending
    ? t("Loading your report", "レポートを読み込み中")
    : waitsForPerformers
      ? t("Reading who performed, to find your favorites", "お気に入りの出演を確認するため、出演者を読み込み中")
    : searching
      ? t(`${number(searching)} more ${searching === 1 ? 'event is' : 'events are'} missing from Eventernote's list. Looking for ${searching === 1 ? 'it' : 'them'}`, `Eventernoteの一覧から抜けているイベントがあと${number(searching)}件あります。探しています`)
      : t("Your totals are ready. Reading who performed", "合計はそろいました。出演者を読み込み中");
  const performersLoading = (
    <LoadingStatus label={t("Reading who performed", "出演者を読み込み中")} detail={progressDetail} loaded={loadingProgress?.loaded} total={loadingProgress?.total} />
  );

  return (
    <>
      {(isFetching || isProfileLoading || profileError || isError) && (
        <VStack gap="3" alignItems="stretch">
          {isFetching && (
            <LoadingStatus
              label={loadingLabel}
              detail={progressDetail}
              loaded={loadingProgress?.loaded}
              total={loadingProgress?.total}
            />
          )}
          {isProfileLoading && !isFetching && (
            <LoadingStatus label={t("Loading favorite attendance", "お気に入りアーティストの参加状況を読み込み中")} detail={t("Checking artist events for this date range", "この期間のイベントを確認しています")} />
          )}
          {isError && !isFetching && (
            <HStack gap="3" flexWrap="wrap" role="alert">
              <Text color="fg.error">{error?.message.includes('HTTP 404')
                ? t(`No Eventernote user called "${userId}". Check the ID, or pick another user from the name menu above.`, `Eventernoteに「${userId}」というユーザーはいません。IDを確認するか、上のメニューから別のユーザーを選んでください。`)
                : t("Events didn't load. Try again in a moment.", "イベントを読み込めませんでした。時間をおいて再試行してください。")}</Text>
              <Button size="sm" variant="outline" onClick={onRetryEvents}>{t("Try again", "再試行")}</Button>
            </HStack>
          )}
          {profileError && !isProfileFetching && !isError && (
            <HStack gap="3" flexWrap="wrap" role="alert">
              <Text color="fg.error">{t("Favorite attendance didn't load. Try again in a moment.", "お気に入りアーティストの参加状況を読み込めませんでした。時間をおいて再試行してください。")}</Text>
              <Button size="sm" variant="outline" onClick={onRetryProfile}>{t("Try again", "再試行")}</Button>
            </HStack>
          )}
        </VStack>
      )}

      {!isFetching && eventsData && (
        <DataNotes missing={eventsData.data.missing ?? 0} unverified={performersFailed ? 0 : eventsData.data.unverified ?? 0} performersFailed={performersFailed} busy={rereading} onRetry={performersFailed ? onRetryEvents : onReread} />
      )}

      {(!isFetching || performersPending) && !isError && !waitsForPerformers && eventsData && !chartFilteredEvents.length && (
        <Card.Root>
          <Card.Body>
            <VStack gap="4" alignItems="center" py="8">
              <Text size="lg" fontWeight="medium" color="fg.default">
                {filteredEvents.length
                  ? t("No events with favorite artists in this range", "この期間にお気に入りアーティストが出演するイベントはありません")
                  : t("No events in this range", "この期間にイベントはありません")}
              </Text>
              <Text size="sm" color="fg.muted" textAlign="center">
                {filteredEvents.length
                  ? t(`${number(filteredEvents.length)} events are hidden by Favorites only.`, `「お気に入りのみ」の設定により${number(filteredEvents.length)}件のイベントが非表示です。`)
                  : <>{t("Pick a wider range above, or check that", "期間を広げるか、ユーザーIDが正しいか確認してください:")} <b>{userId}</b></>}
              </Text>
              <HStack gap="3" flexWrap="wrap" justifyContent="center">
                {filteredEvents.length > 0 && <Button colorPalette="blue" onClick={() => onFilterByFavoritesChange(false)}>{t("Show all events", "すべてのイベントを表示")}</Button>}
                {!filteredEvents.length && <Button colorPalette="blue" onClick={() => onSetPresetRange('allTime')}>{t("Show all time", "全期間を表示")}</Button>}
                <Button variant="outline" colorPalette="gray" onClick={onResetView}>{t("Try another user", "別のユーザーを表示")}</Button>
              </HStack>
            </VStack>
          </Card.Body>
        </Card.Root>
      )}

      {analytics && (
        <Box position="relative" aria-busy={isFetching}>
          <VStack gap={{ base: '10', md: '14' }} alignItems="stretch" opacity={outdated ? 0.45 : 1} transition="opacity 0.2s" pointerEvents={outdated ? 'none' : 'auto'}>
            <ReportSection id="overview" title={t("Overview", "概要")} description={t("Totals, habits and highlights for the selected range", "選択した期間の合計、参加傾向、主な記録を表示します。") }>
              <Grid gridTemplateColumns={{ base: '1fr', lg: performersFailed ? '1fr' : '2fr 3fr' }} gap="6" alignItems="stretch">
                {withPerformers && chartAnalytics && (
                  <Box order={{ base: 1, lg: 0 }} display="grid">
                    <Suspense fallback={<Box minH="640px" />}><RadarChart radarStats={chartAnalytics.radarStats} /></Suspense>
                  </Box>
                )}
                {performersPending && (
                  <Card.Root display={{ base: 'none', lg: 'flex' }} minH="640px" alignItems="center" justifyContent="center">
                    <Text size="sm" color="fg.muted">{t("This chart appears once the performers are read.", "出演者の読み込みが終わると、ここにグラフが表示されます。")}</Text>
                  </Card.Root>
                )}
                <StatsCards analytics={analytics} pending={withPerformers ? undefined : PERFORMER_STATS} />
              </Grid>
              {chartAnalytics && (
                <Highlights
                  totalEvents={analytics.totalEvents}
                  uniqueVenues={analytics.uniqueVenues}
                  uniqueArtists={analytics.uniqueArtists}
                  totalArtistAppearances={analytics.totalArtistAppearances}
                  avgEventsPerMonth={parseFloat(String(analytics.avgEventsPerMonth))}
                  topDayOfWeek={analytics.topDayOfWeek ? { day: analytics.topDayOfWeek[0], count: analytics.topDayOfWeek[1] } : { day: "N/A", count: 0 }}
                  busiestMonth={analytics.busiestMonth ? { month: analytics.busiestMonth[0], count: analytics.busiestMonth[1] } : { month: "N/A", count: 0 }}
                  longestDailyStreak={analytics.streaks.daily.longestStreak}
                  longestWeeklyStreak={analytics.streaks.weekly.longestStreak}
                  maxEventsPerDay={analytics.multiEventDayStats.maxEventsInDay}
                  maxEventsPerDayDate={analytics.multiEventDayStats.maxEventsInDayDate || undefined}
                  weekendPercentage={analytics.weekendStats.weekendEventPercentage}
                  topArtist={withPerformers && analytics.mostAttendedArtist ? { name: analytics.mostAttendedArtist[0], count: analytics.mostAttendedArtist[1] } : undefined}
                  topVenue={analytics.mostVisitedVenue ? { name: analytics.mostVisitedVenue[0], count: analytics.mostVisitedVenue[1].length } : undefined}
                  favoriteAttendance={withPerformers && favoriteAttendanceData.length > 0 ? (() => {
                    const best = [...favoriteAttendanceData].sort((a, b) => b.pct - a.pct)[0];
                    return best ? { name: best.name, pct: best.pct } : undefined;
                  })() : undefined}
                  daysActivePercentage={parseFloat(analytics.daysSpentPercentage)}
                />
              )}
            </ReportSection>

            {chartAnalytics && (
              <ReportSection id="activity" title={t("Activity", "参加状況")} description={t("When you went: by day, by month, and how artist counts grew", "参加日・月ごとのイベント数と、アーティスト別の参加回数の推移を表示します。")}>
                <Grid gridTemplateColumns={{ base: '1fr', lg: '3fr 2fr' }} gap="6" alignItems="start">
                  <Suspense fallback={<Box minH="260px" />}><EventHeatmap dateEventMap={chartAnalytics.dateEventMap} /></Suspense>
                  <MonthlyBreakdown monthlyBreakdown={chartAnalytics.monthlyBreakdown} />
                </Grid>
                {withPerformers && (
                  <WhenNear minH="420px">
                    <ArtistAttendanceGrowth
                      cumulativeArtistData={chartAnalytics.cumulativeArtistData}
                      displayedArtists={chartAnalytics.displayedArtists}
                    />
                  </WhenNear>
                )}
              </ReportSection>
            )}

            <ReportSection id="artists" title={t("Artists & venues", "アーティスト・会場")} description={t("Who you saw most, where, and how many of a favorite's events you caught", "参加回数の多いアーティストや会場、お気に入りアーティストが出演するイベントへの参加状況を表示します。") }>
              {performersPending ? performersLoading : (
                <WhenNear minH="900px">
                  {withPerformers && <FavoriteArtistsAttendance artists={favoriteAttendanceData} failed={userProfileData?.data?.failedArtists ?? []} busy={isProfileFetching} onRetry={onRetryProfile} />}
                  <ManualArtistAttendance key={userId} userId={userId} dateRange={dateRange} />
                  {performersFailed && <Text size="sm" color="fg.muted">{t("Rankings appear once the performers are loaded.", "出演者を読み込むと、ランキングが表示されます。")}</Text>}
                  {withPerformers && chartAnalytics && (
                    <DistributionCharts topVenues={chartAnalytics.topVenues} topArtists={chartAnalytics.topArtists} totalEvents={chartAnalytics.totalEvents} />
                  )}
                  {withPerformers && chartAnalytics && (
                    <TopArtistsVenues
                      artistMap={chartAnalytics.artistMap}
                      venueMap={chartAnalytics.venueMap}
                      artistsViewLimit={artistsViewLimit}
                      venuesViewLimit={venuesViewLimit}
                      uniqueArtists={chartAnalytics.uniqueArtists}
                      uniqueVenues={chartAnalytics.uniqueVenues}
                      events={chartFilteredEvents}
                      artistAttendance={userProfileData?.data?.artistAttendance}
                      filteredArtistCounts={filteredFavoriteArtistCounts}
                      filteredArtistTotals={filteredArtistTotals}
                      onCycleArtistsView={onCycleArtistsView}
                      onCycleVenuesView={onCycleVenuesView}
                      getArtistsViewLabel={getArtistsViewLabel}
                      getVenuesViewLabel={getVenuesViewLabel}
                    />
                  )}
                </WhenNear>
              )}
            </ReportSection>

            <ReportSection id="connections" title={t("Connections", "共演アーティスト")} description={t("See which artists perform together. Compare with someone to find artists in both histories.", "一緒に出演することが多いアーティストを表示します。ほかの人と比べて、共通する出演者を確認できます。") }>
              {performersPending ? performersLoading : withPerformers && <WhenNear minH="560px"><ConnectionsSection key={userId} userId={userId} userLabel={profileName || userId} events={filteredEvents} range={dateRangeKey} recentUsers={recentUsers} /></WhenNear>}
            </ReportSection>

            {chartAnalytics && (
              <ReportSection id="events" title={t("Events", "イベント一覧")} description={filterByFavorites
                ? t("Every event with a favorite artist in this range. Search, filter by venue, artist or month, and open it on Eventernote.", "この期間のお気に入りアーティスト出演イベントです。会場・アーティスト・月で絞り込み、Eventernoteで詳細を開けます。")
                : t("Every event you attended in this range. Search, filter by venue, artist or month, and open it on Eventernote.", "この期間に参加したすべてのイベントです。会場・アーティスト・月で絞り込み、Eventernoteで詳細を開けます。")}>
                <WhenNear minH="900px">
                <RecentEventsList
                  key={`${userId}-${dateRangeKey.start}-${dateRangeKey.end}`}
                  events={chartFilteredEvents}
                  onExportPNG={onExportPNG}
                  eventsListRef={eventsListRef}
                />
                </WhenNear>
              </ReportSection>
            )}
          </VStack>
        </Box>
      )}
    </>
  );
}
