import {
  Montserrat_400Regular,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
  Montserrat_900Black,
  useFonts,
} from "@expo-google-fonts/montserrat";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";

import { loadAccount } from "@/hooks/use-account";
import { stopLeftoverReporting } from "@/hooks/use-reporting";
import { useLanguage } from "@/i18n";
import { Onboarding, hasSeenOnboarding } from "@/screens/onboarding";
import { colors, fonts } from "@/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Montserrat_400Regular,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
    Montserrat_900Black,
  });
  // Without the font the app still works, in the system's.
  const ready = loaded || error !== null;
  const { t } = useLanguage();
  const [onboarded, setOnboarded] = useState(hasSeenOnboarding);

  // The account is read once at launch; the Account tab and the onboarding share it.
  useEffect(() => {
    void loadAccount();
    void stopLeftoverReporting();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  if (!onboarded) {
    return (
      <>
        <StatusBar style="light" />
        <Onboarding onDone={() => setOnboarded(true)} />
      </>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="privacy"
          options={{
            headerShown: true,
            title: t("menu.privacy"),
            headerBackTitle: t("onb.back"),
            headerTintColor: colors.ink,
            headerStyle: { backgroundColor: colors.paper3 },
            headerTitleStyle: { fontFamily: fonts.bold },
          }}
        />
        <Stack.Screen
          name="team"
          options={{
            headerShown: true,
            title: t("team.title"),
            headerBackTitle: t("onb.back"),
            headerTintColor: colors.paper,
            headerStyle: { backgroundColor: colors.ink },
            headerTitleStyle: { fontFamily: fonts.bold },
          }}
        />
      </Stack>
    </>
  );
}
