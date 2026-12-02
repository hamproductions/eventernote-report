import { useMemo } from 'react';
import { calculateComprehensiveAnalytics, calculateChartAnalytics } from '../../server/utils/calculations';
import type { EnhancedEvent, DateRange } from '~/shared/types/event';
import type { RecentUser } from '~/contexts/ReportContext';
import { formatDate } from '~/shared/utils/dateUtils';

export interface DashboardEventsResponse {
  success: boolean;
  data: {
    events: EnhancedEvent[];
    totalCount: number;
    cached: boolean;
  };
}

export interface DashboardFavoriteArtist {
  name: string;
  href: string;
}

export interface DashboardFavoriteArtistsResponse {
  success: boolean;
  data: DashboardFavoriteArtist[];
}

export interface DashboardArtistAttendance {
  name: string;
  href: string;
  userCount: number;
  totalEvents: number;
  percentage: number;
  eventDates: string[];
}

export interface DashboardUserProfileResponse {
  success: boolean;
  data: {
    username: string;
    displayName: string;
    following: number;
    followers: number;
    totalEvents: number;
    artistAttendance: DashboardArtistAttendance[];
  };
}

interface UseDashboardAnalyticsArgs {
  eventsData?: DashboardEventsResponse;
  favoriteArtistsData?: DashboardFavoriteArtistsResponse;
  userProfileData?: DashboardUserProfileResponse;
  dateRange: DateRange;
  filterByFavorites: boolean;
  artistsViewLimit: number;
}

