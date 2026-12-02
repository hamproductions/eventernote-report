import { Box } from "styled-system/jsx";
import * as Card from "~/components/ui/styled/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";
import { token } from "styled-system/tokens";
import { useLocale } from "~/contexts/LocaleContext";
import { formatDashboardMonth, formatDashboardNumber } from "./formatting";

interface MonthlyBreakdownProps {
  monthlyBreakdown: [string, number][];
}

export function MonthlyBreakdown({ monthlyBreakdown }: MonthlyBreakdownProps) {
  const { t, localeTag } = useLocale();
  return (
    <Card.Root>
      <Card.Header>
        <Card.Title>{t("Events per month", "月ごとのイベント数")}</Card.Title>
        <Card.Description>
          {t("Which months were busiest", "イベントへの参加が多かった月を表示します。")}
        </Card.Description>
      </Card.Header>
      <Card.Body>
        <Box h="300px" w="full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyBreakdown
                .reverse()
                .map(([month, count]) => {
                  return {
                    month: formatDashboardMonth(month, localeTag, false),
                    events: count
                  };
                })}
              margin={{ top: 20, right: 10, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={token.var("colors.border.default")}
                opacity={0.3}
              />
              <XAxis dataKey="month" tick={{ fill: token.var("colors.fg.muted"), fontSize: 12 }} />
              <YAxis tick={{ fill: token.var("colors.fg.muted"), fontSize: 12 }} tickFormatter={(value) => formatDashboardNumber(Number(value), localeTag)} />
              <Tooltip
                formatter={(value) => [formatDashboardNumber(Number(value), localeTag), t("events", "イベント") ]}
                contentStyle={{
                  backgroundColor: token.var("colors.bg.default"),
                  border: "1px solid",
                  borderColor: token.var("colors.border.default"),
                  borderRadius: token.var("radii.l1"),
                  color: token.var("colors.fg.default")
                }}
              />
              <Bar dataKey="events" fill="#3b82f6" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      </Card.Body>
    </Card.Root>
  );
}
