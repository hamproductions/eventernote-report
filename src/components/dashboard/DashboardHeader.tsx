import { useEffect, useRef, useState, type ReactNode } from "react";
import { Portal } from "@ark-ui/react/portal";
import { Download, Ellipsis, LogOut, Moon, ReceiptText, RefreshCw, Sun, Users } from "lucide-react";
import { HStack, VStack, Box, styled } from "styled-system/jsx";
import { css } from "styled-system/css";
import { Button } from "~/components/ui/button";
import { IconButton } from "~/components/ui/icon-button";
import { Menu } from "~/components/ui/menu";
import { InfoTip } from "./InfoTip";
import { UserSwitcher } from "./UserSwitcher";
import type { RecentUser } from "~/contexts/ReportContext";
import { Text } from "~/components/ui/text";
import { useLocale } from "~/contexts/LocaleContext";

interface UserProfileData {
  username: string;
  displayName: string;
  following: number;
  followers: number;
  totalEvents: number;
}

export const DASHBOARD_SECTIONS = [
  ["overview", "Overview", "概要", "Overview", "概要"],
  ["activity", "Activity", "活動", "Activity", "活動"],
  ["artists", "Artists & venues", "アーティスト・会場", "Artists", "アーティスト"],
  ["connections", "Connections", "つながり", "Links", "つながり"],
  ["events", "Events", "イベント", "Events", "イベント"]
] as const;

interface DashboardHeaderProps {
  view: 'report' | 'upcoming';
  onViewChange: (view: 'report' | 'upcoming') => void;
  userId: string;
  colorMode: string | null | undefined;
  userProfile?: UserProfileData | null;
  attendedCount?: number;
  favoritesOnly: boolean;
  filters: ReactNode;
  showSections: boolean;
  onOpenReceipt: () => void;
  onOpenCompare: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  recentUsers: RecentUser[];
  onSelectUser: (id: string) => void;
  onForgetUser: (id: string) => void;
  onOpenPeople: (tab: "following" | "followers") => void;
  onExportStats: () => void;
  onToggleColorMode: () => void;
  onChangeUser: () => void;
}

function usePinnedOffset() {
  const headerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const header = headerRef.current;
    const nav = navRef.current;
    if (!header || !nav) return;
    const narrow = window.matchMedia("(max-width: 767px)");
    const update = () => {
      setOffset(narrow.matches ? nav.offsetTop : 0);
      document.documentElement.style.setProperty("--header-pinned-height", `${narrow.matches ? nav.offsetHeight : header.offsetHeight}px`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(header);
    narrow.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      narrow.removeEventListener("change", update);
    };
  }, []);

  return { headerRef, navRef, offset };
}

function useActiveSection(enabled: boolean) {
  const [active, setActive] = useState<string>(DASHBOARD_SECTIONS[0][0]);

  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-pinned-height")) || 0;
        let current: string = DASHBOARD_SECTIONS[0][0];
        for (const [id] of DASHBOARD_SECTIONS) {
          const element = document.getElementById(id);
          if (element && element.getBoundingClientRect().top <= offset + 32) current = id;
        }
        setActive(current);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [enabled]);

  return active;
}

