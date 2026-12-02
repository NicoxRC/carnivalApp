import { useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import { AppIcon, Wordmark } from "@/components/brand";
import { Button } from "@/components/button";
import { LanguageSwitch } from "@/components/language-switch";
import { useLanguage, type TextKey } from "@/i18n";
import { AccountForm } from "@/screens/account/account-form";
import { PrivacyScreen } from "@/screens/privacy";
import { readStored, writeStored } from "@/storage";
import { colors, fonts, spacing, type } from "@/theme";

const SEEN_KEY = "onde:onboarding-seen";

/** Whether this phone already went through the onboarding (finished or skipped). */
export function hasSeenOnboarding(): boolean {
  return readStored(SEEN_KEY, (v): v is true => v === true) === true;
}

export function markOnboardingSeen() {
  writeStored(SEEN_KEY, true);
}

const ROLES: { role: "head" | "middle" | "tail"; color: string; text: TextKey }[] = [
  { role: "head", color: colors.head, text: "onb.try.head" },
  { role: "middle", color: colors.middle, text: "onb.try.middle" },
  { role: "tail", color: colors.tail, text: "onb.try.tail" },
];

/** The parade as the map draws it: the stretch walked, the dots, and the dotted way still ahead. */
function ParadeDrawing() {
  return (
    <Svg width="100%" height={150} viewBox="0 0 320 150" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M20 120 C 80 120, 90 70, 160 70 S 240 30, 300 26" fill="none" stroke="#cdbb9c" strokeWidth={10} strokeLinecap="round" />
      <Path d="M160 70 S 240 30, 300 26" fill="none" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" strokeDasharray="0.1 10" />
      <Path d="M40 118 C 80 118, 95 72, 160 70" fill="none" stroke={colors.head} strokeWidth={10} strokeLinecap="round" />
      <Circle cx={40} cy={118} r={9} fill={colors.tail} stroke={colors.white} strokeWidth={3} />
      <Circle cx={95} cy={96} r={9} fill={colors.middle} stroke={colors.white} strokeWidth={3} />
      <Circle cx={160} cy={70} r={14} fill={colors.head} stroke={colors.white} strokeWidth={3.5} />
      <Path d="M156 63 l11 7 -11 7z" fill={colors.white} />
      <Circle cx={230} cy={44} r={16} fill="rgba(43,53,222,0.25)" />
      <Circle cx={230} cy={44} r={7} fill={colors.user} stroke={colors.white} strokeWidth={3} />
    </Svg>
  );
}

function TopBar({ onBack, onSkip }: { onBack: () => void; onSkip: () => void }) {
  const { t } = useLanguage();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 44 }}>
      <Pressable accessibilityRole="button" onPress={onBack} hitSlop={10}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink2 }}>{t("onb.back")}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onSkip} hitSlop={10}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink2, textDecorationLine: "underline" }}>{t("onb.skip")}</Text>
      </Pressable>
    </View>
  );
}

/**
 * The first launch: who we are, how to read the parade on the map, and the
 * optional account. Every screen can be skipped; it is shown only once.
 */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const [step, setStep] = useState(0);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const finish = () => {
    markOnboardingSeen();
    onDone();
  };

  if (step === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.brand }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: spacing.lg, gap: spacing.lg }}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md }}>
            <Text style={{ fontFamily: fonts.extraBold, fontSize: 12, letterSpacing: 2.4, color: "#d4d7ff", textTransform: "uppercase", textAlign: "center" }}>
              {t("home.about")}
            </Text>
            <AppIcon size={72} />
            <Wordmark size={72} color={colors.white} />
            <Text style={{ fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: "#eef0ff", textAlign: "center", maxWidth: 320 }}>
              {t("home.text")}
            </Text>
            <LanguageSwitch onDark />
          </View>
          <Button title={t("onb.start")} variant="brand" onPress={() => setStep(1)} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper3 }}>
      <KeyboardAvoidingView behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: spacing.lg, gap: spacing.lg }}>
          <TopBar onBack={() => setStep(step - 1)} onSkip={finish} />

          {step === 1 && (
            <>
              <View style={{ gap: spacing.sm }}>
                <Text accessibilityRole="header" style={type.display}>
                  {t("onb.read.title")}
                </Text>
                <Text style={{ ...type.body, color: colors.ink2 }}>{t("onb.read.text")}</Text>
              </View>
              <View style={{ borderRadius: 22, borderCurve: "continuous", backgroundColor: colors.paper2, paddingVertical: spacing.md }}>
                <ParadeDrawing />
              </View>
              <View style={{ gap: spacing.md }}>
                {ROLES.map((r) => (
                  <View key={r.role} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                    <View style={{ width: 14, height: 14, marginTop: 4, borderRadius: 7, backgroundColor: r.color, borderWidth: 2, borderColor: colors.white }} />
                    <Text style={{ ...type.body, flex: 1 }}>{t(r.text)}</Text>
                  </View>
                ))}
              </View>
              <View style={{ flex: 1 }} />
              <Button title={t("onb.next")} onPress={() => setStep(2)} />
            </>
          )}

          {step === 2 && (
            <>
              <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: colors.ink3, textAlign: "center" }}>{t("acc.lastStep")}</Text>
              <AccountForm onOpenPrivacy={() => setPrivacyOpen(true)} onDone={finish} />
              <Button title={t("acc.guest")} variant="secondary" onPress={finish} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={privacyOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPrivacyOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.paper3 }}>
          <View style={{ alignItems: "flex-end", padding: spacing.md }}>
            <Pressable accessibilityRole="button" onPress={() => setPrivacyOpen(false)} hitSlop={10}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.ink }}>{t("card.close")}</Text>
            </Pressable>
          </View>
          <PrivacyScreen />
        </View>
      </Modal>
    </SafeAreaView>
  );
}
