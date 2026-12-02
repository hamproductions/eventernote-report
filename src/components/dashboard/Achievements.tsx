import { Grid, VStack, HStack, Box } from "styled-system/jsx";
import { css } from "styled-system/css";
import * as Card from "~/components/ui/styled/card";
import { Text } from "~/components/ui/text";
import { useLocale } from "~/contexts/LocaleContext";
import { formatDashboardNumber } from "./formatting";

interface Achievement {
  id: string;
  emoji: string;
  name: string;
  desc: string;
  unlocked: boolean;
  progress?: string;
}

interface AchievementsProps {
  totalEvents: number;
  uniqueVenues: number;
  uniqueArtists: number;
  longestDailyStreak: number;
  maxEventsPerDay: number;
  weekendPercentage: number;
  avgEventsPerMonth: number;
  daysActivePercentage: number;
  favoriteAttendancePct?: number;
  totalArtistAppearances: number;
}

function computeAchievements(props: AchievementsProps, t: (english: string, japanese: string) => string, localeTag: 'en-US' | 'ja-JP'): Achievement[] {
  const {
    totalEvents, uniqueVenues, uniqueArtists, longestDailyStreak,
    maxEventsPerDay, weekendPercentage, avgEventsPerMonth,
    daysActivePercentage, favoriteAttendancePct, totalArtistAppearances
  } = props;
  const n = (value: number) => formatDashboardNumber(value, localeTag);
  const pct = (value: number) => `${formatDashboardNumber(value, localeTag, { maximumFractionDigits: 1 })}%`;

  return [
    {
      id: "first-event",
      emoji: "🎫",
      name: t("First Steps", "初参加"),
      desc: t("Attend your first event", "イベントに1回参加する"),
      unlocked: totalEvents >= 1,
      progress: totalEvents >= 1 ? undefined : `${n(0)}/1`,
    },
    {
      id: "ten-events",
      emoji: "🎪",
      name: t("Getting Started", "10イベント達成"),
      desc: t("Attend 10 events", "イベントに10回参加する"),
      unlocked: totalEvents >= 10,
      progress: totalEvents < 10 ? `${n(totalEvents)}/10` : undefined,
    },
    {
      id: "fifty-events",
      emoji: "🎭",
      name: t("Regular", "50イベント達成"),
      desc: t("Attend 50 events", "イベントに50回参加する"),
      unlocked: totalEvents >= 50,
      progress: totalEvents < 50 ? `${n(totalEvents)}/50` : undefined,
    },
    {
      id: "century",
      emoji: "💎",
      name: t("Century Club", "100イベント達成"),
      desc: t("Attend 100 events", "イベントに100回参加する"),
      unlocked: totalEvents >= 100,
      progress: totalEvents < 100 ? `${n(totalEvents)}/100` : undefined,
    },
    {
      id: "explorer",
      emoji: "🗺️",
      name: t("Explorer", "会場めぐり"),
      desc: t("Visit 10+ unique venues", "10か所以上の会場を訪れる"),
      unlocked: uniqueVenues >= 10,
      progress: uniqueVenues < 10 ? `${n(uniqueVenues)}/10` : undefined,
    },
    {
      id: "globe-trotter",
      emoji: "🌍",
      name: t("Globe Trotter", "会場を開拓"),
      desc: t("Visit 50+ unique venues", "50か所以上の会場を訪れる"),
      unlocked: uniqueVenues >= 50,
      progress: uniqueVenues < 50 ? `${n(uniqueVenues)}/50` : undefined,
    },
    {
      id: "streak-3",
      emoji: "🔥",
      name: t("On Fire", "3日連続参加"),
      desc: t("3-day event streak", "3日連続でイベントに参加する"),
      unlocked: longestDailyStreak >= 3,
      progress: longestDailyStreak < 3 ? `${n(longestDailyStreak)}/3 ${t("days", "日")}` : undefined,
    },
    {
      id: "streak-7",
      emoji: "⚡",
      name: t("Streak Master", "7日連続参加"),
      desc: t("7-day event streak", "7日連続でイベントに参加する"),
      unlocked: longestDailyStreak >= 7,
      progress: longestDailyStreak < 7 ? `${n(longestDailyStreak)}/7 ${t("days", "日")}` : undefined,
    },
    {
      id: "multi-3",
      emoji: "🎯",
      name: t("Multi-Tasker", "1日3イベント"),
      desc: t("3+ events in a single day", "1日に3件以上のイベントに参加する"),
      unlocked: maxEventsPerDay >= 3,
      progress: maxEventsPerDay < 3 ? t(`Best: ${n(maxEventsPerDay)}`, `最多：${n(maxEventsPerDay)}`) : undefined,
    },
    {
      id: "multi-10",
      emoji: "🤯",
      name: t("Event Machine", "1日10イベント"),
      desc: t("10+ events in a single day", "1日に10件以上のイベントに参加する"),
      unlocked: maxEventsPerDay >= 10,
      progress: maxEventsPerDay < 10 ? t(`Best: ${n(maxEventsPerDay)}`, `最多：${n(maxEventsPerDay)}`) : undefined,
    },
    {
      id: "weekend-warrior",
      emoji: "🗡️",
      name: t("Weekend Warrior", "週末中心"),
      desc: t("80%+ events on weekends", "参加イベントの80％以上が週末"),
      unlocked: weekendPercentage >= 80,
      progress: weekendPercentage < 80 ? pct(Math.round(weekendPercentage)) : undefined,
    },
    {
      id: "loyal-fan",
      emoji: "💯",
      name: t("Loyal Fan", "お気に入り参加率50％"),
      desc: t("Attend 50%+ of your favorite artist's events", "お気に入りアーティストのイベントに50％以上参加する"),
      unlocked: (favoriteAttendancePct || 0) >= 50,
      progress: favoriteAttendancePct !== undefined && favoriteAttendancePct < 50 ? pct(favoriteAttendancePct) : undefined,
    },
    {
      id: "super-fan",
      emoji: "👑",
      name: t("Super Fan", "お気に入り参加率80％"),
      desc: t("Attend 80%+ of your favorite artist's events", "お気に入りアーティストのイベントに80％以上参加する"),
      unlocked: (favoriteAttendancePct || 0) >= 80,
      progress: favoriteAttendancePct !== undefined && favoriteAttendancePct < 80 ? pct(favoriteAttendancePct) : undefined,
    },
    {
      id: "social-butterfly",
      emoji: "🦋",
      name: t("Social Butterfly", "出演者100組"),
      desc: t("See 100+ unique artists", "100組以上のアーティストが出演するイベントに参加する"),
      unlocked: uniqueArtists >= 100,
      progress: uniqueArtists < 100 ? `${n(uniqueArtists)}/100` : undefined,
    },
  ];
}

