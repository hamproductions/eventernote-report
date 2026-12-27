import type { FormEvent } from 'react';
import { Box, VStack, HStack } from 'styled-system/jsx';
import { css } from 'styled-system/css';
import { Button } from '~/components/ui/button';
import * as Card from '~/components/ui/styled/card';
import { Heading } from '~/components/ui/heading';
import { Text } from '~/components/ui/text';
import { useLocale } from '~/contexts/LocaleContext';
import type { RecentUser } from '~/contexts/ReportContext';

interface DashboardUserEntryProps {
  inputValue: string;
  invalid: boolean;
  recentUsers: RecentUser[];
  onInputValueChange: (value: string) => void;
  onSelectUser: (id: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function DashboardUserEntry({
  inputValue,
  invalid,
  recentUsers,
  onInputValueChange,
  onSelectUser,
  onSubmit
}: DashboardUserEntryProps) {
  const { locale, setLocale, t } = useLocale();

  return (
    <Box bg="bg.default" colorPalette="blue" minH="100vh" display="flex" alignItems="center" justifyContent="center" p={{ base: '6', md: '8' }}>
      <VStack gap="8" alignItems="stretch" maxW="550px" w="full">
        <VStack gap="3" alignItems="center" textAlign="center">
          <Heading size="4xl" color="fg.default">{t("Eventernote Reports", "イベノまとめ")}</Heading>
          <Text size="md" color="fg.muted" maxW="400px">
            {t("Your Eventernote history, with charts and a printable receipt", "Eventernoteの参加履歴をグラフやレシートで振り返れます。")}
          </Text>
          <HStack gap="2" justifyContent="center">
            <Button size="sm" variant={locale === 'en' ? 'outline' : 'ghost'} onClick={() => setLocale('en')}>EN</Button>
            <Button size="sm" variant={locale === 'ja' ? 'outline' : 'ghost'} onClick={() => setLocale('ja')}>日本語</Button>
          </HStack>
        </VStack>

        <Card.Root>
          <Card.Header>
            <Card.Title>{t("Open your report", "レポートを表示")}</Card.Title>
          </Card.Header>
          <Card.Body>
            {recentUsers.length > 0 && (
              <VStack gap="2" alignItems="stretch" mb="6">
                <Text size="sm" fontWeight="medium">{t("Recent", "最近使ったユーザー")}</Text>
                <HStack gap="2" flexWrap="wrap">
                  {recentUsers.map((user) => (
                    <Button key={user.id} variant="outline" size="sm" onClick={() => onSelectUser(user.id)}>
                      {user.name}{user.name !== user.id ? ` (@${user.id})` : ''}
                    </Button>
                  ))}
                </HStack>
              </VStack>
            )}
            <form onSubmit={onSubmit} style={{ width: '100%' }}>
              <VStack gap="6" alignItems="stretch">
                <VStack gap="3" alignItems="stretch">
                  <label htmlFor="user-id" className={css({ fontSize: 'sm', fontWeight: 'medium', color: 'fg.default' })}>
                    {t("Eventernote user ID or profile URL", "EventernoteのユーザーIDまたはプロフィールURL")}
                  </label>
                  <input
                    id="user-id"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    type="text"
                    aria-invalid={invalid}
                    aria-describedby={invalid ? "user-id-error" : undefined}
                    value={inputValue}
                    onChange={(event) => onInputValueChange(event.target.value)}
                    placeholder={t("HamP_punipuni or eventernote.com/users/HamP_punipuni", "HamP_punipuni または eventernote.com/users/HamP_punipuni")}
                    className={css({
                      w: 'full',
                      p: '3.5',
                      borderRadius: 'md',
                      borderWidth: '1px',
                      borderColor: 'border.control',
                      bg: 'bg.default',
                      color: 'fg.default',
                      fontSize: 'md',
                      transition: 'all 0.2s',
                      _hover: {
                        borderColor: 'fg.muted'
                      },
                      _focus: {
                        outline: 'none',
                        borderColor: 'colorPalette.default',
                        ring: '2px',
                        ringColor: 'colorPalette.default',
                        ringOffset: '2px'
                      },
                      _placeholder: {
                        color: 'fg.subtle'
                      }
                    })}
                  />
                  {invalid && (
                    <Text id="user-id-error" size="sm" color="fg.error" role="alert">
                      {t("That looks like a display name. Enter the ID from your profile URL, in Latin letters and numbers.", "表示名のようです。プロフィールURLにある半角英数字のIDを入力してください。")}
                    </Text>
                  )}
                  <Text size="xs" color="fg.muted">
                    {t("The ID is the last part of your profile URL:", "プロフィールURLの末尾がユーザーIDです:")} eventernote.com/users/<b>ID</b>
                  </Text>
                </VStack>

                <Button
                  type="submit"
                  w="full"
                  size="lg"
                  colorPalette="blue"
                  disabled={!inputValue.trim()}
                  className={css({
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent'
                  })}
                >
                  {t("Show my report", "レポートを表示")}
                </Button>
              </VStack>
            </form>
          </Card.Body>
        </Card.Root>

        <Text size="xs" color="fg.subtle" textAlign="center">
          {t("Not affiliated with Eventernote. Data is read from public profiles.", "Eventernoteとは無関係のサービスです。公開プロフィールの情報を表示します。")}
        </Text>
      </VStack>
    </Box>
  );
}
