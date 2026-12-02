import { Pressable, Text, View } from "react-native";

import { setLanguage, useLanguage, type Language } from "@/i18n";
import { colors, fonts } from "@/theme";

const OPTIONS: { language: Language; label: string }[] = [
  { language: "es", label: "Español" },
  { language: "en", label: "English" },
];

/** Español / English. The choice stays after the app closes. */
export function LanguageSwitch({ onDark = false }: { onDark?: boolean }) {
  const { language, t } = useLanguage();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t("onb.language")}
      style={{
        flexDirection: "row",
        alignSelf: "center",
        padding: 4,
        gap: 4,
        borderRadius: 14,
        borderCurve: "continuous",
        backgroundColor: onDark ? "rgba(255,255,255,0.15)" : "rgba(22,20,104,0.07)",
      }}
    >
      {OPTIONS.map((option) => {
        const selected = option.language === language;
        return (
          <Pressable
            key={option.language}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => setLanguage(option.language)}
            style={{
              minHeight: 40,
              justifyContent: "center",
              paddingHorizontal: 18,
              borderRadius: 10,
              borderCurve: "continuous",
              backgroundColor: selected ? colors.white : "transparent",
            }}
          >
            <Text
              style={{
                fontFamily: selected ? fonts.extraBold : fonts.bold,
                fontSize: 14,
                color: selected ? colors.ink : onDark ? "#eef0ff" : colors.ink3,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
