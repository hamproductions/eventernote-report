import { css } from 'styled-system/css';
import type { StreakStats } from '~/shared/types/stats';
import { formatDashboardDate, formatDashboardMonth, formatDashboardNumber, formatDashboardWeekday, type DashboardLocaleTag } from './formatting';

export type StatValue = string | number | null | undefined;

export interface StatItem {
  id: string;
  label: string;
  help?: string;
  accessor: (analytics: any) => StatValue;
  secondaryAccessor?: (analytics: any) => StatValue;
  secondaryLabel?: string;
  format?: 'number' | 'percentage' | 'date' | 'text';
}

export interface StatSection {
  title: string;
  columns: string;
  stats: StatItem[];
}

type Translate = (english: string, japanese: string) => string;

const columns = css({
  gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))', lg: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }
});

export function createStatSections(t: Translate, localeTag: DashboardLocaleTag): StatSection[] {
  const n = (value: number) => formatDashboardNumber(value, localeTag);
  const pct = (value: number) => `${formatDashboardNumber(value, localeTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
  const date = (value: string, withYear = true) => formatDashboardDate(value, localeTag, withYear ? undefined : { month: 'short', day: 'numeric' });

  const since = ({ isActive, currentStreakStartDate, mayStartEarlier }: StreakStats['daily']) => {
    if (!isActive || !currentStreakStartDate) return null;
    const day = date(currentStreakStartDate, false);
    return mayStartEarlier ? t(`Since ${day} or earlier`, `${day}以前から`) : t(`Since ${day}`, `${day}から`);
  };

  return [
    {
      title: t('Summary', '概要'),
      columns,
      stats: [
        {
          id: 'totalEvents',
          label: t('Total Events', 'イベント数'),
          help: t('Attended events in the selected range. Upcoming registrations are excluded.', '選択した期間に参加したイベント数です。今後の参加予定は含みません。'),
          accessor: (a) => a.totalEvents,
          format: 'number'
        },
        {
          id: 'uniqueVenues',
          label: t('Unique Venues', '会場数'),
          help: t('Different venues you went to. Each venue counts once however often you went.', '訪れた会場の数です。同じ会場は何度訪れても1か所として数えます。'),
          accessor: (a) => a.uniqueVenues,
          format: 'number'
        },
        {
          id: 'uniqueArtists',
          label: t('Unique Artists', 'アーティスト数'),
          help: t('Different performers listed on your events. Appearances count every performer on every event.', '参加したイベントに出演したアーティストの数です。出演回数はイベントごとの出演者をすべて数えます。'),
          accessor: (a) => a.uniqueArtists,
          secondaryAccessor: (a) => `${n(a.totalArtistAppearances)} ${t('appearances', '出演回数')}`,
          format: 'number'
        },
        {
          id: 'eventsWithoutFavorites',
          label: t('Events Without Favorites', 'お気に入り不出演のイベント'),
          help: t('Share of events where none of the favorite artists on your Eventernote profile performed.', 'Eventernoteのお気に入りアーティストが誰も出演しなかったイベントの割合です。'),
          accessor: (a) => a.eventsWithoutFavoritesPercentage !== undefined ? pct(a.eventsWithoutFavoritesPercentage) : t('N/A', '—'),
          secondaryAccessor: (a) => a.eventsWithoutFavorites !== undefined ? `${n(a.eventsWithoutFavorites)} / ${n(a.allEventsCount ?? a.totalEvents)}` : null,
          format: 'text'
        }
      ]
    },
    {
      title: t('Activity', '参加状況'),
      columns,
      stats: [
        {
          id: 'avgEventsPerMonth',
          label: t('Average Events / Month', '月あたりの平均イベント数'),
          help: t('Events divided by the months in which you attended at least one event. Months with no events are not counted.', '参加した月のイベント数を月数で割った値です。参加がなかった月は含みません。'),
          accessor: (a) => formatDashboardNumber(Number(a.avgEventsPerMonth), localeTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
          format: 'number'
        },
        {
          id: 'daysActive',
          label: t('Days Active', '参加日率'),
          help: t('Days with at least one event, out of all days from your first to your last event in this range.', 'この期間の最初の参加日から最後の参加日までのうち、イベントに参加した日の割合です。'),
          accessor: (a) => `${formatDashboardNumber(Number(a.daysSpentPercentage), localeTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
          secondaryAccessor: (a) => `${n(a.uniqueDays)} / ${n(a.totalDaysInRange)}`,
          format: 'text'
        },
        {
          id: 'mostActiveDay',
          label: t('Most Active Day', '最多参加曜日'),
          help: t('Weekday with the most events.', '参加したイベントが最も多い曜日です。'),
          accessor: (a) => formatDashboardWeekday(a.topDayOfWeek?.[0] ?? '', localeTag),
          secondaryAccessor: (a) => `${n(a.topDayOfWeek?.[1] || 0)} ${t('events', 'イベント')}`,
          format: 'text'
        },
        {
          id: 'busiestMonth',
          label: t('Busiest Month', '最多参加月'),
          help: t('Calendar month with the most events.', '参加したイベントが最も多い月です。'),
          accessor: (a) => a.busiestMonth?.[0] ? formatDashboardMonth(a.busiestMonth[0], localeTag) : null,
          secondaryAccessor: (a) => `${n(a.busiestMonth?.[1] || 0)} ${t('events', 'イベント')}`,
          format: 'text'
        },
        {
          id: 'weekendActive',
          label: t('Weekend Active', '週末の参加日'),
          help: t('Weekends (Sat + Sun) with at least one event, out of all weekends from your first to your last event.', '最初の参加日から最後の参加日までの週末のうち、イベントに参加した週末の割合です。'),
          accessor: (a) => pct(a.weekendStats.weekendPercentage),
          secondaryAccessor: (a) => `${n(a.weekendStats.weekendsWithEvents)} / ${n(a.weekendStats.totalWeekends)}`,
          format: 'text'
        },
        {
          id: 'weekendEvents',
          label: t('Weekend Events', '週末のイベント'),
          help: t('Share of your events held on a Saturday or Sunday.', '土曜または日曜に開催されたイベントの割合です。'),
          accessor: (a) => pct(a.weekendStats.weekendEventPercentage),
          secondaryAccessor: (a) => `${n(a.weekendStats.weekendEventCount)} / ${n(a.totalEvents)}`,
          format: 'text'
        },
        {
          id: 'weekdayEvents',
          label: t('Weekday Events', '平日のイベント'),
          help: t('Share of your events held Monday to Friday.', '月曜から金曜に開催されたイベントの割合です。'),
          accessor: (a) => pct(a.weekendStats.weekdayEventPercentage),
          secondaryAccessor: (a) => `${n(a.weekendStats.weekdayEventCount)} / ${n(a.totalEvents)}`,
          format: 'text'
        }
      ]
    },
    {
      title: t('Multi-Event Days', '複数イベントに参加した日'),
      columns,
      stats: [
        {
          id: 'multiEventDays',
          label: t('Multi-Event Days', '複数イベントの日'),
          help: t('Days with two or more events, out of days with any event.', '参加した日のうち、2件以上のイベントがあった日の割合です。'),
          accessor: (a) => pct(a.multiEventDayStats.daysWithMultipleEventsPercentage),
          secondaryAccessor: (a) => `${n(a.multiEventDayStats.daysWithMultipleEvents)} / ${n(a.multiEventDayStats.totalDaysWithEvents)}`,
          format: 'text'
        },
        {
          id: 'multiVenueDays',
          label: t('Multi-Venue Days', '複数会場の日'),
          help: t('Days you went to two or more different venues, out of days with any event.', '参加した日のうち、2か所以上の会場を訪れた日の割合です。'),
          accessor: (a) => pct(a.multiEventDayStats.daysWithMultipleVenuesPercentage),
          secondaryAccessor: (a) => `${n(a.multiEventDayStats.daysWithMultipleVenues)} / ${n(a.multiEventDayStats.totalDaysWithEvents)}`,
          format: 'text'
        },
        {
          id: 'maxEventsInDay',
          label: t('Max Events / Day', '1日の最多イベント数'),
          help: t('Most events on a single day, and when.', '1日に参加したイベント数の最多記録と日付です。'),
          accessor: (a) => a.multiEventDayStats.maxEventsInDay,
          secondaryAccessor: (a) => a.multiEventDayStats.maxEventsInDayDate ? date(a.multiEventDayStats.maxEventsInDayDate) : null,
          format: 'number'
        },
        {
          id: 'maxVenuesInDay',
          label: t('Max Venues / Day', '1日の最多会場数'),
          help: t('Most different venues on a single day, and when.', '1日に訪れた会場数の最多記録と日付です。'),
          accessor: (a) => a.multiEventDayStats.maxVenuesInDay,
          secondaryAccessor: (a) => a.multiEventDayStats.maxVenuesInDayDate ? date(a.multiEventDayStats.maxVenuesInDayDate) : null,
          format: 'number'
        }
      ]
    },
    {
      title: t('Streaks', '連続記録'),
      columns,
      stats: [
        {
          id: 'currentDailyStreak',
          label: t('Current Daily', '現在の連続参加日数'),
          help: t('Consecutive days with an event, ending today or yesterday. 0 if the run has ended. Only events in the selected range count.', '今日または昨日まで続いた連続参加日数です。途切れている場合は0です。選択した期間のイベントだけを数えます。'),
          accessor: (a) => a.streaks.daily.currentStreak,
          secondaryAccessor: (a) => since(a.streaks.daily),
          format: 'number'
        },
        {
          id: 'currentWeeklyStreak',
          label: t('Current Weekly', '現在の連続参加週数'),
          help: t('Consecutive weeks (Monday to Sunday) with an event, ending this week or last week. Only events in the selected range count.', '今週または先週まで続いた連続参加週数です。週は月曜から日曜までです。選択した期間のイベントだけを数えます。'),
          accessor: (a) => a.streaks.weekly.currentStreak,
          secondaryAccessor: (a) => since(a.streaks.weekly),
          format: 'number'
        },
        {
          id: 'longestDailyStreak',
          label: t('Longest Daily', '最長の連続参加日数'),
          help: t('Longest run of consecutive days with an event in this range.', 'この期間で最も長く続いた連続参加日数です。'),
          accessor: (a) => a.streaks.daily.longestStreak,
          secondaryAccessor: (a) => a.streaks.daily.longestStreakStartDate && a.streaks.daily.longestStreakEndDate ? `${date(a.streaks.daily.longestStreakStartDate)} - ${date(a.streaks.daily.longestStreakEndDate)}` : null,
          format: 'number'
        },
        {
          id: 'longestWeeklyStreak',
          label: t('Longest Weekly', '最長の連続参加週数'),
          help: t('Longest run of consecutive weeks with at least one event in this range.', 'この期間で最も長く続いた連続参加週数です。'),
          accessor: (a) => a.streaks.weekly.longestStreak,
          secondaryAccessor: (a) => a.streaks.weekly.longestStreakStartDate && a.streaks.weekly.longestStreakEndDate ? `${date(a.streaks.weekly.longestStreakStartDate)} - ${date(a.streaks.weekly.longestStreakEndDate)}` : null,
          format: 'number'
        }
      ]
    }
  ];
}

export const STAT_SECTIONS = createStatSections((english) => english, 'en-US');

export function getStreakUnit(value: number, unit: 'day' | 'week', t: Translate = (english) => english): string {
  if (unit === 'day') return t(value === 1 ? 'day' : 'days', value === 1 ? '日' : '日');
  return t(value === 1 ? 'week' : 'weeks', value === 1 ? '週' : '週');
}
