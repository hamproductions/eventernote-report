import { Text } from '~/components/ui/text';
import { useLocale } from '~/contexts/LocaleContext';

export const unreadEvents = (list?: { missing?: number; unverified?: number }) => (list?.missing ?? 0) + (list?.unverified ?? 0);

export function IncompleteNote({ count }: { count: number }) {
  const { t } = useLocale();
  if (!count) return null;
  return (
    <Text size="sm" role="alert">
      {t(
        `${count} ${count === 1 ? 'event' : 'events'} could not be read completely. These numbers may be too low.`,
        `${count}件のイベントを完全には読み込めませんでした。数字は実際より少ない可能性があります。`
      )}
    </Text>
  );
}
