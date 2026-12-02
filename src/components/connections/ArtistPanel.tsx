import { Box, HStack, VStack, styled } from "styled-system/jsx";
import { X } from "lucide-react";
import { IconButton } from "~/components/ui/icon-button";
import { Text } from "~/components/ui/text";
import { useLocale } from "~/contexts/LocaleContext";
import type { ArtistGraph, GraphEvent } from "~/shared/utils/artistGraph";
import { SIDE_COLORS } from "./palette";

interface ArtistPanelProps {
  graph: ArtistGraph;
  artist: string;
  events: { event: GraphEvent; mine: boolean; theirs: boolean }[];
  comparing: boolean;
  nameA: string;
  nameB: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function ArtistPanel({ graph, artist, events, comparing, nameA, nameB, onSelect, onClose }: ArtistPanelProps) {
  const { locale, localeTag, t } = useLocale();
  const node = graph.nodes.find((candidate) => candidate.id === artist)!;
  const partners = graph.links
    .filter((link) => link.a === artist || link.b === artist)
    .map((link) => ({ id: link.a === artist ? link.b : link.a, weight: link.weight, strength: link.strength, mine: link.mine, theirs: link.theirs }))
    .sort((x, y) => y.weight - x.weight || y.strength - x.strength || x.id.localeCompare(y.id));
  const appearances = events
    .filter(({ event }) => event.artists?.includes(artist))
    .sort((x, y) => y.event.date.localeCompare(x.event.date));
  const formatDate = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(localeTag, { month: "short", day: "numeric", year: "numeric" });

  return (
    <VStack gap="3" alignItems="stretch">
      <HStack justifyContent="space-between" alignItems="flex-start" gap="2">
        <Box minW="0">
          <Text as="h3" fontWeight="semibold" fontSize="lg" lineClamp="2">{artist}</Text>
          <Text size="sm" color="fg.muted">
            {locale === "ja" ? `${node.count}件` : `${node.count} ${node.count === 1 ? "event" : "events"}`}
            {comparing && (locale === "ja" ? ` · ${nameA}: ${node.mine}件、${nameB}: ${node.theirs}件${node.both ? `、共通 ${node.both}件` : ""}` : ` · ${nameA} ${node.mine}, ${nameB} ${node.theirs}${node.both ? `, together ${node.both}` : ""}`)}
          </Text>
        </Box>
        <IconButton size="sm" variant="ghost" aria-label={t("Clear selection", "選択を解除")} onClick={onClose}><X /></IconButton>
      </HStack>

      <VStack gap="1" alignItems="stretch">
        <Text as="h4" size="sm" fontWeight="semibold">{t("Performs with", "共演アーティスト")}</Text>
        {!partners.length && <Text size="sm" color="fg.muted">{t("No one else at these events, with the current filters.", "現在の絞り込み条件では、ほかに共演者はいません。")}</Text>}
        {partners.slice(0, 6).map((partner) => (
          <styled.button key={partner.id} type="button" display="flex" alignItems="center" w="full" onClick={() => onSelect(partner.id)} justifyContent="space-between" gap="3" py="1.5" cursor="pointer" textAlign="left" borderBottomWidth="1px" borderColor="border.subtle" _hover={{ bg: "bg.subtle" }}>
            <Text size="sm" truncate>{partner.id}</Text>
            <Text size="xs" color="fg.muted" whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
              {partner.weight}× · {locale === "ja" ? `近さ ${Math.round(partner.strength * 100)}%` : `${Math.round(partner.strength * 100)}% close`}
            </Text>
          </styled.button>
        ))}
        {partners.length > 6 && <Text size="xs" color="fg.muted">{t(`and ${partners.length - 6} more`, `ほか${partners.length - 6}組`)}</Text>}
      </VStack>

      <VStack gap="1" alignItems="stretch">
        <Text as="h4" size="sm" fontWeight="semibold">{t("Events", "イベント")}</Text>
        <VStack as="ul" gap="0" alignItems="stretch">
          {appearances.slice(0, 4).map(({ event, mine, theirs }) => (
            <HStack as="li" key={event.href} gap="2" alignItems="flex-start" py="1.5" borderBottomWidth="1px" borderColor="border.subtle">
              {comparing && (
                <Box mt="1.5" w="2.5" h="2.5" borderRadius="full" flexShrink="0" title={mine && theirs ? t("Both of you", "2人とも") : mine ? nameA : nameB}
                  style={{ background: mine && theirs ? SIDE_COLORS.both : mine ? SIDE_COLORS.mine : SIDE_COLORS.theirs }} />
              )}
              <Box minW="0">
                <styled.a href={`https://www.eventernote.com${event.href}`} target="_blank" rel="noopener noreferrer" fontSize="sm" _hover={{ textDecoration: "underline" }}>{event.name}</styled.a>
                <Text size="xs" color="fg.muted">{formatDate(event.date)} @ {event.place}</Text>
              </Box>
            </HStack>
          ))}
        </VStack>
        {appearances.length > 4 && <Text size="xs" color="fg.muted">{t(`and ${appearances.length - 4} more`, `ほか${appearances.length - 4}件`)}</Text>}
      </VStack>
    </VStack>
  );
}
