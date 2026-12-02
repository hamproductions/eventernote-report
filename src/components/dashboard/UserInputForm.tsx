import { useState } from "react";
import { Box, VStack } from "styled-system/jsx";
import { css } from "styled-system/css";
import { Button } from "~/components/ui/button";
import * as Card from "~/components/ui/styled/card";
import { Heading } from "~/components/ui/heading";
import { Text } from "~/components/ui/text";
import { useLocale } from "~/contexts/LocaleContext";

interface UserInputFormProps {
  onSubmit: (userId: string) => void;
}

export function UserInputForm({ onSubmit }: UserInputFormProps) {
  const { t } = useLocale();
  const [inputValue, setInputValue] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(inputValue);
  };

  return (
    <Box
      bg="bg.default"
      colorPalette="blue"
      minH="100vh"
      display="flex"
      alignItems="center"
      justifyContent="center"
      p={{ base: "6", md: "8" }}
    >
      <VStack gap="8" alignItems="stretch" maxW="550px" w="full">
        <VStack gap="3" alignItems="center" textAlign="center">
          <Heading size="4xl" color="fg.default">
            {t("Eventernote Reports", "Eventernote レポート")}
          </Heading>
          <Text size="md" color="fg.muted" maxW="400px">
            {t("Look back on your live music history and see the patterns in it.", "ライブの記録を振り返って、参加の傾向を見つけましょう。")}
          </Text>
        </VStack>

        <Card.Root>
          <Card.Header>
            <Card.Title>{t("Get started", "はじめる")}</Card.Title>
            <Card.Description>
              {t("Enter your Eventernote user ID to build your report.", "EventernoteのユーザーIDを入力して、レポートを作成します。")}
            </Card.Description>
          </Card.Header>
          <Card.Body>
            <form onSubmit={handleSubmit} style={{ width: "100%" }}>
              <VStack gap="6" alignItems="stretch">
                <VStack gap="3" alignItems="stretch">
                  <Text size="sm" fontWeight="medium" color="fg.default">
                    {t("Eventernote user ID", "EventernoteのユーザーID")}
                  </Text>
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={t("e.g. HamP_punipuni", "例：HamP_punipuni")}
                    className={css({
                      w: "full",
                      p: "3.5",
                      borderRadius: "md",
                      borderWidth: "1px",
                      borderColor: "border.default",
                      bg: "bg.default",
                      color: "fg.default",
                      fontSize: "md",
                      transition: "all 0.2s",
                      _hover: {
                        borderColor: "border.emphasized"
                      },
                      _focus: {
                        outline: "none",
                        borderColor: "colorPalette.default",
                        ring: "2px",
                        ringColor: "colorPalette.default",
                        ringOffset: "2px"
                      },
                      _placeholder: {
                        color: "fg.subtle"
                      }
                    })}
                  />
                  <Text size="xs" color="fg.muted">
                    {t("You can find your user ID in your Eventernote profile URL.", "ユーザーIDはEventernoteのプロフィールURLで確認できます。")}
                  </Text>
                </VStack>

                <Button
                  type="submit"
                  w="full"
                  size="lg"
                  colorPalette="blue"
                  disabled={!inputValue.trim()}
                >
                  {t("Build report", "レポートを作成")}
                </Button>
              </VStack>
            </form>
          </Card.Body>
        </Card.Root>

        <Text size="xs" color="fg.subtle" textAlign="center">
          {t("Your data is fetched from Eventernote and cached for five minutes.", "Eventernoteからデータを取得し、5分間キャッシュします。")}
        </Text>
      </VStack>
    </Box>
  );
}