export function useDashboardAnalytics({
  eventsData,
  favoriteArtistsData,
  userProfileData,
  dateRange,
  filterByFavorites,
  artistsViewLimit
}: UseDashboardAnalyticsArgs) {
  const filteredEvents = useMemo(() => {
    if (!eventsData?.data?.events) return [];

    const now = new Date();

    return eventsData.data.events
      .map(event => ({
        ...event,
        parsedDate: new Date(`${event.date.slice(0, 10)}T00:00:00`)
      }))
      .filter(event => {
        const eventDate = event.date.slice(0, 10);

        if (eventDate > formatDate(now)) return false;
        if (dateRange.startDate && eventDate < formatDate(dateRange.startDate)) return false;
        if (dateRange.endDate && eventDate > formatDate(dateRange.endDate)) return false;

        return true;
      });
  }, [eventsData, dateRange]);

  const chartFilteredEvents = useMemo(() => {
    if (!filteredEvents.length) return [];

    const favoriteArtistNames = favoriteArtistsData?.data?.map(a => a.name) || [];

    if (!filterByFavorites || favoriteArtistNames.length === 0) {
      return filteredEvents;
    }

    const favoriteSet = new Set(favoriteArtistNames);
    return filteredEvents
      .filter(event => event.artists?.some(artist => favoriteSet.has(artist)))
      .map(event => ({ ...event, artists: event.artists.filter(artist => favoriteSet.has(artist)) }));
  }, [filteredEvents, filterByFavorites, favoriteArtistsData]);

  const analytics = useMemo(() => {
    if (!chartFilteredEvents.length) return null;

    const comprehensiveAnalytics = calculateComprehensiveAnalytics(chartFilteredEvents);
    const favoriteArtistNames = favoriteArtistsData?.data?.map(a => a.name) || [];
    const eventsWithoutFavorites = favoriteArtistNames.length > 0
      ? filteredEvents.filter(event => {
          const hasFavoriteArtist = event.artists?.some(artist => favoriteArtistNames.includes(artist));
          return !hasFavoriteArtist;
        }).length
      : 0;
    const eventsWithoutFavoritesPercentage = favoriteArtistNames.length > 0
      ? (eventsWithoutFavorites / filteredEvents.length) * 100
      : 0;

    return {
      totalEvents: comprehensiveAnalytics.basic.totalEvents,
      uniqueVenues: comprehensiveAnalytics.basic.uniqueVenues,
      uniqueArtists: comprehensiveAnalytics.basic.uniqueArtists,
      totalArtistAppearances: comprehensiveAnalytics.basic.totalArtistAppearances,
      dateRange: comprehensiveAnalytics.basic.dateRange,
      eventsWithoutFavorites,
      eventsWithoutFavoritesPercentage,
      allEventsCount: filteredEvents.length,
      avgEventsPerMonth: comprehensiveAnalytics.temporal.avgEventsPerMonth,
      topDayOfWeek: comprehensiveAnalytics.temporal.topDayOfWeek,
      busiestMonth: comprehensiveAnalytics.temporal.busiestMonth,
      monthlyBreakdown: comprehensiveAnalytics.temporal.monthlyBreakdown,
      uniqueDays: comprehensiveAnalytics.activity.uniqueDays,
      totalDaysInRange: comprehensiveAnalytics.activity.totalDaysInRange,
      daysSpentPercentage: comprehensiveAnalytics.activity.daysSpentPercentage,
      yearsSinceFirst: comprehensiveAnalytics.activity.yearsSinceFirst,
      daysSinceFirst: comprehensiveAnalytics.activity.daysSinceFirst,
      weekendStats: comprehensiveAnalytics.activity.weekendStats,
      multiEventDayStats: comprehensiveAnalytics.activity.multiEventDayStats,
      streaks: {
        daily: {
          currentStreak: comprehensiveAnalytics.streaks.daily.currentStreak,
          longestStreak: comprehensiveAnalytics.streaks.daily.longestStreak,
          currentStreakStartDate: comprehensiveAnalytics.streaks.daily.currentStreakStartDate?.toISOString() || null,
          currentStreakEndDate: comprehensiveAnalytics.streaks.daily.currentStreakEndDate?.toISOString() || null,
          longestStreakStartDate: comprehensiveAnalytics.streaks.daily.longestStreakStartDate?.toISOString() || null,
          longestStreakEndDate: comprehensiveAnalytics.streaks.daily.longestStreakEndDate?.toISOString() || null,
          isActive: comprehensiveAnalytics.streaks.daily.isActive
        },
        weekly: {
          currentStreak: comprehensiveAnalytics.streaks.weekly.currentStreak,
          longestStreak: comprehensiveAnalytics.streaks.weekly.longestStreak,
          currentStreakStartDate: comprehensiveAnalytics.streaks.weekly.currentStreakStartDate?.toISOString() || null,
          currentStreakEndDate: comprehensiveAnalytics.streaks.weekly.currentStreakEndDate?.toISOString() || null,
          longestStreakStartDate: comprehensiveAnalytics.streaks.weekly.longestStreakStartDate?.toISOString() || null,
          longestStreakEndDate: comprehensiveAnalytics.streaks.weekly.longestStreakEndDate?.toISOString() || null,
          isActive: comprehensiveAnalytics.streaks.weekly.isActive
        }
      },
      topVenues: comprehensiveAnalytics.topLists.topVenues,
      topArtists: comprehensiveAnalytics.topLists.topArtists,
      recentEvents: comprehensiveAnalytics.topLists.recentEvents,
      mostAttendedArtist: comprehensiveAnalytics.topLists.topArtists[0],
      mostVisitedVenue: comprehensiveAnalytics.topLists.topVenues[0],
      artistMap: comprehensiveAnalytics.artistMap,
      venueMap: comprehensiveAnalytics.venueMap
    };
  }, [filteredEvents, chartFilteredEvents, favoriteArtistsData]);

  const chartAnalytics = useMemo(() => {
    if (!chartFilteredEvents.length) return null;

    const chartData = calculateChartAnalytics(chartFilteredEvents, artistsViewLimit);

    return {
      totalEvents: chartData.basic.totalEvents,
      uniqueVenues: chartData.basic.uniqueVenues,
      uniqueArtists: chartData.basic.uniqueArtists,
      totalArtistAppearances: chartData.basic.totalArtistAppearances,
      dateRange: chartData.basic.dateRange,
      avgEventsPerMonth: chartData.temporal.avgEventsPerMonth,
      topDayOfWeek: chartData.temporal.topDayOfWeek,
      busiestMonth: chartData.temporal.busiestMonth,
      monthlyBreakdown: chartData.temporal.monthlyBreakdown,
      topVenues: chartData.topLists.topVenues,
      topArtists: chartData.topLists.topArtists,
      recentEvents: chartData.topLists.recentEvents,
      artistMap: chartData.artistMap,
      venueMap: chartData.venueMap,
      cumulativeArtistData: chartData.cumulativeArtistData,
      displayedArtists: chartData.displayedArtists,
      dateEventMap: chartData.dateEventMap,
      radarStats: chartData.radarStats
    };
  }, [chartFilteredEvents, artistsViewLimit]);

  const filteredFavoriteArtistCounts = useMemo(() => {
    if (!chartFilteredEvents.length || !userProfileData?.data?.artistAttendance) return undefined;
    const favoriteNames = new Set(userProfileData.data.artistAttendance.map(a => a.name));
    const counts = new Map<string, number>();
    for (const event of chartFilteredEvents) {
      if (!event.artists) continue;
      for (const artist of event.artists) {
        if (favoriteNames.has(artist)) {
          counts.set(artist, (counts.get(artist) || 0) + 1);
        }
      }
    }
    return counts;
  }, [chartFilteredEvents, userProfileData]);

  const filteredArtistTotals = useMemo(() => {
    if (!userProfileData?.data?.artistAttendance) return undefined;
    const totals = new Map<string, number>();
    const startStr = dateRange.startDate ? formatDate(dateRange.startDate) : undefined;
    const today = formatDate(new Date());
    const endStr = dateRange.endDate ? [formatDate(dateRange.endDate), today].sort()[0] : today;
    for (const artist of userProfileData.data.artistAttendance) {
      if (!artist.eventDates?.length) continue;
      const count = artist.eventDates.filter(d => {
        if (startStr && d < startStr) return false;
        if (endStr && d > endStr) return false;
        return true;
      }).length;
      totals.set(artist.name, count);
    }
    return totals;
  }, [userProfileData, dateRange]);

  const favoriteAttendanceData = useMemo(() => {
    if (!filteredFavoriteArtistCounts || !filteredArtistTotals || !userProfileData?.data?.artistAttendance) return [];
    return userProfileData.data.artistAttendance.map(a => {
      const attended = filteredFavoriteArtistCounts.get(a.name) || 0;
      const total = filteredArtistTotals.get(a.name) || 0;
      const missed = total - attended;
      const pct = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;
      return { name: a.name, attended, total, missed, pct };
    }).filter(a => a.total > 0);
  }, [filteredFavoriteArtistCounts, filteredArtistTotals, userProfileData]);

  return {
    filteredEvents,
    chartFilteredEvents,
    analytics,
    chartAnalytics,
    filteredFavoriteArtistCounts,
    filteredArtistTotals,
    favoriteAttendanceData
  };
}