export function DashboardHeader({
  view,
  onViewChange,
  userId,
  colorMode,
  userProfile,
  attendedCount,
  favoritesOnly,
  filters,
  showSections,
  onOpenReceipt,
  onOpenCompare,
  onRefresh,
  refreshing,
  recentUsers,
  onSelectUser,
  onForgetUser,
  onOpenPeople,
  onExportStats,
  onToggleColorMode,
  onChangeUser
}: DashboardHeaderProps) {
  const { locale, setLocale, t } = useLocale();
  const active = useActiveSection(showSections);
  const { headerRef, navRef, offset } = usePinnedOffset();

  return (
    <Box
      as="header"
      ref={headerRef}
      position="sticky"
      style={{ top: -offset }}
      zIndex="20"
      mx={{ base: "-4", md: "-8" }}
      px={{ base: "4", md: "8" }}
      pt={{ base: "3", md: "4" }}
      bg="bg.default"
      borderBottomWidth="1px"
      borderColor="border.subtle"
    >
      <VStack gap="3" alignItems="stretch" maxW="1400px" mx="auto">
        <HStack justifyContent="space-between" alignItems="center" gap="3">
          <VStack gap="0.5" alignItems="flex-start" minW="0">
            <Text as="span" size="xs" fontWeight="medium" color="fg.muted">
              {t("Eventernote Reports", "Eventernote レポート")}
            </Text>
            <HStack gap="2" alignItems="baseline" minW="0">
              <UserSwitcher
                userId={userId}
                label={userProfile?.displayName || userProfile?.username || userId}
                recentUsers={recentUsers}
                onSelect={onSelectUser}
                onForget={onForgetUser}
              />
              {attendedCount !== undefined && (
                <Text size="sm" color="fg.muted" whiteSpace="nowrap" hideBelow="sm">
                  {t(`${attendedCount} events attended${favoritesOnly ? " with favorites" : ""}`, `参加したイベント ${attendedCount}件${favoritesOnly ? "（お気に入り出演あり）" : ""}`)}
                </Text>
              )}
            </HStack>
          </VStack>
          <HStack gap="2" flexShrink="0">
            <Button size="sm" onClick={onOpenReceipt} display={view === 'upcoming' ? 'none' : undefined}>
              <ReceiptText /> <Box as="span" hideBelow="sm">{t("Print receipt", "参加記録を印刷")}</Box><Box as="span" hideFrom="sm">{t("Receipt", "記録")}</Box>
            </Button>
            <Button size="sm" variant="outline" onClick={onOpenCompare} hideBelow="md" display={view === 'upcoming' ? 'none' : undefined}>
              <Users /> {t("Compare", "比較")}
            </Button>
            <Button size="sm" variant="outline" onClick={onExportStats} hideBelow="lg" display={view === 'upcoming' ? 'none' : undefined}>
              <Download /> {t("Save image", "画像を保存")}
            </Button>
            <HStack gap="1" hideBelow="md">
              <IconButton size="sm" variant="ghost" aria-label={t("Reload from Eventernote", "Eventernoteから再読み込み")} title={t("Reload from Eventernote (picks up registrations you just changed)", "Eventernoteから再読み込み（変更した参加登録を反映します）")} onClick={onRefresh} disabled={refreshing} aria-busy={refreshing} display={view === 'upcoming' ? 'none' : undefined}>
                <RefreshCw className={refreshing ? css({ animation: "spin" }) : undefined} />
              </IconButton>
              <IconButton size="sm" variant="ghost" aria-label={colorMode === "dark" ? t("Switch to light mode", "ライトモードに切り替え") : t("Switch to dark mode", "ダークモードに切り替え")} onClick={onToggleColorMode}>
                {colorMode === "dark" ? <Sun /> : <Moon />}
              </IconButton>
              <IconButton size="sm" variant="ghost" aria-label={t("Change user", "ユーザーを変更")} title={t("Change user", "ユーザーを変更")} onClick={onChangeUser}>
                <LogOut />
              </IconButton>
            </HStack>
            <Menu.Root
              positioning={{ placement: "bottom-end" }}
              onSelect={(details) => {
                if (details.value === "compare") onOpenCompare();
                if (details.value === "save") onExportStats();
                if (details.value === "reload") onRefresh();
                if (details.value === "theme") onToggleColorMode();
                if (details.value === "user") onChangeUser();
              }}
            >
              <Menu.Trigger asChild>
                <IconButton size="sm" variant="outline" aria-label={t("More actions", "その他の操作")} hideFrom={view === 'upcoming' ? 'md' : 'lg'}>
                  <Ellipsis />
                </IconButton>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content minW="52">
                    {view === 'report' && <Menu.Item gap="2" value="compare" hideFrom="md"><Users /> {t("Compare with someone", "ほかの人と比較")}</Menu.Item>}
                    {view === 'report' && <Menu.Item gap="2" value="save"><Download /> {t("Save image", "画像を保存")}</Menu.Item>}
                    {view === 'report' && <Menu.Item gap="2" value="reload" hideFrom="md" disabled={refreshing}><RefreshCw /> {t("Reload from Eventernote", "Eventernoteから再読み込み")}</Menu.Item>}
                    <Menu.Item gap="2" value="theme" hideFrom="md">{colorMode === "dark" ? <Sun /> : <Moon />} {colorMode === "dark" ? t("Light mode", "ライトモード") : t("Dark mode", "ダークモード")}</Menu.Item>
                    <Menu.Item gap="2" value="user" hideFrom="md"><LogOut /> {t("Change user", "ユーザーを変更")}</Menu.Item>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          </HStack>
        </HStack>

        <Button asChild variant="outline" size="md" alignSelf="flex-start">
          <a href={`/eventernote-matome?user=${encodeURIComponent(userId)}&lang=${locale}${favoritesOnly ? "&favorites=only" : ""}`}>イベノまとめ</a>
        </Button>

        {view === 'report' && userProfile && (
          <HStack gap="1" flexWrap="wrap" fontSize="xs" color="fg.muted">
            <styled.button type="button" onClick={() => onOpenPeople("following")} display="inline-flex" alignItems="center" minH={{ base: "11", md: "auto" }} cursor="pointer" textDecoration="underline" textDecorationColor="fg.subtle" textUnderlineOffset="3px" _hover={{ color: "fg.default" }}>
              {t(`${userProfile.following} following`, `フォロー ${userProfile.following}人`)}
            </styled.button>
            <span aria-hidden>·</span>
            <styled.button type="button" onClick={() => onOpenPeople("followers")} display="inline-flex" alignItems="center" minH={{ base: "11", md: "auto" }} cursor="pointer" textDecoration="underline" textDecorationColor="fg.subtle" textUnderlineOffset="3px" _hover={{ color: "fg.default" }}>
              {t(`${userProfile.followers} followers`, `フォロワー ${userProfile.followers}人`)}
            </styled.button>
            <Box as="span" hideBelow="md" display="inline-flex" alignItems="center">
              <span aria-hidden>·&nbsp;</span>{t(`${userProfile.totalEvents} registrations`, `参加登録 ${userProfile.totalEvents}件`)}
              <InfoTip label={t("Registrations", "参加登録")}>{t("Every event on the Eventernote profile, for all years and including upcoming ones. The report counts the events in the selected range up to today.", "Eventernoteプロフィールにある全期間のイベント数で、今後の予定も含みます。このレポートでは、選択した期間のうち今日までのイベントを集計します。")}</InfoTip>
            </Box>
          </HStack>
        )}

        <HStack gap="2" aria-label={t("Dashboard view", "表示画面")} pb={view === 'upcoming' ? '3' : '0'}>
          <Button size="sm" variant={view === 'report' ? 'solid' : 'ghost'} aria-pressed={view === 'report'} onClick={() => onViewChange('report')}>{t("Report", "レポート")}</Button>
          <Button size="sm" variant={view === 'upcoming' ? 'solid' : 'ghost'} aria-pressed={view === 'upcoming'} onClick={() => onViewChange('upcoming')}>{t("Upcoming", "今後の予定")}</Button>
          <HStack role="group" aria-label={t("Language", "言語")} gap="0.5">
            <Button size="xs" variant={locale === "en" ? "solid" : "ghost"} aria-pressed={locale === "en"} onClick={() => setLocale("en")}>EN</Button>
            <Button size="xs" variant={locale === "ja" ? "solid" : "ghost"} aria-pressed={locale === "ja"} onClick={() => setLocale("ja")}>日本語</Button>
          </HStack>

        </HStack>

        {view === 'report' && filters}

        <HStack as="nav" ref={navRef} aria-label={t("Report sections", "レポートのセクション")} gap="1" overflowX="auto" mb="-1px" visibility={showSections ? "visible" : "hidden"} display={view === 'upcoming' ? 'none' : 'flex'}>
          {DASHBOARD_SECTIONS.map(([id, labelEn, labelJa, shortEn, shortJa]) => (
            <styled.a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              px={{ base: "2", md: "3" }}
              py="3"
              fontSize="sm"
              fontWeight="medium"
              whiteSpace="nowrap"
              color={active === id ? "fg.default" : "fg.muted"}
              borderBottomWidth="2px"
              borderColor={active === id ? "colorPalette.default" : "transparent"}
              _hover={{ color: "fg.default" }}
            >
              <Box as="span" hideBelow="sm">{t(labelEn, labelJa)}</Box>
              <Box as="span" hideFrom="sm">{t(shortEn, shortJa)}</Box>
            </styled.a>
          ))}
        </HStack>
      </VStack>
    </Box>
  );
}
