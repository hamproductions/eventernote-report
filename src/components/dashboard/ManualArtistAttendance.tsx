import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { VStack, HStack } from "styled-system/jsx";
import { css } from "styled-system/css";
import * as Card from "~/components/ui/styled/card";
import { Button } from "~/components/ui/button";
import { Text } from "~/components/ui/text";
import { formatDate } from "~/shared/utils/dateUtils";
import { LoadingStatus } from "./LoadingStatus";
import { useLocale } from "~/contexts/LocaleContext";

interface Artist {
  name: string;
  href: string;
}

async function readResult<T>(url: string, fallbackError: string): Promise<T> {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error || fallbackError);
  return result.data;
}

export function ManualArtistAttendance({ userId, dateRange }: {
  userId: string;
  dateRange: { startDate: Date | null; endDate: Date | null };
}) {
  const { t } = useLocale();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [artist, setArtist] = useState<Artist | null>(null);
  const start = dateRange.startDate ? formatDate(dateRange.startDate) : null;
  const today = formatDate(new Date());
  const end = dateRange.endDate ? [formatDate(dateRange.endDate), today].sort()[0] : today;
  const params = new URLSearchParams({ endDate: end });
  if (start) params.set("startDate", start);
  const registrations = useQuery({
    queryKey: ["artist-registrations", userId, start, end],
    queryFn: () => readResult<{ href: string; date: string }[]>(`/api/artists/registrations/${encodeURIComponent(userId)}?${params}`, t("Could not load your registrations", "参加登録を読み込めませんでした")),
    staleTime: 30 * 60 * 1000,
    retry: false
  });
  const results = useQuery({
    queryKey: ["artist-search", search],
    queryFn: () => readResult<Artist[]>(`/api/artists/search?q=${encodeURIComponent(search)}`, t("Artist search failed", "アーティストを検索できませんでした")),
    enabled: !!search,
    retry: false
  });
  const catalog = useQuery({
    queryKey: ["artist-catalog", artist?.href, start, end],
    queryFn: () => readResult<{ events: { href: string; date: string }[] }>(`/api/artists/catalog?href=${encodeURIComponent(artist!.href)}&${params}`, t("Could not load this artist’s events", "このアーティストの出演イベントを読み込めませんでした")),
    enabled: !!artist,
    staleTime: 30 * 60 * 1000,
    retry: false
  });
  const eligible = catalog.data?.events.filter(event => (!start || event.date >= start) && event.date <= end) || [];
  const attendedIds = new Set(registrations.data?.map(event => event.href));
  const attended = eligible.filter(event => attendedIds.has(event.href)).length;
  const rate = eligible.length ? Math.round(attended / eligible.length * 1000) / 10 : null;

  return (
    <Card.Root>
      <Card.Header>
        <Card.Title>{t("Check artist attendance", "アーティスト別の参加状況")}</Card.Title>
        <Card.Description>{t("Check any artist for the selected date range.", "指定した期間で、アーティストごとの参加状況を確認できます。")}</Card.Description>
      </Card.Header>
      <Card.Body>
        <VStack gap="4" alignItems="stretch">
          <form onSubmit={event => { event.preventDefault(); setSearch(input.trim()); setArtist(null); }}>
            <HStack gap="3" flexWrap="wrap">
              <input
                aria-label={t("Artist name or Eventernote URL", "アーティスト名またはEventernoteのURL")}
                placeholder={t("Artist name or Eventernote artist URL", "アーティスト名またはEventernoteのアーティストURL")}
                value={input}
                onChange={event => setInput(event.target.value)}
                className={css({ flex: "1", minW: "180px", p: "3", borderWidth: "1px", borderColor: "border.control", borderRadius: "md", bg: "bg.default", color: "fg.default" })}
              />
              <Button type="submit" loading={results.isFetching} disabled={!input.trim()}>{t("Search artist", "アーティストを検索")}</Button>
            </HStack>
          </form>
          {results.isFetching && <LoadingStatus compact label={t("Searching artists", "アーティストを検索中")} />}
          {results.error && <Text color="fg.error" role="alert">{t("Artist search failed.", "アーティストを検索できませんでした。")}</Text>}
          {!artist && results.data && (
            <VStack gap="2" alignItems="stretch">
              {!results.data.length && <Text color="fg.muted">{t("No artists found", "アーティストが見つかりません")}</Text>}
              {results.data.map(result => (
                <Button key={result.href} variant="outline" onClick={() => setArtist(result)}>{result.name}</Button>
              ))}
            </VStack>
          )}
          {artist && (
            <VStack gap="3" alignItems="stretch">
              <HStack justifyContent="space-between">
                <Text fontWeight="semibold">{artist.name}</Text>
                <Button size="sm" variant="ghost" onClick={() => setArtist(null)}>{t("Remove", "解除")}</Button>
              </HStack>
              {(catalog.isFetching || registrations.isFetching) && <LoadingStatus compact
                label={catalog.isFetching ? t("Checking artist events", "出演イベントを確認中") : t("Checking your attendance", "参加状況を確認中")} />}
              {registrations.error && <Text color="fg.error" role="alert">{t("Could not load your registrations.", "参加登録を読み込めませんでした。")}</Text>}
              {catalog.error && <Text color="fg.error" role="alert">{t("Could not load this artist’s events.", "このアーティストの出演イベントを読み込めませんでした。")}</Text>}
              {catalog.data && registrations.data && !catalog.isFetching && !registrations.isFetching && !catalog.error && !registrations.error && (
                <HStack gap="6" flexWrap="wrap">
                  <Text>{t(`${attended} went`, `${attended}回参加`)}</Text>
                  <Text>{t(`${eligible.length - attended} missed`, `${eligible.length - attended}回欠席`)}</Text>
                  <Text>{t(`${eligible.length} total`, `合計${eligible.length}件`)}</Text>
                  <Text fontWeight="bold" color="colorPalette.text">{rate === null ? t("No events in this period", "この期間にイベントはありません") : t(`${rate}% attendance`, `参加率 ${rate}%`)}</Text>
                </HStack>
              )}
            </VStack>
          )}
        </VStack>
      </Card.Body>
    </Card.Root>
  );
}
