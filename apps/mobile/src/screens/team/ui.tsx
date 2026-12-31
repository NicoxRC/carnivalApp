import type { Post } from "@onde/core/types";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { colors, fonts, radius, spacing } from "@/theme";

// The team's screens are dark, like the web's reporters' panel: they are read
// in full sun and used for hours.

export const dark = {
  card: "#25237c",
  line: "#4a489a",
  muted: "#c9c3dc",
  warnBack: "#3a2a10",
  alertBack: "#3a1512",
  alertText: "#ff8a7a",
} as const;

export const POST_COLOR: Record<Post, string> = { head: colors.head, middle: colors.middle, tail: colors.tail };

export function Notice({ tone = "warn", children }: { tone?: "warn" | "alert"; children: ReactNode }) {
  return (
    <Text
      accessibilityRole="alert"
      style={{
        fontFamily: fonts.bold,
        fontSize: 14,
        lineHeight: 20,
        color: tone === "warn" ? colors.middle : dark.alertText,
        backgroundColor: tone === "warn" ? dark.warnBack : dark.alertBack,
        padding: spacing.md,
        borderRadius: radius.lg,
        overflow: "hidden",
      }}
    >
      {children}
    </Text>
  );
}

export function OutlineButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: spacing.md,
        borderRadius: radius.full,
        borderWidth: 1.5,
        borderColor: dark.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: dark.muted }}>{title}</Text>
    </Pressable>
  );
}

/** One option of a group where only one can be picked. */
export function Choice({
  label,
  checked,
  color,
  onPress,
}: {
  label: string;
  checked: boolean;
  color?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={{
        minHeight: 52,
        flexGrow: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: radius.lg,
        borderCurve: "continuous",
        borderWidth: 2,
        borderColor: checked ? colors.paper : dark.line,
        backgroundColor: checked ? colors.paper : "transparent",
      }}
    >
      {color && (
        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color, borderWidth: 1, borderColor: colors.white }} />
      )}
      <Text style={{ fontFamily: fonts.extraBold, fontSize: 15, color: checked ? colors.ink : colors.paper }}>{label}</Text>
    </Pressable>
  );
}
