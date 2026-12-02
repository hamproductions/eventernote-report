import { Grid, Box } from "styled-system/jsx";
import * as Card from "~/components/ui/styled/card";
import { Text } from "~/components/ui/text";
import { InfoTip } from "./InfoTip";
import { useLocale } from "~/contexts/LocaleContext";
import { formatDashboardDate, formatDashboardMonth, formatDashboardNumber, formatDashboardWeekday } from "./formatting";

interface HighlightData {
  label: string;
  help?: string;
  value: string;
  sub?: string;
  color?: string;
}

interface HighlightsProps {
  totalEvents: number;
  uniqueVenues: number;
  uniqueArtists: number;
  totalArtistAppearances: number;
  avgEventsPerMonth: number;
  topDayOfWeek: { day: string; count: number };
  busiestMonth: { month: string; count: number };
  longestDailyStreak: number;
  longestWeeklyStreak: number;
  maxEventsPerDay: number;
  maxEventsPerDayDate?: string;
  weekendPercentage: number;
  topArtist?: { name: string; count: number };
  topVenue?: { name: string; count: number };
  favoriteAttendance?: { name: string; pct: number };
  daysActivePercentage: number;
}

function getPersonality(weekendEventPct: number, avgPerMonth: number, maxPerDay: number, t: (english: string, japanese: string) => string): { title: string; desc: string } {
  if (maxPerDay >= 10) return { title: t("Event Machine", "1日の参加数が多い"), desc: t("10 or more events on a single day.", "1日に10件以上のイベントに参加しています。") };
  if (avgPerMonth >= 20) return { title: t("Full-Time Fan", "月の参加数が多い"), desc: t("20 or more events a month on average.", "月平均20件以上のイベントに参加しています。") };
  if (weekendEventPct >= 80) return { title: t("Weekend Warrior", "週末中心"), desc: t("80% or more of your events were on weekends.", "参加イベントの80％以上が週末です。") };
  if (weekendEventPct <= 30) return { title: t("Weekday Regular", "平日中心"), desc: t("Most of your events were on weekdays.", "参加イベントの多くが平日です。") };
  if (avgPerMonth >= 10) return { title: t("Dedicated Fan", "参加頻度が高い"), desc: t("10 or more events a month on average.", "月平均10件以上のイベントに参加しています。") };
  return { title: t("Balanced Explorer", "バランス型"), desc: t("A mix of weekday and weekend events.", "平日と週末の両方に参加しています。") };
}

export function Highlights({
  avgEventsPerMonth,
  topDayOfWeek,
  busiestMonth,
  longestDailyStreak,
  longestWeeklyStreak,
  maxEventsPerDay,
  maxEventsPerDayDate,
  weekendPercentage,
  topArtist,
  topVenue,
  favoriteAttendance,
  daysActivePercentage,
}: HighlightsProps) {
  const { t, localeTag } = useLocale();
  const number = (value: number) => formatDashboardNumber(value, localeTag);
  const percent = (value: number) => formatDashboardNumber(value, localeTag, { maximumFractionDigits: 1 });
  const personality = getPersonality(weekendPercentage, avgEventsPerMonth, maxEventsPerDay, t);

  const highlights = ([
    {
      label: t("Your eventing style", "参加スタイル"),
      value: personality.title,
      sub: personality.desc,
      help: t("Based on your event count per day, average monthly events, and share of weekend events.", "1日のイベント数、月平均の参加数、週末の参加割合から判定しています。"),
    },
    topArtist ? {
      label: t("Most seen artist", "最多出演アーティスト"),
      value: topArtist.name,
      sub: `${number(topArtist.count)} ${t("events together", "イベントに出演")}`,
      help: t("Performer listed on the most of your events in this range.", "この期間に参加したイベントへの出演回数が最も多いアーティストです。"),
    } : null,
    favoriteAttendance ? {
      label: t("Highest attendance rate", "参加率が最も高いアーティスト"),
      value: favoriteAttendance.name,
      sub: `${percent(favoriteAttendance.pct)}% ${t("attendance rate", "参加率")}`,
      help: t("Share of this artist's events in the range that you attended, up to today.", "今日までに開催されたこの期間のイベントのうち、参加した割合です。"),
    } : null,
    topVenue ? {
      label: t("Most visited venue", "最多訪問会場"),
      value: topVenue.name,
      sub: `${number(topVenue.count)} ${t("visits", "回")}`,
      help: t("Venue you went to most often in this range.", "この期間に最も多く訪れた会場です。"),
    } : null,
    {
      label: t("Longest streak", "最長の連続参加"),
      value: `${number(longestDailyStreak)} ${t("days", "日")}`,
      sub: longestWeeklyStreak > 1 ? `${number(longestWeeklyStreak)} ${t("consecutive weeks", "週連続")}` : undefined,
      help: t("Longest consecutive days with at least one event. The second line shows consecutive weeks (Monday to Sunday).", "イベントに参加した最長の連続日数です。2行目には月曜から日曜までの連続週数を表示します。"),
    },
    maxEventsPerDay >= 2 ? {
      label: t("Personal record", "最多参加記録"),
      value: t(`${number(maxEventsPerDay)} events in 1 day`, `1日に${number(maxEventsPerDay)}件のイベント`),
      sub: maxEventsPerDayDate ? formatDashboardDate(maxEventsPerDayDate, localeTag) : undefined,
    } : null,
    {
      label: t("Busiest month", "最多参加月"),
      value: /^\d{4}-\d{2}$/.test(busiestMonth.month) ? formatDashboardMonth(busiestMonth.month, localeTag) : busiestMonth.month,
      sub: `${number(busiestMonth.count)} ${t("events", "イベント")}`,
    },
    {
      label: t("Favorite day", "最多参加曜日"),
      value: formatDashboardWeekday(topDayOfWeek.day, localeTag),
      sub: t(`${number(topDayOfWeek.count)} events on this day`, `この曜日に${number(topDayOfWeek.count)}件のイベント`),
    },
  ] as (HighlightData | null)[]).filter((h): h is HighlightData => h !== null);

  return (
    <Card.Root>
      <Card.Header>
        <Card.Title>{t("Highlights", "ハイライト")}</Card.Title>
        <Card.Description>{t("The standouts in this range", "この期間の主な記録")}</Card.Description>
      </Card.Header>
      <Card.Body>
        <Grid columns={{ base: 1, sm: 2, lg: 4 }} gap="4">
          {highlights.map((h) => (
            <Box
              key={h.label}
              p="4"
              borderRadius="lg"
              borderWidth="1px"
              borderColor="border.default"
              bg="bg.default"
            >
              <Text size="xs" color="fg.muted" mb="1" display="flex" alignItems="center">
                {h.label}
                {h.help && <InfoTip label={h.label}>{h.help}</InfoTip>}
              </Text>
              <Text size="sm" fontWeight="bold" color="fg.default" lineClamp={2}>
                {h.value}
              </Text>
              {h.sub && (
                <Text size="xs" color="fg.muted" mt="0.5">
                  {h.sub}
                </Text>
              )}
            </Box>
          ))}
        </Grid>
      </Card.Body>
    </Card.Root>
  );
}
