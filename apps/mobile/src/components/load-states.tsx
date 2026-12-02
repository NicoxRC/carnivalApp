import { ActivityIndicator, Text, View } from "react-native";

import { Button } from "@/components/button";
import { useLanguage } from "@/i18n";
import { colors, spacing, type } from "@/theme";

/** While the first answer has not arrived. */
export function Loading() {
  const { t } = useLanguage();
  return (
    <View style={{ paddingVertical: spacing.xl, alignItems: "center", gap: spacing.sm }}>
      <ActivityIndicator color={colors.ink} />
      <Text style={type.caption}>{t("common.loading")}</Text>
    </View>
  );
}

/** It could not be read and there is nothing to show: say so and offer to try again. */
export function Failed({ onRetry }: { onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <View style={{ paddingVertical: spacing.lg, gap: spacing.sm }}>
      <Text accessibilityRole="alert" style={type.headline}>
        {t("error.title")}
      </Text>
      <Text style={type.caption}>{t("acc.offline")}</Text>
      <Button title={t("error.retry")} variant="secondary" onPress={onRetry} style={{ marginTop: spacing.sm }} />
    </View>
  );
}
