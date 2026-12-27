import { Box, HStack, VStack } from 'styled-system/jsx';
import { TriangleAlert } from 'lucide-react';
import { Button } from '~/components/ui/button';
import { Text } from '~/components/ui/text';
import { useLocale } from '~/contexts/LocaleContext';

interface DataNotesProps {
  missing: number;
  unverified: number;
  performersFailed: boolean;
  busy: boolean;
  onRetry: () => void;
}

export function DataNotes({ missing, unverified, performersFailed, busy, onRetry }: DataNotesProps) {
  const { t } = useLocale();
  const notes = [
    missing > 0 && t(
      `Eventernote counts ${missing} more ${missing === 1 ? 'event' : 'events'} here but does not show us which. The totals may be too low by up to that many.`,
      `Eventernoteの件数にはあと${missing}件ありますが、内容を取得できませんでした。合計は最大でその件数だけ少ない可能性があります。`
    ),
    unverified > 0 && t(
      `Performers of ${unverified} ${unverified === 1 ? 'event' : 'events'} could not be read. Artist numbers may be too low.`,
      `${unverified}件のイベントの出演者を取得できませんでした。アーティストの数字は実際より少ない可能性があります。`
    ),
    performersFailed && t(
      'Performers could not be loaded. Everything without artists is complete.',
      '出演者を読み込めませんでした。アーティスト以外の数字はそろっています。'
    )
  ].filter((note): note is string => !!note);
  if (!notes.length) return null;

  return (
    <HStack role="alert" gap="3" alignItems="flex-start" px="4" py="3" borderWidth="1px" borderColor="border.default" borderRadius="lg" bg="bg.subtle">
      <Box flexShrink="0" mt="0.5" color="fg.muted"><TriangleAlert size={18} aria-hidden /></Box>
      <VStack gap="1" alignItems="flex-start" flex="1" minW="0">
        {notes.map(note => <Text key={note} size="sm">{note}</Text>)}
      </VStack>
      <Button size="sm" variant="outline" flexShrink="0" disabled={busy} onClick={onRetry}>{t('Try again', '再試行')}</Button>
    </HStack>
  );
}
