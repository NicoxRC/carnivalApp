import { useState } from "react";
import { Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { logInTeam } from "@/api/team";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { teamLoggedIn } from "@/hooks/use-team";
import { colors, spacing, type } from "@/theme";

import { Notice } from "./ui";

/** The team's way in: the email and password an admin gave them. */
export function TeamLoginForm({ expired }: { expired: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      teamLoggedIn(await logInTeam(email, password));
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Sin conexión con el servidor. Probá otra vez.");
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.md, padding: spacing.lg, borderRadius: 24, borderCurve: "continuous", backgroundColor: colors.paper3 }}>
      <Text accessibilityRole="header" style={type.title}>
        Entrada del equipo
      </Text>
      <Text style={type.body}>Entrá con el correo y la contraseña que te dio el coordinador. No es tu cuenta con número de celular.</Text>
      {expired && !error && <Notice>Tu sesión venció. Entrá otra vez.</Notice>}
      <Field
        label="Correo"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Field
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        autoCapitalize="none"
      />
      {error && <Notice tone="alert">{error}</Notice>}
      <Button title={busy ? "Entrando…" : "Entrar"} disabled={busy || !email.trim() || !password} onPress={() => void send()} />
    </View>
  );
}