export function Achievements(props: AchievementsProps) {
  const { t, localeTag } = useLocale();
  const achievements = computeAchievements(props, t, localeTag);
  const unlocked = achievements.filter(a => a.unlocked);
  const locked = achievements.filter(a => !a.unlocked);

  return (
    <Card.Root>
      <Card.Header>
        <HStack justifyContent="space-between" alignItems="center">
          <Box>
            <Card.Title>{t("Achievements", "達成項目")}</Card.Title>
            <Card.Description>{t("Milestones unlocked in this period", "この期間の達成状況")}</Card.Description>
          </Box>
          <HStack gap="1" alignItems="baseline">
            <Text size="2xl" fontWeight="black" color="colorPalette.text">
              {formatDashboardNumber(unlocked.length, localeTag)}
            </Text>
            <Text size="sm" color="fg.muted">
              / {formatDashboardNumber(achievements.length, localeTag)}
            </Text>
          </HStack>
        </HStack>
        {/* Overall progress bar */}
        <Box
          h="6px"
          borderRadius="full"
          bg="border.default"
          overflow="hidden"
          mt="3"
        >
          <Box
            h="full"
            borderRadius="full"
            bg="colorPalette.default"
            style={{ width: `${(unlocked.length / achievements.length) * 100}%` }}
            className={css({ transition: 'width 0.3s ease' })}
          />
        </Box>
      </Card.Header>
      <Card.Body>
        <VStack gap="4" alignItems="stretch">
          {unlocked.length > 0 && (
            <Grid columns={{ base: 2, md: 3, lg: 5 }} gap="3">
              {unlocked.map((a) => (
                <Box
                  key={a.id}
                  p="3"
                  borderRadius="lg"
                  borderWidth="1px"
                  borderColor="colorPalette.default"
                  bg="colorPalette.default/5"
                  textAlign="center"
                  className={css({ transition: 'all 0.2s ease' })}
                  _hover={{ transform: 'scale(1.03)' }}
                >
                  <Text size="2xl">{a.emoji}</Text>
                  <Text size="xs" fontWeight="bold" color="fg.default" mt="1">
                    {a.name}
                  </Text>
                  <Text size="xs" color="fg.muted" lineClamp={2}>
                    {a.desc}
                  </Text>
                </Box>
              ))}
            </Grid>
          )}

          {locked.length > 0 && (
            <Box>
              <Text size="xs" fontWeight="semibold" color="fg.muted" mb="2" textTransform="uppercase" letterSpacing="wider">
                {t("Next Up", "次の目標")}
              </Text>
              <Grid columns={{ base: 2, md: 3, lg: 5 }} gap="3">
                {locked.slice(0, 5).map((a) => (
                  <Box
                    key={a.id}
                    p="3"
                    borderRadius="lg"
                    borderWidth="1px"
                    borderColor="border.default"
                    bg="bg.default"
                    textAlign="center"
                    opacity="0.5"
                  >
                    <Text size="2xl" className={css({ filter: 'grayscale(1)' })}>{a.emoji}</Text>
                    <Text size="xs" fontWeight="bold" color="fg.muted" mt="1">
                      {a.name}
                    </Text>
                    {a.progress && (
                      <Text size="xs" color="fg.subtle">
                        {a.progress}
                      </Text>
                    )}
                  </Box>
                ))}
              </Grid>
            </Box>
          )}
        </VStack>
      </Card.Body>
    </Card.Root>
  );
}
