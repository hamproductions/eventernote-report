import { useState } from "react";
import { Box, Grid, HStack, VStack } from "styled-system/jsx";
import { Text } from "~/components/ui/text";
import { InfoTip } from "~/components/dashboard/InfoTip";
import { PillGroup } from "~/components/dashboard/PillGroup";
import { useLocale } from "~/contexts/LocaleContext";
import type { Overlap, OverlapKind } from "~/shared/utils/overlap";
import { VennDiagram } from "./VennDiagram";

interface OverlapPanelProps {
  overlap: Overlap;
  nameA: string;
  nameB: string;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
type Side = "a" | "both" | "b";

export function OverlapPanel({ overlap, nameA, nameB }: OverlapPanelProps) {
  const { locale, t } = useLocale();
  const [kind, setKind] = useState<OverlapKind>("events");
  const [side, setSide] = useState<Side>("both");
  const set = overlap[kind];
  const items = side === "a" ? set.onlyA : side === "b" ? set.onlyB : set.both;
  const units: Record<OverlapKind, string> = { artists: t("artists", "アーティスト"), events: t("events", "イベント"), venues: t("venues", "会場"), days: t("days", "日") };
  const labels: Record<OverlapKind, string> = { artists: t("Artists", "アーティスト"), events: t("Events", "イベント"), venues: t("Venues", "会場"), days: t("Days", "日数") };
  const kinds = (Object.keys(labels) as OverlapKind[]).map((key) => [key, `${labels[key]} ${percent(overlap[key].jaccard)}`] as const);
  const total = set.sizeA + set.sizeB - set.shared;

  return (
    <VStack gap="3" alignItems="stretch">
      <HStack gap="3" flexWrap="wrap">
        <HStack gap="0.5">
          <Text as="h3" fontWeight="semibold">{t("Event overlap", "イベントの重なり")}</Text>
          <InfoTip label={t("overlap", "重なり")}>{t("Shared divided by everything either of you has. Events are matched by Eventernote event ID. For artists and venues, counts show events each of you had.", "共通する項目数を、どちらかが持つ項目の合計で割った割合です。イベントはEventernoteのイベントIDで照合します。アーティストと会場の数は、それぞれが参加したイベント数を示します。")}</InfoTip>
        </HStack>
        <Box overflowX="auto" maxW="full"><PillGroup label={t("Compare by", "比較する項目")} value={kind} options={kinds} onChange={setKind} /></Box>
      </HStack>
      <Grid gridTemplateColumns={{ base: "1fr", md: "260px minmax(0, 1fr)" }} gap={{ base: "3", md: "6" }} alignItems="center">
        <VennDiagram nameA={nameA} nameB={nameB} sizeA={set.sizeA} sizeB={set.sizeB} shared={set.shared} unit={units[kind]} />
        <VStack gap="2" alignItems="stretch" minW="0">
          <Text size="sm" color="fg.muted">
            {locale === "ja" ? <>共通 <b>{set.shared}</b>{units[kind]} / 合計 {total}{units[kind]}</> : <><b>{set.shared}</b> of {total} {units[kind]} in common</>} · {t(`${percent(set.sizeA ? set.shared / set.sizeA : 0)} of ${nameA}'s, ${percent(set.sizeB ? set.shared / set.sizeB : 0)} of ${nameB}'s`, `${nameA}の${percent(set.sizeA ? set.shared / set.sizeA : 0)}、${nameB}の${percent(set.sizeB ? set.shared / set.sizeB : 0)}`)}
            {kind === "artists" && ` · ${t(`${percent(set.weighted)} alike by how often`, `参加回数を加味すると${percent(set.weighted)}が共通`)}`}
          </Text>
          <PillGroup<Side>
            label={t("Show", "表示")}
            value={side}
            options={[["a", t(`Only ${nameA} ${set.onlyA.length}`, `${nameA}のみ ${set.onlyA.length}`)], ["both", t(`Both ${set.both.length}`, `両方 ${set.both.length}`)], ["b", t(`Only ${nameB} ${set.onlyB.length}`, `${nameB}のみ ${set.onlyB.length}`)]]}
            onChange={setSide}
          />
          <VStack as="ul" gap="0" alignItems="stretch" maxH="168px" overflowY="auto">
            {!items.length && <Text size="sm" color="fg.muted" py="2">{t("Nothing here.", "該当する項目はありません。")}</Text>}
            {items.map((item) => (
              <HStack as="li" key={item.key} justifyContent="space-between" gap="3" py="1" borderBottomWidth="1px" borderColor="border.subtle">
                <Text size="sm" truncate>{item.label}{item.sub && <Text as="span" size="xs" color="fg.muted"> · {item.sub}</Text>}</Text>
                {kind !== "events" && (
                  <Text size="xs" color="fg.muted" whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
                    {side === "both" ? `${item.a} / ${item.b}` : side === "a" ? item.a : item.b}
                  </Text>
                )}
              </HStack>
            ))}
          </VStack>
        </VStack>
      </Grid>
    </VStack>
  );
}
