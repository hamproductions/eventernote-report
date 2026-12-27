import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Box, Grid, HStack, VStack, styled } from "styled-system/jsx";
import { css } from "styled-system/css";
import { Button } from "~/components/ui/button";
import { Drawer } from "~/components/ui/drawer";
import { IconButton } from "~/components/ui/icon-button";
import { Text } from "~/components/ui/text";
import type { RecentUser } from "~/contexts/ReportContext";
import type { AttendedList, EnhancedEvent } from "~/shared/types/event";
import { getTodayJstIso } from "~/shared/utils/dateUtils";
import { fetchJson } from "~/shared/utils/fetchJson";
import { parseUserInput } from "~/shared/utils/parseUserInput";
import { LoadingStatus } from "./LoadingStatus";
import { useLocale } from "~/contexts/LocaleContext";

interface CompareDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  userLabel: string;
  events: EnhancedEvent[];
  ready: boolean;
  range: { start: string | null; end: string | null };
  rangeLabel: string;
  recentUsers: RecentUser[];
  onOpenUser: (id: string) => void;
}

interface Summary {
  events: number;
  days: number;
  venues: number;
  artists: number;
  weekendShare: number;
  topArtist: [string, number] | null;
  homeVenue: [string, number] | null;
}

function countBy(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return counts;
}

function top(counts: Map<string, number>): [string, number] | null {
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? null;
}

function summarize(events: EnhancedEvent[]): Summary {
  const venueCounts = countBy(events.map((event) => event.place).filter((place) => !place.startsWith("!_")));
  const artistCounts = countBy(events.flatMap((event) => [...new Set(event.artists || [])]));
  const weekend = events.filter((event) => [0, 6].includes(new Date(`${event.date.slice(0, 10)}T00:00:00`).getDay())).length;
  return {
    events: events.length,
    days: new Set(events.map((event) => event.date.slice(0, 10))).size,
    venues: venueCounts.size,
    artists: artistCounts.size,
    weekendShare: events.length ? Math.round((weekend / events.length) * 100) : 0,
    topArtist: top(artistCounts),
    homeVenue: top(venueCounts)
  };
}

