import type { SessionUser } from "@onde/core/api/auth";
import { CHOOSE_WARNING, POST_TEXT, reportAccess } from "@onde/core/reporting";
import { POSTS, type Post } from "@onde/core/types";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/button";
import { logOutTeam, startReporting, useReporting } from "@/hooks/use-reporting";
import { loadTeam, useTeam } from "@/hooks/use-team";
import { colors, fonts, spacing, type } from "@/theme";

import { ActiveReporting } from "./active-reporting";
import { TeamLoginForm } from "./login-form";
import { Choice, dark, Notice, OutlineButton, POST_COLOR } from "./ui";

/** The team's part of the app: log in with an email and report the parade's position. Only in Spanish. */
export function TeamScreen() {
  const team = useTeam();

  useEffect(() => {
    if (team.state === "loading") void loadTeam();
  }, [team.state]);

  return (
    <KeyboardAvoidingView
      behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.ink }}
    >
      <StatusBar style="light" />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg }}
      >
        {team.state === "loading" && <Text style={{ ...type.body, color: dark.muted }}>Cargando…</Text>}
        {team.state === "offline" && (
          <>
            <Notice>Sin conexión con el servidor.</Notice>
            <OutlineButton title="Probar otra vez" onPress={() => void loadTeam()} />
          </>
        )}
        {team.state === "out" && <TeamLoginForm expired={team.expired} />}
        {team.state === "in" && <ReportingView user={team.user} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ReportingView({ user }: { user: SessionUser }) {
  const r = useReporting();
  const access = reportAccess(user);
  const [chosen, setChosen] = useState<Post | null>(null);

  if (access.kind === "none") {
    return (
      <>
        <Text accessibilityRole="header" style={{ ...type.title, color: colors.paper }}>
          Tu usuario no tiene un puesto asignado
        </Text>
        <Text style={{ ...type.body, color: dark.muted }}>
          {user.name}: pedile al coordinador que te asigne cabeza, mitad o cola.
        </Text>
        <OutlineButton title="Salir" onPress={() => void logOutTeam()} />
      </>
    );
  }

  // Coming back to the screen while reporting: the post is the one being sent.
  const post = access.kind === "assigned" ? access.post : r.active ? r.post : chosen;

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        {post && <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: colors.white, backgroundColor: POST_COLOR[post] }} />}
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: dark.muted }}>{user.name}</Text>
          <Text accessibilityRole="header" style={{ ...type.title, color: colors.paper }}>
            {post ? POST_TEXT[post].name : "Elegí tu puesto"}
          </Text>
        </View>
        {!r.active && <OutlineButton title="Salir" onPress={() => void logOutTeam()} />}
      </View>

      {r.active ? (
        <ActiveReporting r={r} />
      ) : (
        <>
          {access.kind === "choose" && (
            <View style={{ gap: spacing.md }}>
              <Text style={{ ...type.headline, color: colors.paper }}>¿Qué parte del desfile vas a reportar?</Text>
              <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                {POSTS.map((p) => (
                  <Choice key={p} label={POST_TEXT[p].name} color={POST_COLOR[p]} checked={chosen === p} onPress={() => setChosen(p)} />
                ))}
              </View>
              <Notice>{CHOOSE_WARNING}</Notice>
            </View>
          )}
          {post && <Text style={{ ...type.headline, color: colors.paper }}>{POST_TEXT[post].help}</Text>}
          <Text style={{ ...type.body, color: dark.muted }}>
            Tu ubicación sale sola cada 20 segundos, también con la pantalla bloqueada. Si el desfile se para o arranca, tocá «Estoy
            aquí». Llevá batería externa.
          </Text>
          <Button
            title="Empezar a reportar"
            variant="brand"
            disabled={post === null}
            onPress={() => void startReporting(access.kind === "choose" ? post : null)}
          />
        </>
      )}
    </>
  );
}
