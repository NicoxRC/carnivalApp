import type { Announcement } from "@onde/core/types";
import { Text, View } from "react-native";

import { useLanguage } from "@/i18n";
import { colors, fonts } from "@/theme";

/** The team's messages to everyone, as the web shows them: dark, or red for an alert. */
export function Announcements({ announcements }: { announcements: Announcement[] }) {
  const { t } = useLanguage();
  if (announcements.length === 0) return null;
  return (
    <View accessibilityLabel={t("ann.label")} accessibilityLiveRegion="polite" style={{ gap: 6 }}>
      {announcements.map((a) => (
        <View
          key={a.id}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 16,
            borderCurve: "continuous",
            backgroundColor: a.level === "alert" ? colors.alert : colors.ink,
            boxShadow: "0 6px 18px -8px rgba(0, 0, 0, 0.35)",
          }}
        >
          <Text selectable style={{ fontFamily: fonts.bold, fontSize: 14, lineHeight: 19, color: a.level === "alert" ? colors.white : colors.paper }}>
            {a.text}
          </Text>
        </View>
      ))}
    </View>
  );
}
