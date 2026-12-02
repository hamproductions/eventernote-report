import { Box, Grid, HStack, VStack } from "styled-system/jsx";
import * as Card from "~/components/ui/styled/card";
import { Text } from "~/components/ui/text";
import type { EnhancedEvent } from "~/shared/types/event";
import { useLocale } from "~/contexts/LocaleContext";
import { formatDashboardNumber } from "./formatting";

interface DistributionChartsProps {
  topVenues: [string, EnhancedEvent[]][];
  topArtists: [string, number][];
  totalEvents: number;
}

function ShareList({ rows, totalEvents, localeTag }: { rows: [string, number][]; totalEvents: number; localeTag: 'en-US' | 'ja-JP' }) {
  return (
    <VStack as="ol" gap="3" alignItems="stretch">
      {rows.map(([name, count]) => {
        const share = totalEvents ? (count / totalEvents) * 100 : 0;
        return (
          <Box as="li" key={name}>
            <HStack justifyContent="space-between" gap="3" mb="1">
              <Text size="sm" truncate>{name}</Text>
              <Text size="sm" color="fg.muted" fontVariantNumeric="tabular-nums" whiteSpace="nowrap">
                {formatDashboardNumber(count, localeTag)} · {formatDashboardNumber(share, localeTag, share < 10 ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : { maximumFractionDigits: 0 })}%
              </Text>
            </HStack>
            <Box h="2" bg="bg.muted" borderRadius="full" overflow="hidden">
              <Box h="full" bg="colorPalette.default" borderRadius="full" style={{ width: `${share}%` }} />
            </Box>
          </Box>
        );
      })}
    </VStack>
  );
}

export function DistributionCharts({
  topVenues,
  topArtists,
  totalEvents
}: DistributionChartsProps) {
  const { t, localeTag } = useLocale();
  return (
    <Grid gap="6" columns={{ base: 1, lg: 2 }}>
      <Card.Root>
        <Card.Header>
          <Card.Title>{t("Share of events by venue", "会場別のイベント割合")}</Card.Title>
          <Card.Description>
            {t(`Your top 5 venues, as a share of all ${formatDashboardNumber(totalEvents, localeTag)} events in this range`, `この期間の全${formatDashboardNumber(totalEvents, localeTag)}件のイベントに占める、上位5会場の割合`)}
          </Card.Description>
        </Card.Header>
        <Card.Body>
          <ShareList rows={topVenues.slice(0, 5).map(([name, events]) => [name, events.length])} totalEvents={totalEvents} localeTag={localeTag} />
        </Card.Body>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title>{t("Share of events by artist", "アーティスト別のイベント割合")}</Card.Title>
          <Card.Description>
            {t(`How many of your ${formatDashboardNumber(totalEvents, localeTag)} events each top artist performed at. Events often have several artists, so these overlap.`, `各アーティストがこの期間の${formatDashboardNumber(totalEvents, localeTag)}件のイベントのうち何件に出演したかを表示します。複数のアーティストが出演するイベントは重複して数えます。`)}
          </Card.Description>
        </Card.Header>
        <Card.Body>
          <ShareList rows={topArtists.slice(0, 5)} totalEvents={totalEvents} localeTag={localeTag} />
        </Card.Body>
      </Card.Root>
    </Grid>
  );
}
