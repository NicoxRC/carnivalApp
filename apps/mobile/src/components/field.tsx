import { Text, TextInput, View } from "react-native";

import { colors, fonts, radius, spacing } from "@/theme";

/** A text input with its label on top. */
export function Field({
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
