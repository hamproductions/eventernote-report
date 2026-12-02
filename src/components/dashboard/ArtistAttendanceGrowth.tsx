import { Box } from "styled-system/jsx";
import * as Card from "~/components/ui/styled/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import { token } from "styled-system/tokens";
import { useLocale } from "~/contexts/LocaleContext";
import { formatDashboardMonth, formatDashboardNumber } from "./formatting";

interface ArtistAttendanceGrowthProps {
  cumulativeArtistData: Record<string, any>[];
  displayedArtists: string[];
}

export function ArtistAttendanceGrowth({
  cumulativeArtistData,
  displayedArtists
}: ArtistAttendanceGrowthProps) {
  const { t, localeTag } = useLocale();
  if (cumulativeArtistData.length === 0) return null;

  // Format dates for display
  const formattedData = cumulativeArtistData.map(item => {
    return {
      ...item,
      date: formatDashboardMonth(item.date, localeTag)
    };
  });

  return (
    <Card.Root>
      <Card.Header>
        <Card.Title>{t("How your top artists added up", "上位アーティストの参加回数の推移")}</Card.Title>
        <Card.Description>
          {t("Running total of events per artist. Steeper lines mean you saw them more often in that stretch.", "アーティストごとのイベント数の累計です。線の傾きが大きい期間ほど、参加回数が多くなっています。")}
        </Card.Description>
      </Card.Header>
      <Card.Body>
        <Box h="500px" w="full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={formattedData}
              margin={{ top: 20, right: 10, left: 10, bottom: 60 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={token.var("colors.border.default")}
                opacity={0.3}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: token.var("colors.fg.muted"), fontSize: 11 }}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis tick={{ fill: token.var("colors.fg.muted"), fontSize: 12 }} tickFormatter={(value) => formatDashboardNumber(Number(value), localeTag)} />
              <Tooltip
                formatter={(value) => formatDashboardNumber(Number(value), localeTag)}
                contentStyle={{
                  backgroundColor: token.var("colors.bg.default"),
                  border: "1px solid",
                  borderColor: token.var("colors.border.default"),
                  borderRadius: token.var("radii.l1"),
                  color: token.var("colors.fg.default")
                }}
              />
              <Legend formatter={(value) => <span style={{ color: token.var("colors.fg.default") }}>{value}</span>} />
              {displayedArtists.map((artist, index) => (
                <Line
                  key={artist}
                  type="monotone"
                  dataKey={artist}
                  stroke={
                    [
                      "#3b82f6",
                      "#8b5cf6",
                      "#ec4899",
                      "#f59e0b",
                      "#10b981",
                      "#ef4444",
                      "#f97316",
                      "#eab308",
                      "#84cc16",
                      "#14b8a6"
                    ][index % 10]
                  }
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Card.Body>
    </Card.Root>
  );
}
