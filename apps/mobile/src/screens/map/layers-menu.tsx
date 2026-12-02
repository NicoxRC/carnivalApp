import { Pressable, StyleSheet, Text, View } from "react-native";

import { useLanguage, type TextKey } from "@/i18n";
import { colors, radius, spacing, type } from "@/theme";

export interface MenuLayer {
  id: string;
  key: TextKey;
  color: string;
  active: boolean;
}

interface Props {
  layers: MenuLayer[];
  crowdActive: boolean;
  onToggleLayer: (id: string) => void;
  onToggleCrowd: () => void;
}

/** What to show on the map: each layer on or off. */
export function LayersMenu({ layers, crowdActive, onToggleLayer, onToggleCrowd }: Props) {
  const { t } = useLanguage();
  const rows = [
    ...layers.map((l) => ({ ...l, onPress: () => onToggleLayer(l.id) })),
    { id: "crowd", key: "layer.crowd" as const, color: colors.middle, active: crowdActive, onPress: onToggleCrowd },
  ];
  return (
    <View>
      <Text accessibilityRole="header" style={styles.title}>
        {t("menu.layers")}
      </Text>
      {rows.map((row) => (
        <Pressable
          key={row.id}
          accessibilityRole="switch"
          accessibilityState={{ checked: row.active }}
          onPress={row.onPress}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={[styles.swatch, { backgroundColor: row.color }]} />
          <Text style={styles.label}>{t(row.key)}</Text>
          <View style={[styles.check, row.active && styles.checkOn]}>
            {row.active && <View style={styles.checkDot} />}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { ...type.headline, marginBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 48 },
  pressed: { opacity: 0.6 },
  swatch: { width: 14, height: 14, borderRadius: radius.full },
  label: { ...type.body, flex: 1 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.line2,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { borderColor: colors.ink, backgroundColor: colors.ink },
  checkDot: { width: 10, height: 10, borderRadius: 3, backgroundColor: colors.middle },
});
