import { usePageContext } from 'vike-react/usePageContext';
import { VStack } from 'styled-system/jsx';
import { Button } from '~/components/ui/button';
import { Heading } from '~/components/ui/heading';
import { Text } from '~/components/ui/text';
import { useLocale } from '~/contexts/LocaleContext';

export default function Page() {
  const { is404 } = usePageContext();
  const { t } = useLocale();
  return (
    <VStack as="main" minH="100vh" justifyContent="center" gap="4" p="6" textAlign="center" bg="bg.default" colorPalette="blue">
      <Heading size="2xl">{is404 ? t('This page does not exist', 'ページが見つかりません') : t('This page could not be shown', 'ページを表示できませんでした')}</Heading>
      <Text color="fg.muted">{t('Your report is one step away.', 'レポートは下のボタンから開けます。')}</Text>
      <Button asChild><a href="/">{t('Open Eventernote Reports', 'レポートを開く')}</a></Button>
    </VStack>
  );
}
