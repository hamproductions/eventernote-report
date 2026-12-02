import { useEffect, useRef } from "react";
import { Box, HStack } from "styled-system/jsx";
import * as Card from "~/components/ui/styled/card";
import CalHeatmap from "cal-heatmap";
import Tooltip from "cal-heatmap/plugins/Tooltip";
import "cal-heatmap/cal-heatmap.css";
import LegendLite from "cal-heatmap/plugins/LegendLite";
import CalendarLabel from "cal-heatmap/plugins/CalendarLabel";
import { useColorMode } from "~/contexts/ColorModeContext";
import { useLocale } from "~/contexts/LocaleContext";
import { formatDashboardNumber } from "./formatting";

interface EventHeatmapProps {
  dateEventMap: Map<string, number>;
}

export function EventHeatmap({ dateEventMap }: EventHeatmapProps) {
  const heatmapRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { colorMode } = useColorMode();
  const { t, localeTag } = useLocale();

  useEffect(() => {
    if (!heatmapRef.current || !dateEventMap || dateEventMap.size === 0) return;

    // Convert Map to array format and find date range
    const heatmapData: Array<{ date: string; value: number }> = [];
    let minDate: Date = new Date();
    let maxDate: Date = new Date();
    const values: number[] = [];

    dateEventMap.forEach((count, dateStr) => {
      heatmapData.push({ date: dateStr, value: count });
      values.push(count);

      const date = new Date(dateStr);
      if (!minDate || date < minDate) minDate = date;
      if (!maxDate || date > maxDate) maxDate = date;
    });

    // Calculate dynamic thresholds based on data
    const maxValue = Math.max(...values);
    const threshold1 = Math.ceil(maxValue * 0.25);
    const threshold2 = Math.ceil(maxValue * 0.5);
    const threshold3 = Math.ceil(maxValue * 0.75);

    // Calculate number of months in the range
    const monthsDiff =
      (maxDate.getFullYear() - minDate.getFullYear()) * 12 +
      (maxDate.getMonth() - minDate.getMonth()) +
      1;

    const heatmapTarget = document.createElement("div");
    const legendTarget = document.createElement("div");
    heatmapRef.current.replaceChildren(heatmapTarget);
    legendRef.current?.replaceChildren(legendTarget);
    const calendar = new CalHeatmap();
    calendar.paint(
      {
        theme: colorMode,
        range: Math.max(1, monthsDiff),
        itemSelector: heatmapTarget,
        data: {
          source: heatmapData,
          x: "date",
          y: (d: any) => +d.value
        },
        date: { start: minDate },
        scale: {
          color: {
            type: "threshold",
            range: colorMode === "dark"
              ? ["#104d87", "#2870bd", "#3b9eff", "#70b8ff"]
              : ["#acd8fc", "#5eb1ef", "#0588f0", "#0d74ce"],
            domain: [threshold1, threshold2, threshold3]
          }
        },
        domain: {
          type: "month",
          gutter: 4,
          label: { text: localeTag === 'ja-JP' ? 'M月' : 'MMM', textAlign: "start", position: "top" }
        },
        subDomain: {
          type: "ghDay",
          radius: 2,
          width: 11,
          height: 11,
          gutter: 4
        }
      },
      [
        [
          Tooltip,
          {
            text: function (_date: Date, value: number | null, dayjsDate: any) {
              const date = typeof dayjsDate?.toDate === 'function' ? dayjsDate.toDate() : new Date(dayjsDate);
              const formattedDate = new Intl.DateTimeFormat(localeTag, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(date);
                if (!value) return t(`No events on ${formattedDate}`, `${formattedDate}の参加イベントはありません`);
              const count = formatDashboardNumber(value, localeTag);
              return localeTag === 'ja-JP'
                ? `${formattedDate}：${count}件`
                : `${count} ${t(value === 1 ? 'event' : 'events', value === 1 ? '件' : '件')} on ${formattedDate}`;
            }
          }
        ],
        [
          LegendLite,
          {
            includeBlank: false,
            itemSelector: legendTarget,
            radius: 2,
            width: 11,
            height: 11,
            gutter: 4
          }
        ],
        [
          CalendarLabel,
          {
            width: 30,
            textAlign: "start",
            text: () =>
              Array.from({ length: 7 }, (_, i) => i % 2 === 0
                ? ''
                : new Intl.DateTimeFormat(localeTag, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + i)))
              ),
            padding: [25, 0, 0, 0]
          }
        ]
      ]
    );

    const scrollToLatest = window.setTimeout(() => {
      if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }, 300);

    return () => {
      window.clearTimeout(scrollToLatest);
      calendar.destroy();
      document.getElementById('ch-tooltip')?.remove();
      heatmapTarget.remove();
      legendTarget.remove();
    };
  }, [dateEventMap, colorMode, localeTag, t]);

  return (
    <Card.Root>
      <Card.Header>
        <Card.Title>{t("Days you went out", "参加した日")}</Card.Title>
        <Card.Description>
          {t("One square per day. Stronger blue means more events that day.", "1マスが1日です。色が濃いほどその日のイベント数が多くなります。")}
        </Card.Description>
      </Card.Header>
      <Card.Body>
        <Box ref={scrollRef} w="full" overflowX="auto" scrollbarWidth="thin">
          <div ref={heatmapRef} />
        </Box>
        <HStack
          gap="1"
          justifyContent="flex-end"
          mt="2"
          fontSize="xs"
          color="fg.muted"
        >
          <Box>{t("Less", "少ない")}</Box>
          <div ref={legendRef} />
          <Box>{t("More", "多い")}</Box>
        </HStack>
      </Card.Body>
    </Card.Root>
  );
}
