import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { Box, HStack, VStack, styled } from "styled-system/jsx";
import { css } from "styled-system/css";
import { Drawer } from "~/components/ui/drawer";
import { IconButton } from "~/components/ui/icon-button";
import { Text } from "~/components/ui/text";
import { LoadingStatus } from "./LoadingStatus";
import { PillGroup } from "./PillGroup";
import { useLocale } from "~/contexts/LocaleContext";

interface ConnectedUser {
  userId: string;
  iconUrl: string | null;
}

export type PeopleTab = "following" | "followers";

export function PeopleDrawer({ open, tab, userId, expected, onTabChange, onOpenChange, onSelect }: {
  open: boolean;
  tab: PeopleTab;
  userId: string;
  expected?: { following: number; followers: number };
  onTabChange: (tab: PeopleTab) => void;
  onOpenChange: (open: boolean) => void;
  onSelect: (userId: string) => void;
}) {
  const { t } = useLocale();
  const [filter, setFilter] = useState("");
  const { data, isLoading, error } = useQuery<{ following: ConnectedUser[]; followers: ConnectedUser[] }>({
    queryKey: ["connections", userId],
    queryFn: async () => {
      const res = await fetch(`/api/user-profile/${encodeURIComponent(userId)}/connections`);
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || t("Failed to load followers", "フォロワーを読み込めませんでした"));
      return result.data;
    },
    enabled: open,
    staleTime: 1000 * 60 * 60,
    retry: false
  });

  const users = data?.[tab] || [];
  const query = filter.trim().toLowerCase();
  const shown = query ? users.filter((user) => user.userId.toLowerCase().includes(query)) : users;
  const expectedCount = expected?.[tab];

  return (
    <Drawer.Root open={open} onOpenChange={(details) => onOpenChange(details.open)} lazyMount>
      <Drawer.Backdrop />
      <Drawer.Positioner w={{ base: "full", sm: "420px" }} maxW="100vw">
        <Drawer.Content colorPalette="blue">
          <Drawer.Header>
            <HStack justifyContent="space-between" alignItems="flex-start">
              <Box>
                <Drawer.Title>{t("People", "つながり")}</Drawer.Title>
                <Drawer.Description>{t("Pick someone to open their report. Back returns here.", "ユーザーを選ぶと、その人のレポートを開きます。戻るとここに戻れます。")}</Drawer.Description>
              </Box>
              <Drawer.CloseTrigger asChild position="static">
                <IconButton aria-label={t("Close people", "一覧を閉じる")} variant="ghost" size="sm">
                  <X />
                </IconButton>
              </Drawer.CloseTrigger>
            </HStack>
          </Drawer.Header>
          <Drawer.Body>
            <VStack gap="4" alignItems="stretch">
              <PillGroup
                label={t("List", "一覧")}
                value={tab}
                options={[["following", t(`Following${expected ? ` ${expected.following}` : ""}`, `フォロー中${expected ? ` ${expected.following}人` : ""}`)], ["followers", t(`Followers${expected ? ` ${expected.followers}` : ""}`, `フォロワー${expected ? ` ${expected.followers}人` : ""}`)]] as const}
                onChange={onTabChange}
              />
              <input
                aria-label={t("Filter by user ID", "ユーザーIDで絞り込む")}
                placeholder={t("Filter by user ID", "ユーザーIDで絞り込む")}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className={css({ h: "11", px: "3", borderWidth: "1px", borderColor: "border.control", borderRadius: "md", bg: "bg.default", color: "fg.default", fontSize: "sm" })}
              />
              {isLoading && <LoadingStatus compact label={t("Loading people", "ユーザーを読み込み中")} />}
              {error && <Text size="sm" color="fg.error" role="alert">{t("Could not load this list.", "一覧を読み込めませんでした。")} {t("Close and reopen to retry.", "再試行するには、一度閉じてから開き直してください。")}</Text>}
              {data && expectedCount !== undefined && users.length < expectedCount && (
                <Text size="xs" color="fg.muted">{t(`Showing ${users.length} of ${expectedCount} listed on Eventernote.`, `Eventernoteに表示されている${expectedCount}人のうち、${users.length}人を表示しています。`)}</Text>
              )}
              {data && !shown.length && <Text size="sm" color="fg.muted">{query ? t("No one matches that filter.", "条件に一致する人はいません。") : tab === "following" ? t("Not following anyone yet.", "まだ誰もフォローしていません。") : t("No followers yet.", "フォロワーはいません。")}</Text>}
              <VStack as="ul" gap="1" alignItems="stretch">
                {shown.map((user) => (
                  <HStack as="li" key={user.userId} gap="1" borderRadius="md" _hover={{ bg: "bg.subtle" }}>
                    <styled.button
                      type="button"
                      onClick={() => onSelect(user.userId)}
                      display="flex"
                      alignItems="center"
                      gap="3"
                      flex="1"
                      minW="0"
                      px="2"
                      py="2"
                      textAlign="left"
                      cursor="pointer"
                      borderRadius="md"
                    >
                      {user.iconUrl ? (
                        <styled.img src={user.iconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" w="8" h="8" borderRadius="full" objectFit="cover" flexShrink="0" bg="bg.muted" />
                      ) : (
                        <Box w="8" h="8" borderRadius="full" bg="bg.muted" display="flex" alignItems="center" justifyContent="center" fontSize="xs" fontWeight="bold" color="fg.muted" flexShrink="0">
                          {user.userId.slice(0, 2).toUpperCase()}
                        </Box>
                      )}
                      <Box minW="0">
                        <Text size="sm" fontWeight="medium" truncate>{user.userId}</Text>
                        <Text size="xs" color="fg.muted">{t("Open report", "レポートを開く")}</Text>
                      </Box>
                    </styled.button>
                    <IconButton asChild variant="ghost" size="sm" aria-label={t(`${user.userId} on Eventernote`, `Eventernoteの${user.userId}さん`)}>
                      <a href={`https://www.eventernote.com/users/${encodeURIComponent(user.userId)}`} target="_blank" rel="noopener noreferrer">
                        <ExternalLink />
                      </a>
                    </IconButton>
                  </HStack>
                ))}
              </VStack>
            </VStack>
          </Drawer.Body>
        </Drawer.Content>
      </Drawer.Positioner>
    </Drawer.Root>
  );
}
