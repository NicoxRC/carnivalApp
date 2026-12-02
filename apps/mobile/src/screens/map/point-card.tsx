import { categoryName } from "@onde/core/businesses";
import { describePosition, projectOnCourse } from "@onde/core/course";
import { shortDistance } from "@onde/core/format";
import type { Course } from "@onde/core/types";
import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";

import { countMetric } from "@/api/metrics";
import { useLanguage } from "@/i18n";
import { colors, fonts, radius, spacing, type } from "@/theme";

import type { MapPoint } from "./points";
import { Pill } from "./ui";

interface Props {
  course: Course;
  point: MapPoint;
  distanceM: number | null;
  onShowOnMap: () => void;
}

/** What a business or a service is, where, and how to reach it. */
export function PointCard({ course, point, distanceM, onShowOnMap }: Props) {
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const isBusiness = point.group === "business";
  const reference = describePosition(course, projectOnCourse(course, point.lat, point.lng).metres, "you", t).phrase.replace(
    /^(estás|you're) /,
    "",
  );

  // The parent gives each point its own card (`key`), so the menu starts closed.
  useEffect(() => {
    if (isBusiness) countMetric(point.id, "card");
  }, [point.id, isBusiness]);

  const count = (kind: "map" | "menu" | "whatsapp" | "link") => {
    if (isBusiness) countMetric(point.id, kind);
  };

  return (
    <View>
      <Text style={styles.kind}>{categoryName(point.category)}</Text>
      <Text accessibilityRole="header" style={styles.name}>
        {point.name}
      </Text>
      {point.description ? <Text style={styles.description}>{point.description}</Text> : null}

      <View style={styles.facts}>
        <View style={styles.fact}>
          <Text style={styles.factLabel}>{t("card.where")}</Text>
          <Text style={styles.factValue}>
            {point.address || reference}
            {distanceM !== null && <Text style={styles.away}>{t("card.away", { d: shortDistance(distanceM) })}</Text>}
          </Text>
        </View>
        {point.hours ? (
          <View style={styles.fact}>
            <Text style={styles.factLabel}>{t("card.hours")}</Text>
            <Text style={styles.factValue}>{point.hours}</Text>
          </View>
        ) : null}
      </View>

      {point.offer ? <Text style={styles.offer}>{point.offer}</Text> : null}

      {point.menu.length > 0 && (
        <View style={styles.menu}>
          <Text
            accessibilityRole="button"
            accessibilityState={{ expanded: menuOpen }}
            onPress={() => {
              if (!menuOpen) count("menu");
              setMenuOpen((v) => !v);
            }}
            style={styles.menuToggle}
          >
            {menuOpen ? t("card.hideMenu") : `${t("card.menu")} (${point.menu.length})`}
          </Text>
          {menuOpen &&
            point.menu.map((item, i) => (
              <View key={i} style={styles.menuItem}>
                <Text style={styles.menuName}>{item.name}</Text>
                {item.price ? <Text style={styles.menuPrice}>{item.price}</Text> : null}
              </View>
            ))}
        </View>
      )}

      <View style={styles.actions}>
        <Pill
          title={t("card.showOnMap")}
          onPress={() => {
            count("map");
            onShowOnMap();
          }}
          style={styles.grow}
        />
        {point.whatsapp && (
          <Pill
            title={t("card.whatsapp")}
            variant="secondary"
            onPress={() => {
              count("whatsapp");
              void Linking.openURL(`https://wa.me/${point.whatsapp}`);
            }}
          />
        )}
        {point.link && (
          <Pill
            title={t("card.link")}
            variant="secondary"
            onPress={() => {
              count("link");
              void Linking.openURL(point.link!);
            }}
          />
        )}
        {point.plan && <Text style={styles.ad}>{t("card.ad")}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kind: { ...type.caption, fontFamily: fonts.bold, letterSpacing: 1, textTransform: "uppercase" },
  name: { ...type.title, fontFamily: fonts.black, marginTop: spacing.xs },
  description: { ...type.body, fontSize: 15, color: colors.ink2, marginTop: spacing.sm },
  facts: { marginTop: 14, gap: 6 },
  fact: { flexDirection: "row", gap: spacing.sm },
  factLabel: { ...type.caption, fontFamily: fonts.bold, width: 74 },
  factValue: { ...type.caption, color: colors.ink, flex: 1 },
  away: { fontFamily: fonts.bold, color: colors.user },
  offer: {
    ...type.body,
    fontFamily: fonts.bold,
    fontSize: 14,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#d8b96a",
    backgroundColor: colors.paper,
    overflow: "hidden",
  },
  menu: { marginTop: spacing.md, gap: spacing.sm },
  menuToggle: { ...type.body, fontFamily: fonts.bold, fontSize: 14, textDecorationLine: "underline" },
  menuItem: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  menuName: { ...type.body, fontSize: 14, flex: 1 },
  menuPrice: { ...type.body, fontSize: 14, fontFamily: fonts.bold, color: colors.ink2 },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, marginTop: 14 },
  grow: { flexGrow: 1 },
  ad: { ...type.caption, fontFamily: fonts.extraBold, fontSize: 10, letterSpacing: 1 },
});
