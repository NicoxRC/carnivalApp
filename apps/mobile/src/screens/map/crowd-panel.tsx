import { CROWD_LEVELS, LEVEL_COLOR, MIN_USERS_GLOBAL, type Density } from "@onde/core/density";
import { StyleSheet, Text, View } from "react-native";

import type { SharePermission } from "@/hooks/use-density";
import { useLanguage } from "@/i18n";
import { colors, fonts, radius, spacing, type } from "@/theme";

import { Pill } from "./ui";

interface Props {
  density: Density | null;
  share: SharePermission;
  onDecide: (value: "yes" | "no") => void;
}

/** The crowd layer's legend, and first the question of whether to count this phone. */
export function CrowdPanel({ density, share, onDecide }: Props) {
  const { t } = useLanguage();

  if (share === "undecided") {
    return (
      <View style={styles.card}>
        <Text style={styles.question}>{t("crowd.question")}</Text>
        <Text style={styles.explain}>{t("crowd.explain")}</Text>
        <View style={styles.row}>
          <Pill title={t("crowd.yes")} onPress={() => onDecide("yes")} style={styles.grow} />
          <Pill title={t("crowd.no")} onPress={() => onDecide("no")} variant="secondary" style={styles.grow} />
        </View>
      </View>
    );
  }

  if (!density?.enough) {
    return (
      <View style={styles.card}>
        <Text style={styles.explain}>
          {t("crowd.notEnough", {
            min: MIN_USERS_GLOBAL,
            current: density ? t("crowd.current", { n: density.total }) : "",
          })}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, styles.legend]}>
      {CROWD_LEVELS.map((level) => (
        <View key={level} style={styles.level}>
          <View style={[styles.swatch, { backgroundColor: LEVEL_COLOR[level] }]} />
          <Text style={styles.levelText}>{t(`crowd.${level}`)}</Text>
        </View>
      ))}
      <Text style={styles.levelText}>· {t("crowd.people", { n: density.total })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: 14,
    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.12)",
  },
  question: { ...type.headline, fontSize: 15 },
  explain: { ...type.caption, marginTop: spacing.xs },
  row: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  grow: { flex: 1 },
  legend: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingVertical: 10 },
  level: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: radius.full },
  levelText: { ...type.caption, fontFamily: fonts.bold },
});
