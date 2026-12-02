import { useEffect, useRef, useState } from "react";
import { Box } from "styled-system/jsx";
import * as Card from "~/components/ui/styled/card";
import {
  RadarChart as RechartsRadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip
} from "recharts";
import { token } from "styled-system/tokens";
import type { RadarStats } from "~/shared/types/stats";
import { useLocale } from "~/contexts/LocaleContext";
import { formatDashboardNumber } from "./formatting";

interface RadarChartProps {
  radarStats: RadarStats;
}

export function RadarChart({ radarStats }: RadarChartProps) {
  const { t, localeTag } = useLocale();
  const chartRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const narrow = width > 0 && width < 440;

  useEffect(() => {
    const element = chartRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Log radar stats to browser console for debugging
  console.log("🎯 RADAR STATS:", radarStats);

  // Transform radar stats into chart data format - clip values at 100 for display, show raw values in tooltip
  const chartData = [
    {
      dimension: t("Multi-Venue\nDays", "複数会場を\n回った日"),
      description: t("Share of event days where you went to 2+ venues. 10% fills the axis.", "参加日のうち、2か所以上の会場を訪れた割合です。10％で軸の最大になります。"),
      value: Math.min(radarStats.multiVenueHustle, 100),
      actualValue: radarStats.rawValues.multiVenueDaysPercent,
      fullMark: 100,
      label: "%",
      unit: "percent"
    },
    {
      dimension: t("Core\nArtists", "参加回数の多い\nアーティスト"),
      description: t("Artists you saw far more often than your average artist. 20 such artists fills the axis.", "平均より多く参加したアーティストの人数です。20組で軸の最大になります。"),
      value: Math.min(radarStats.activeArtistsCore, 100),
      actualValue: radarStats.rawValues.coreArtistsCount,
      fullMark: 100,
      label: t("artists", "組"),
      unit: "artists"
    },
    {
      dimension: t("Attendance\nRate", "参加日の\n割合"),
      description: t("Days with an event, out of all days from your first to last event. 30% fills the axis.", "最初から最後の参加日までのうち、イベントに参加した日の割合です。30％で軸の最大になります。"),
      value: Math.min(radarStats.activityRate, 100),
      actualValue: radarStats.rawValues.attendanceRatePercent,
      fullMark: 100,
      label: "%",
      unit: "percent"
    },
    {
      dimension: t("Consistency", "参加の間隔"),
      description: t("How evenly spaced your event days are. Steady gaps score high, bursts and long breaks score low.", "参加日の間隔がどれだけ均等かを示します。一定なら高く、集中や長い空きがあると低くなります。"),
      value: Math.min(radarStats.consistency, 100),
      actualValue: radarStats.rawValues.consistencyScore,
      fullMark: 100,
      label: "",
      unit: "score"
    },
    {
      dimension: t("Weekend", "週末参加率"),
      description: t("Weekends with at least one event, out of all weekends in the span.", "対象期間の週末のうち、イベントに参加した週末の割合です。"),
      value: Math.min(radarStats.weekendWarrior, 100),
      actualValue: radarStats.rawValues.weekendActivityPercent,
      fullMark: 100,
      label: "%",
      unit: "percent"
    },
    {
      dimension: t("Events\nper Day", "参加日の\nイベント数"),
      description: t("Average events on days you went out. 1.5 per day fills the axis.", "参加日の平均イベント数です。1日あたり1.5件で軸の最大になります。"),
      value: Math.min(radarStats.intensity, 100),
      actualValue: radarStats.rawValues.eventsPerDay,
      fullMark: 100,
      label: t("events/day", "イベント/日"),
      unit: "eventsPerDay"
    }
  ];

  return (
    <Card.Root>
      <Card.Header>
        <Card.Title>{t("Eventing Profile", "参加傾向")}</Card.Title>
        <Card.Description>
          {t("Six habits scored 0 to 100. Raw values and scoring details are listed below.", "6つの指標を0〜100で表示します。実数値と採点方法は下に記載しています。")}
        </Card.Description>
      </Card.Header>
      <Card.Body>
        <Box ref={chartRef} h={{ base: "300px", md: "360px" }} w="full">
          <ResponsiveContainer width="100%" height="100%">
            <RechartsRadarChart data={chartData} outerRadius={narrow ? Math.max(48, Math.min(width / 2 - 56, 120)) : "60%"}>
              <PolarGrid
                stroke={token.var("colors.border.default")}
                opacity={0.3}
              />
              <PolarAngleAxis
                dataKey="dimension"
                tick={({ x, y, payload, textAnchor }: { x: number; y: number; payload: { value: string }; textAnchor: "start" | "middle" | "end" }) => {
                  const lines = narrow ? payload.value.split("\n") : [payload.value.replace(/\n/g, " ")];
                  return (
                    <text x={x} y={y - (lines.length - 1) * 6} textAnchor={textAnchor} fill={token.var("colors.fg.default")} fontSize={narrow ? 11 : 12} fontWeight={500}>
                      {lines.map((line, index) => (
                        <tspan key={line} x={x} dy={index ? "1.15em" : 0}>{line}</tspan>
                      ))}
                    </text>
                  );
                }}
              />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <Radar
                name={t("Your Stats", "あなたの記録")}
                dataKey="value"
                stroke="#3b82f6"
                fill="#3b82f6"
                fillOpacity={0.3}
                strokeWidth={2}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: token.var("colors.bg.default"),
                  border: "1px solid",
                  borderColor: token.var("colors.border.default"),
                  borderRadius: token.var("radii.l1"),
                  color: token.var("colors.fg.default"),
                  maxWidth: "300px"
                }}
                content={({ payload }: any) => {
                  if (!payload || !payload[0]) return null;

                  const data = payload[0].payload;
                  const actualValue = data.actualValue;
                  const dimension = data.dimension;
                  const description = data.description;
                  const displayValue = formatDashboardNumber(actualValue, localeTag, data.unit === 'artists'
                    ? { maximumFractionDigits: 0 }
                    : { minimumFractionDigits: 1, maximumFractionDigits: 1 });
                  const formattedValue = data.label
                    ? `${displayValue} ${data.label}`
                    : displayValue;

                  return (
                    <Box
                      bg="bg.default"
                      p="3"
                      borderWidth="1px"
                      borderColor="border.default"
                      borderRadius="l1"
                      maxW="300px"
                    >
                      <Box fontWeight="semibold" mb="1" color="fg.default">
                        {dimension.replace(/\n/g, " ")}
                      </Box>
                      <Box fontSize="lg" fontWeight="bold" color="colorPalette.text" mb="2">
                        {formattedValue}
                      </Box>
                      <Box fontSize="xs" color="fg.muted">
                        {description}
                      </Box>
                    </Box>
                  );
                }}
              />
            </RechartsRadarChart>
          </ResponsiveContainer>
        </Box>
        <Box as="dl" display="grid" gridTemplateColumns="repeat(auto-fill, minmax(200px, 1fr))" gap="3" mt="4">
          {chartData.map((item) => (
            <Box key={item.dimension}>
              <Box as="dt" display="flex" justifyContent="space-between" gap="2" fontSize="xs" fontWeight="semibold" color="fg.default">
                <span>{item.dimension.replace(/\n/g, " ")}</span>
                <Box as="span" color="colorPalette.text" fontVariantNumeric="tabular-nums">
                  {formatDashboardNumber(item.actualValue, localeTag, item.unit === 'artists' ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{item.label === "%" ? "%" : item.label ? ` ${item.label}` : ""}
                </Box>
              </Box>
              <Box as="dd" fontSize="xs" color="fg.muted" mt="0.5">{item.description}</Box>
            </Box>
          ))}
        </Box>
      </Card.Body>
    </Card.Root>
  );
}
