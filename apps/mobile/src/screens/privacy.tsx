import { ScrollView, Text, View } from "react-native";

import { useLanguage, type TextKey } from "@/i18n";
import { colors, fonts, spacing, type } from "@/theme";

const SECTIONS: [TextKey, TextKey][] = [
  ["privacy.account.title", "privacy.account.text"],
  ["privacy.location.title", "privacy.location.text"],
  ["privacy.crowd.title", "privacy.crowd.text"],
  ["privacy.alerts.title", "privacy.alerts.text"],
  ["privacy.businesses.title", "privacy.businesses.text"],
  ["privacy.phone.title", "privacy.phone.text"],
  ["privacy.team.title", "privacy.team.text"],
  ["privacy.not.title", "privacy.not.text"],
];

/** What data the app uses, and what for. Under a stack header, the header carries the title. */
export function PrivacyScreen({ showTitle = true }: { showTitle?: boolean }) {
  const { t } = useLanguage();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.paper3 }}
      contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.md }}
    >
      {showTitle && (
        <Text accessibilityRole="header" style={type.display}>
          {t("privacy.title")}
        </Text>
      )}
      <Text style={{ fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.warnText, backgroundColor: colors.paper, padding: 10, borderRadius: 10, overflow: "hidden" }}>
        {t("privacy.draft")}
      </Text>
      <Text style={{ ...type.body, color: colors.ink2 }}>{t("privacy.intro")}</Text>
      {SECTIONS.map(([title, text]) => (
        <View key={title} style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={type.title}>
            {t(title)}
          </Text>
          <Text selectable style={{ ...type.body, color: colors.ink2 }}>
            {t(text)}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}
