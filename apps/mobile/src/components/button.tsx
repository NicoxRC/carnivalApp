import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";

import { colors, fonts, radius } from "@/theme";

const variants = {
  primary: { backgroundColor: colors.ink, color: colors.paper, borderColor: colors.ink },
  secondary: { backgroundColor: colors.white, color: colors.ink, borderColor: colors.line2 },
  // The main call to action on the brand's blue (the welcome screen).
  brand: { backgroundColor: colors.middle, color: colors.ink, borderColor: colors.middle },
} as const;

/** A full-width button with the app's look. */
export function Button({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: keyof typeof variants;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 52,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 16,
          borderRadius: radius.lg,
          borderCurve: "continuous",
          borderWidth: 1.5,
          backgroundColor: disabled ? colors.line2 : v.backgroundColor,
          borderColor: disabled ? colors.line2 : v.borderColor,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Text style={{ fontFamily: fonts.extraBold, fontSize: 16, color: disabled ? colors.white : v.color }}>{title}</Text>
    </Pressable>
  );
}
