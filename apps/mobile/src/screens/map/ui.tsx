import { BottomSheet, Host, RNHostView } from "@expo/ui";
import type { ReactElement, ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { colors, fonts, radius, spacing } from "@/theme";

// The map screen's own building blocks. They move to src/components when a
// second screen needs them.

const variants = {
  primary: { backgroundColor: colors.ink, color: colors.paper, borderColor: colors.ink },
  secondary: { backgroundColor: colors.white, color: colors.ink, borderColor: colors.line2 },
} as const;

export function Pill({
  title,
  onPress,
  variant = "primary",
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: keyof typeof variants;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const v = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: v.backgroundColor, borderColor: v.borderColor, opacity: pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.pillText, { color: v.color }]}>{title}</Text>
    </Pressable>
  );
}

/** A native slide-up sheet holding the app's own views. */
export function Sheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactElement;
}) {
  return (
    <Host matchContents>
      <BottomSheet isPresented={open} onDismiss={onClose} containerColor={colors.white} showDragIndicator>
        <RNHostView matchContents={{ vertical: true }}>
          <View style={styles.sheet}>{children}</View>
        </RNHostView>
      </BottomSheet>
    </Host>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  pillText: { fontFamily: fonts.bold, fontSize: 14 },
  sheet: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
});