export function CompareDrawer({ open, onOpenChange, userId, userLabel, events, ready, range, rangeLabel, recentUsers, onOpenUser }: CompareDrawerProps) {
  const { t, localeTag } = useLocale();
  const [otherId, setOtherId] = useState<string | null>(null);
  const [input, setInput] = useState("");

  const connections = useQuery<{ data: { following: { userId: string }[]; followers: { userId: string }[] } }>({
    queryKey: ["connections-raw", userId],
    queryFn: () => fetchJson(`/api/user-profile/${encodeURIComponent(userId)}/connections`, t("Could not load people", "ユーザー一覧を読み込めませんでした")),
    enabled: open,
    staleTime: 1000 * 60 * 60
  });
  const following = connections.data?.data.following.map((user) => user.userId) ?? [];

  const params = new URLSearchParams();
  if (range.start) params.set("startDate", range.start);
  if (range.end) params.set("endDate", range.end);

  const other = useQuery<{ data: AttendedList }>({
    queryKey: ["events", otherId, range],
    queryFn: () => fetchJson(`/api/events/user/${encodeURIComponent(otherId!)}?${params}&wait=1`, t("Could not load events", "イベントを読み込めませんでした")),
    enabled: open && !!otherId,
    staleTime: 1000 * 60 * 30
  });

  const progress = useQuery<{ stage: string; loaded: number; total: number }>({
    queryKey: ["attendance-progress", otherId, range],
    queryFn: () => fetchJson(`/api/events/user/${encodeURIComponent(otherId!)}/progress?${params}`, t("Could not load progress", "読み込み状況を取得できませんでした")),
    enabled: open && !!otherId && other.isFetching,
    refetchInterval: other.isFetching ? 1500 : false
  });

  const otherProfile = useQuery<{ data: { displayName: string; username: string } }>({
    queryKey: ["compare-name", otherId],
    queryFn: () => fetchJson(`/api/user-profile/${encodeURIComponent(otherId!)}?basic=1`, t("Could not load profile", "プロフィールを読み込めませんでした")),
    enabled: open && !!otherId && other.isSuccess,
    staleTime: 1000 * 60 * 60
  });
  const otherLabel = otherProfile.data?.data.displayName || otherProfile.data?.data.username || otherId || "";

  const unreadByOther = (other.data?.data.missing ?? 0) + (other.data?.data.unverified ?? 0);

  const otherEvents = useMemo(() => {
    const today = getTodayJstIso();
    return (other.data?.data.events ?? []).filter((event) => {
      const date = event.date.slice(0, 10);
      return date <= today && (!range.start || date >= range.start) && (!range.end || date <= range.end);
    });
  }, [other.data, range]);

  const result = useMemo(() => {
    if (!other.data) return null;
    const mine = new Map(events.map((event) => [event.href, event]));
    const shared = otherEvents.filter((event) => mine.has(event.href)).sort((a, b) => b.date.localeCompare(a.date));
    const myArtists = countBy(events.flatMap((event) => [...new Set(event.artists || [])]));
    const theirArtists = countBy(otherEvents.flatMap((event) => [...new Set(event.artists || [])]));
    const sharedArtists = [...myArtists.entries()]
      .filter(([name]) => theirArtists.has(name))
      .map(([name, count]) => [name, count, theirArtists.get(name)!] as const)
      .sort((a, b) => Math.min(b[1], b[2]) - Math.min(a[1], a[2]) || b[1] + b[2] - (a[1] + a[2]))
      .slice(0, 10);
    const myVenues = countBy(events.map((event) => event.place).filter((place) => !place.startsWith("!_")));
    const theirVenues = countBy(otherEvents.map((event) => event.place).filter((place) => !place.startsWith("!_")));
    const sharedVenues = [...myVenues.entries()]
      .filter(([name]) => theirVenues.has(name))
      .map(([name, count]) => [name, count, theirVenues.get(name)!] as const)
      .sort((a, b) => Math.min(b[1], b[2]) - Math.min(a[1], a[2]))
      .slice(0, 5);
    return { me: summarize(events), them: summarize(otherEvents), shared, sharedArtists, sharedVenues, sharedArtistCount: [...myArtists.keys()].filter((name) => theirArtists.has(name)).length };
  }, [events, otherEvents, other.data]);

  const choose = (id: string) => {
    const parsed = parseUserInput(id);
    if (parsed && parsed !== userId) {
      setOtherId(parsed);
      setInput("");
    }
  };

  const candidates = recentUsers.filter((user) => user.id !== userId);

  return (
    <Drawer.Root open={open} onOpenChange={(details) => onOpenChange(details.open)} lazyMount unmountOnExit={false}>
      <Drawer.Backdrop />
      <Drawer.Positioner w={{ base: "full", md: "760px" }} maxW="100vw">
        <Drawer.Content colorPalette="blue">
          <Drawer.Header>
            <HStack justifyContent="space-between" alignItems="flex-start">
              <Box>
                <Drawer.Title>{t("Compare", "比較")}</Drawer.Title>
                <Drawer.Description>{t(`${userLabel} against someone else, for ${rangeLabel}.`, `${userLabel}さんと別のユーザーを${rangeLabel}で比較します。`)}</Drawer.Description>
              </Box>
              <Drawer.CloseTrigger asChild position="static">
                <IconButton aria-label={t("Close compare", "比較画面を閉じる")} variant="ghost" size="sm">
                  <X />
                </IconButton>
              </Drawer.CloseTrigger>
            </HStack>
          </Drawer.Header>
          <Drawer.Body>
            <VStack gap="6" alignItems="stretch">
              <VStack gap="3" alignItems="stretch">
                {candidates.length > 0 && (
                  <HStack gap="2" flexWrap="wrap">
                    {candidates.map((user) => (
                      <Button key={user.id} size="sm" variant={otherId === user.id ? "solid" : "outline"} onClick={() => choose(user.id)}>
                        {user.name}
                      </Button>
                    ))}
                  </HStack>
                )}
                <form onSubmit={(e) => { e.preventDefault(); choose(input); }}>
                  <HStack gap="2">
                    <input
                      list="compare-following"
                      aria-label={t("User to compare with", "比較するユーザー")}
                      placeholder={following.length ? t("User ID, profile URL, or pick from who you follow", "ユーザーID・プロフィールURL、またはフォロー中の人を選択") : t("User ID or profile URL", "ユーザーIDまたはプロフィールURL")}
                      value={input}
                      autoCapitalize="none"
                      spellCheck={false}
                      onChange={(e) => setInput(e.target.value)}
                      className={css({ flex: "1", minW: "0", h: { base: "11", md: "10" }, px: "3", borderWidth: "1px", borderColor: "border.control", borderRadius: "md", bg: "bg.default", color: "fg.default", fontSize: "sm" })}
                    />
                    <datalist id="compare-following">
                      {following.map((id) => <option key={id} value={id} />)}
                    </datalist>
                      <Button type="submit" disabled={!input.trim()}>{t("Compare", "比較")}</Button>
                  </HStack>
                </form>
                {!otherId && <Text size="sm" color="fg.muted">{t("Pick a recent user or type an ID. Both users are measured over the same date range as the dashboard.", "最近使ったユーザーを選ぶか、IDを入力してください。ダッシュボードと同じ期間で比較します。")}</Text>}
              </VStack>

              {other.isFetching && (
                <LoadingStatus
                  label={t(`Loading ${otherId}'s events`, `${otherId}のイベントを読み込み中`)}
                  detail={progress.data?.stage === "details" ? t(`${progress.data.loaded} of ${progress.data.total} events checked`, `${progress.data.total}件中${progress.data.loaded}件を確認`) : t("Finding events in this date range", "この期間のイベントを検索中")}
                  loaded={progress.data?.stage === "details" ? progress.data.loaded : undefined}
                  total={progress.data?.stage === "details" ? progress.data.total : undefined}
                />
              )}
              {other.isError && !other.isFetching && (
                <HStack gap="3" flexWrap="wrap" role="alert">
                  <Text color="fg.error">
                    {other.error.message.includes("HTTP 404") ? t(`No Eventernote user called "${otherId}".`, `Eventernoteに「${otherId}」というユーザーはいません。`) : t(`Couldn't load ${otherId}.`, `${otherId}のデータを読み込めませんでした。`)}
                  </Text>
                  <Button size="sm" variant="outline" onClick={() => other.refetch()}>{t("Try again", "再試行")}</Button>
                </HStack>
              )}

              {result && !other.isFetching && !ready && (
                <Text size="sm" color="fg.muted" role="status">{t("The comparison appears once the performers in your own report are loaded.", "自分のレポートの出演者を読み込むと、比較結果が表示されます。")}</Text>
              )}

              {result && !other.isFetching && ready && (
                <>
                  {unreadByOther > 0 && (
                    <Text size="sm" role="alert">{t(`${unreadByOther} of ${otherLabel}'s events could not be read completely. Their numbers may be too low.`, `${otherLabel}さんのイベントのうち${unreadByOther}件を正しく取得できませんでした。数字は実際より少ない可能性があります。`)}</Text>
                  )}
                  <Box as="table" w="full" fontSize="sm" className={css({ borderCollapse: "collapse", "& th, & td": { py: "2", px: "2", borderBottomWidth: "1px", borderColor: "border.subtle", textAlign: "left", verticalAlign: "top" }, "& td:not(:first-child), & th:not(:first-child)": { w: "38%" } })}>
                    <thead>
                      <tr>
                        <th><Text as="span" size="xs" color="fg.muted">{t("In this range", "この期間")}</Text></th>
                        <th><Text as="span" fontWeight="semibold">{userLabel}</Text></th>
                        <th>
                          <HStack gap="2" justifyContent="space-between">
                            <Text as="span" fontWeight="semibold" truncate>{otherLabel}</Text>
                            <Button size="xs" variant="ghost" onClick={() => onOpenUser(otherId!)}>{t("Open report", "レポートを開く")}</Button>
                          </HStack>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {([
                        [t("Events", "イベント数"), result.me.events, result.them.events],
                        [t("Days out", "参加日数"), result.me.days, result.them.days],
                        [t("Venues", "会場数"), result.me.venues, result.them.venues],
                        [t("Artists", "アーティスト数"), result.me.artists, result.them.artists],
                        [t("On weekends", "週末の割合"), `${result.me.weekendShare}%`, `${result.them.weekendShare}%`],
                        [t("Most seen artist", "最多出演アーティスト"), result.me.topArtist ? `${result.me.topArtist[0]} (${result.me.topArtist[1]})` : t("None", "なし"), result.them.topArtist ? `${result.them.topArtist[0]} (${result.them.topArtist[1]})` : t("None", "なし")],
                        [t("Home venue", "最多訪問会場"), result.me.homeVenue ? `${result.me.homeVenue[0]} (${result.me.homeVenue[1]})` : t("None", "なし"), result.them.homeVenue ? `${result.them.homeVenue[0]} (${result.them.homeVenue[1]})` : t("None", "なし")]
                      ] as const).map(([label, mine, theirs]) => {
                        const numeric = typeof mine === "number" && typeof theirs === "number";
                        return (
                          <tr key={label}>
                            <td><Text as="span" color="fg.muted">{label}</Text></td>
                            <td><Text as="span" fontWeight={numeric && mine > theirs ? "bold" : "normal"} fontVariantNumeric="tabular-nums">{mine}</Text></td>
                            <td><Text as="span" fontWeight={numeric && theirs > mine ? "bold" : "normal"} fontVariantNumeric="tabular-nums">{theirs}</Text></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Box>

                  <VStack gap="3" alignItems="stretch">
                    <Text as="h3" fontWeight="semibold">
                      {t("Events you both went to", "一緒に参加したイベント")} <Text as="span" color="fg.muted" fontWeight="normal">({result.shared.length})</Text>
                    </Text>
                    {!result.shared.length && <Text size="sm" color="fg.muted">{t("No shared events in this range.", "この期間に共通のイベントはありません。")}</Text>}
                    <VStack as="ul" gap="0" alignItems="stretch">
                      {result.shared.map((event) => (
                        <Grid as="li" key={event.href} gridTemplateColumns="96px 1fr" gap="3" py="2" borderBottomWidth="1px" borderColor="border.subtle">
                          <Text size="sm" color="fg.muted" fontVariantNumeric="tabular-nums">{new Date(`${event.date.slice(0, 10)}T00:00:00`).toLocaleDateString(localeTag, { year: "numeric", month: "short", day: "numeric" })}</Text>
                          <Box minW="0">
                            <styled.a href={`https://www.eventernote.com${event.href}`} target="_blank" rel="noopener noreferrer" fontSize="sm" fontWeight="medium" _hover={{ textDecoration: "underline" }}>
                              {event.name}
                            </styled.a>
                            <Text size="xs" color="fg.muted">@ {event.place}</Text>
                          </Box>
                        </Grid>
                      ))}
                    </VStack>
                  </VStack>

                  <Grid gridTemplateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="6">
                    <VStack gap="2" alignItems="stretch">
                      <Text as="h3" fontWeight="semibold">
                      {t("Artists you both saw", "一緒に見たアーティスト")} <Text as="span" color="fg.muted" fontWeight="normal">({result.sharedArtistCount})</Text>
                      </Text>
                      <Text size="xs" color="fg.muted">{t("Ranked by the smaller of the two counts.", "2人のうち少ない方の出演回数順です。")}</Text>
                      {result.sharedArtists.map(([name, mine, theirs]) => (
                        <HStack key={name} justifyContent="space-between" gap="3" fontSize="sm">
                          <Text truncate>{name}</Text>
                          <Text color="fg.muted" whiteSpace="nowrap" fontVariantNumeric="tabular-nums">{mine} / {theirs}</Text>
                        </HStack>
                      ))}
                      {!result.sharedArtists.length && <Text size="sm" color="fg.muted">{t("No artists in common.", "共通のアーティストはいません。")}</Text>}
                    </VStack>
                    <VStack gap="2" alignItems="stretch">
                      <Text as="h3" fontWeight="semibold">{t("Venues you both went to", "一緒に行った会場")}</Text>
                      <Text size="xs" color="fg.muted">{t("Your visits / theirs.", "あなた / 相手の訪問回数です。")}</Text>
                      {result.sharedVenues.map(([name, mine, theirs]) => (
                        <HStack key={name} justifyContent="space-between" gap="3" fontSize="sm">
                          <Text truncate>{name}</Text>
                          <Text color="fg.muted" whiteSpace="nowrap" fontVariantNumeric="tabular-nums">{mine} / {theirs}</Text>
                        </HStack>
                      ))}
                      {!result.sharedVenues.length && <Text size="sm" color="fg.muted">{t("No venues in common.", "共通の会場はありません。")}</Text>}
                    </VStack>
                  </Grid>
                </>
              )}
            </VStack>
          </Drawer.Body>
        </Drawer.Content>
      </Drawer.Positioner>
    </Drawer.Root>
  );
}
