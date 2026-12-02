import { Text, View } from "react-native";
import Svg, { Circle, Rect } from "react-native-svg";

import { colors, fonts } from "@/theme";

/** The app icon: an indigo ring with a magenta dot on yellow (design/BRAND.md). */
export function AppIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width={512} height={512} rx={112} fill={colors.middle} />
      <Circle cx={256} cy={256} r={118} fill="none" stroke={colors.ink} strokeWidth={58} />
      <Circle cx={256} cy={256} r={38} fill={colors.head} />
    </Svg>
  );
}

/** The name written as the logo: the O is a ring with a yellow dot, a location pin. */
export function Wordmark({ size, color }: { size: number; color: string }) {
  const ring = size * 0.72;
  const dot = size * 0.21;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Onde" style={{ flexDirection: "row", alignItems: "baseline" }}>
      <View
        style={{
          width: ring,
          height: ring,
          marginRight: size * 0.03,
          borderRadius: ring / 2,
          borderWidth: size * 0.17,
          borderColor: color,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: colors.middle }} />
      </View>
      <Text style={{ fontFamily: fonts.black, fontSize: size, lineHeight: size * 1.1, letterSpacing: -size * 0.035, color }}>nde</Text>
    </View>
  );
}
