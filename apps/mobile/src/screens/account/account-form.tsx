import type { Account } from "@onde/core/api/accounts";
import { normalizePhone } from "@onde/core/phone";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { MIN_PASSWORD, logIn, signUp } from "@/api/account";
import { ApiError } from "@/api/client";
import { Button } from "@/components/button";
import { accountLoggedIn } from "@/hooks/use-account";
import { useLanguage, type Translator } from "@/i18n";
import { colors, fonts, radius, spacing, type } from "@/theme";

export type AccountMode = "signup" | "login";

/** What to say when the backend says no, in the language of the screen. */
function failureText(failure: unknown, mode: AccountMode, t: Translator, spanish: boolean): string {
  if (!(failure instanceof ApiError)) return t("acc.offline");
  if (mode === "login" && failure.status === 401) return t("acc.wrong");
  if (failure.status === 409) return t("acc.taken");
  if (failure.status === 429) return t("acc.tooMany");
  // The backend's own messages are in Spanish: shown as they come only in Spanish.
  if (failure.status === 400 && spanish && !failure.message.startsWith("Error ")) return failure.message;
  return t("acc.failed");
}

function Field({
  label,
  value,
  onChangeText,
  invalid = false,
  ...input
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  invalid?: boolean;
} & Omit<React.ComponentProps<typeof TextInput>, "value" | "onChangeText" | "style">) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: fonts.extraBold, fontSize: 14, color: colors.ink }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={colors.ink3}
        style={{
          minHeight: 52,
          paddingHorizontal: spacing.md,
          borderRadius: radius.lg,
          borderCurve: "continuous",
          borderWidth: 1.5,
          borderColor: invalid ? colors.alert : colors.line2,
          backgroundColor: colors.white,
          fontFamily: fonts.regular,
          fontSize: 16,
          color: colors.ink,
        }}
        {...input}
      />
    </View>
  );
}

interface Props {
  initialMode?: AccountMode;
  /** Opens the privacy page (where it is depends on the screen). */
  onOpenPrivacy: () => void;
  /** After the account is created or logged into. */
  onDone?: (account: Account) => void;
}

/** Create an account or log in with a phone number and a password. The account is optional. */
export function AccountForm({ initialMode = "signup", onOpenPrivacy, onDone }: Props) {
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<AccountMode>(initialMode);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signup = mode === "signup";
  const normalized = normalizePhone(phone);
  const phoneError = phoneTouched && phone.trim() !== "" && normalized === null;
  const missing = Math.max(0, MIN_PASSWORD - password.length);
  const ready = signup ? name.trim() !== "" && normalized !== null && missing === 0 && accepted : normalized !== null && password !== "";

  const send = async () => {
    setPhoneTouched(true);
    if (!ready || busy || normalized === null) return;
    setBusy(true);
    setError(null);
    try {
      const account = signup ? await signUp({ name: name.trim(), phone: normalized, password }) : await logIn(normalized, password);
      accountLoggedIn(account);
      onDone?.(account);
    } catch (failure) {
      setError(failureText(failure, mode, t, language === "es"));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(signup ? "login" : "signup");
    setError(null);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.sm }}>
        <Text accessibilityRole="header" style={type.display}>
          {t(signup ? "acc.signup.title" : "acc.login.title")}
        </Text>
        <Text style={{ ...type.body, color: colors.ink2 }}>{t(signup ? "acc.signup.text" : "acc.login.text")}</Text>
      </View>

      {signup && <Field label={t("acc.name")} value={name} onChangeText={setName} autoComplete="name" textContentType="name" maxLength={80} />}

      <View style={{ gap: 6 }}>
        <Field
          label={t("acc.phone")}
          value={phone}
          onChangeText={setPhone}
          onBlur={() => setPhoneTouched(true)}
          invalid={phoneError}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="300 123 4567"
        />
        {phoneError && <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: colors.alert }}>{t("acc.phone.invalid")}</Text>}
      </View>

      <View style={{ gap: 6 }}>
        <Field
          label={t("acc.password")}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoComplete={signup ? "new-password" : "current-password"}
          textContentType={signup ? "newPassword" : "password"}
          autoCapitalize="none"
        />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm }}>
          {signup ? (
            <Text accessibilityLiveRegion="polite" style={{ ...type.caption, color: missing === 0 ? colors.ok : colors.ink3 }}>
              {missing === 0 ? t("acc.password.ok") : missing === 1 ? t("acc.password.missingOne") : t("acc.password.missing", { n: missing })}
            </Text>
          ) : (
            <View />
          )}
          <Pressable accessibilityRole="button" onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: colors.ink2 }}>
              {t(showPassword ? "acc.password.hide" : "acc.password.show")}
            </Text>
          </Pressable>
        </View>
      </View>

      {signup && (
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={t("acc.privacy.accept")}
            accessibilityState={{ checked: accepted }}
            onPress={() => setAccepted((v) => !v)}
            hitSlop={8}
            style={{
              width: 26,
              height: 26,
              borderRadius: 7,
              borderWidth: 2,
              borderColor: accepted ? colors.ink : colors.line2,
              backgroundColor: accepted ? colors.ink : colors.white,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {accepted && <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colors.middle }} />}
          </Pressable>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ ...type.body, fontSize: 14, color: colors.ink2 }}>{t("acc.privacy.accept")}</Text>
            <Pressable accessibilityRole="link" onPress={onOpenPrivacy} hitSlop={6}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: colors.ink, textDecorationLine: "underline" }}>{t("acc.privacy.read")}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {error && (
        <Text
          selectable
          accessibilityRole="alert"
          style={{ fontFamily: fonts.bold, fontSize: 14, color: colors.alert, backgroundColor: "#fdecea", padding: 12, borderRadius: 12, overflow: "hidden" }}
        >
          {error}
        </Text>
      )}

      <Button
        title={busy ? t(signup ? "acc.creating" : "acc.entering") : t(signup ? "acc.create" : "acc.enter")}
        disabled={!ready || busy}
        onPress={send}
      />

      <View style={{ flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 4 }}>
        <Text style={{ ...type.body, fontSize: 14, color: colors.ink3 }}>{t(signup ? "acc.haveAccount" : "acc.noAccount")}</Text>
        <Pressable accessibilityRole="button" onPress={switchMode} hitSlop={8}>
          <Text style={{ fontFamily: fonts.extraBold, fontSize: 14, color: colors.ink, textDecorationLine: "underline" }}>
            {t(signup ? "acc.haveAccount.go" : "acc.noAccount.go")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
