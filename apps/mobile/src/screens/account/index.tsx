import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/button";
import { LanguageSwitch } from "@/components/language-switch";
import { Loading } from "@/components/load-states";
import { deleteAccount, loadAccount, logOut, useAccount } from "@/hooks/use-account";
import { useLanguage } from "@/i18n";
import { colors, fonts, spacing, type } from "@/theme";

import { AccountForm } from "./account-form";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={{ ...type.headline, fontSize: 15 }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Account: the optional account (create, log in, log out, delete), the language, the privacy page and the team's way in. */
export function AccountScreen() {
  const { t } = useLanguage();
  const account = useAccount();
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  useEffect(() => {
    if (account.state === "loading") void loadAccount();
  }, [account.state]);

  const openPrivacy = () => router.push("/privacy");

  const confirmDelete = () =>
    Alert.alert(t("menu.delete"), t("menu.deleteConfirm"), [
      { text: t("acc.cancel"), style: "cancel" },
      {
        text: t("menu.delete"),
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          setDeleteFailed(false);
          try {
            await deleteAccount();
          } catch {
            setDeleteFailed(true);
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);

  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.paper3 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, paddingTop: spacing.lg, gap: spacing.xl }}
      >
        {account.state === "loading" && <Loading />}

        {account.state === "in" && (
          <View style={{ gap: spacing.md }}>
            <Text accessibilityRole="header" style={type.display}>
              {t("acc.in.title", { name: account.account.name })}
            </Text>
            <Text style={{ ...type.body, color: colors.ink2 }}>{t("acc.in.text")}</Text>
            <View style={{ flexDirection: "row", justifyContent: "space-between", padding: spacing.md, borderRadius: 16, borderCurve: "continuous", backgroundColor: colors.white }}>
              <Text style={type.caption}>{t("acc.in.phone")}</Text>
              <Text selectable style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink, fontVariant: ["tabular-nums"] }}>
                {account.account.phone}
              </Text>
            </View>
            <Button title={t("menu.logOut")} variant="secondary" onPress={() => void logOut()} />
          </View>
        )}

        {(account.state === "out" || account.state === "offline") && (
          <View style={{ gap: spacing.md }}>
            {account.state === "offline" && (
              <Text accessibilityRole="alert" style={{ ...type.caption, color: colors.warnText }}>
                {t("acc.offline")}
              </Text>
            )}
            <AccountForm onOpenPrivacy={openPrivacy} />
          </View>
        )}

        <Section title={t("menu.language")}>
          <LanguageSwitch />
        </Section>

        <Pressable accessibilityRole="link" onPress={openPrivacy} hitSlop={8}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink, textDecorationLine: "underline" }}>{t("menu.privacy")}</Text>
        </Pressable>

        <Pressable accessibilityRole="link" onPress={() => router.push("/team")} hitSlop={8}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink, textDecorationLine: "underline" }}>{t("menu.team")}</Text>
        </Pressable>

        {account.state === "in" && (
          <View style={{ gap: spacing.sm }}>
            <Pressable accessibilityRole="button" onPress={confirmDelete} disabled={deleting} hitSlop={8}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.alert }}>{deleting ? t("acc.deleting") : t("menu.delete")}</Text>
            </Pressable>
            {deleteFailed && (
              <Text accessibilityRole="alert" style={{ ...type.caption, color: colors.alert }}>
                {t("menu.deleteFailed")}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
