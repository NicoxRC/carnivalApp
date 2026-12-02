import { describePosition } from "@onde/core/course";
import type { Eta } from "@onde/core/eta";
import { shortDistance, shortTime, timeAgo } from "@onde/core/format";
import type { Course, ParadeState } from "@onde/core/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { Connection } from "@/hooks/use-parade-state";
import type { AlertState } from "@/hooks/use-proximity-alert";
import { useLanguage, type Translator } from "@/i18n";
import { colors, fonts, radius, spacing, type } from "@/theme";

import { Pill } from "./ui";

interface Props {
  course: Course;
  eta: Eta;
  state: ParadeState | null;
  connection: Connection;
  now: number;
  // Where the person is on the course, when they are close enough to it.
  userMetres: number | null;
  alert: AlertState;
  onEnableAlert: () => void;
  onDisableAlert: () => void;
  onRequestLocation: () => void;
  onPickPoint: () => void;
  open: boolean;
  onToggle: () => void;
}

const kmh = (v: number) => v.toFixed(1).replace(".", ",");

function Headline({ eta, t, compact }: { eta: Eta; t: Translator; compact: boolean }) {
  const base = [styles.headline, compact && styles.headlineCompact];
  switch (eta.kind) {
    case "arriving":
      return (
        <Text style={base}>
          {t("eta.arriving")}{" "}
          <Text style={{ color: colors.headText }}>
            {eta.minMin}–{eta.maxMin} min
          </Text>
        </Text>
      );
    case "stopped":
      return (
        <Text style={base}>
          <Text style={{ color: colors.alert }}>{t("eta.stopped")}</Text>
          <Text style={{ color: colors.ink2 }}>{t("eta.stopped.for", { n: eta.stoppedForMin })}</Text>
        </Text>
      );
    case "no_signal":
      return <Text style={[base, { color: colors.warnText }]}>{t("eta.noSignal", { n: eta.agoMin })}</Text>;
    case "here":
      return <Text style={[base, { color: colors.headText }]}>{t("eta.here")}</Text>;
    case "passed":
      return (
        <Text style={base}>
          {eta.tailPassed ? (
            t("eta.allPassed")
          ) : (
            <>
              {t("eta.headPassed")}
              {eta.tailDistanceM !== null && (
                <Text style={{ color: colors.ink2 }}>{t("eta.tailAt", { d: shortDistance(eta.tailDistanceM) })}</Text>
              )}
            </>
          )}
        </Text>
      );
    case "no_data":
      if (eta.reason === "no_location") return <Text style={base}>{t("eta.whereAreYou")}</Text>;
      if (eta.reason === "off_course") return <Text style={base}>{t("eta.far")}</Text>;
      return <Text style={base}>{t("eta.notStarted")}</Text>;
  }
}

function Detail({ eta, t }: { eta: Eta; t: Translator }) {
  const tail = "tailIn" in eta && eta.tailIn ? ` ${t("eta.tailIn", { a: eta.tailIn.minMin, b: eta.tailIn.maxMin })}` : "";
  switch (eta.kind) {
    case "arriving":
      return (
        <>
          {t("eta.d.itIs", { d: shortDistance(eta.distanceM) })}
          {t(eta.speedMeasured ? "eta.d.measured" : "eta.d.estimated", { v: kmh(eta.speedKmh) })}
          {eta.notMovingMin !== null && (
            <Text style={styles.warn}>{t("eta.d.notMoving", { n: eta.notMovingMin })}</Text>
          )}
          .{tail}
        </>
      );
    case "stopped":
      return <>{t("eta.d.headAt", { d: shortDistance(eta.distanceM) })}</>;
    case "no_signal":
      return <>{t("eta.d.noSignal", { d: shortDistance(eta.distanceM) })}</>;
    case "here":
      return <>{t("eta.d.youAt", { d: shortDistance(eta.distanceM) }) + tail}</>;
    case "passed":
      return <>{t("eta.d.ahead", { d: shortDistance(eta.headDistanceM) }) + tail}</>;
    case "no_data":
      if (eta.reason === "no_location") return <>{t("eta.d.noLocation")}</>;
      if (eta.reason === "off_course") return <>{t("eta.d.comeCloser")}</>;
      return <>{t("eta.d.noReports")}</>;
  }
}

const CONNECTION_COLOR: Record<Connection, string> = {
  connecting: colors.ink3,
  live: colors.ok,
  retrying: colors.warnText,
  offline: colors.alert,
};

/** The sheet at the bottom of the map: when the parade gets to the person. */
export function EtaBar({
  course,
  eta,
  state,
  connection,
  now,
  userMetres,
  alert,
  onEnableAlert,
  onDisableAlert,
  onRequestLocation,
  onPickPoint,
  open,
  onToggle,
}: Props) {
  const { t } = useLanguage();
  const head = state?.positions.head ?? null;
  const reference = head ? describePosition(course, head.metres, "it", t) : null;
  const needsLocation = eta.kind === "no_data" && eta.reason !== "no_report";
  // While the location is missing, the buttons are the way forward: never hidden.
  const collapsible = !needsLocation;
  const expanded = !collapsible || open;
  const canNotify =
    userMetres !== null && (eta.kind === "arriving" || eta.kind === "stopped" || eta.kind === "no_signal");

  return (
    <View style={styles.bar}>
      {collapsible && <View style={styles.handle} />}
      <View style={styles.top}>
        <View style={styles.headlineBox} accessibilityLiveRegion="polite">
          <Headline eta={eta} t={t} compact={!expanded} />
        </View>
        {collapsible && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(expanded ? "eta.collapse" : "eta.expand")}
            accessibilityState={{ expanded }}
            onPress={onToggle}
            style={styles.toggle}
          >
            <Svg width={16} height={16} viewBox="0 0 24 24" style={!expanded && styles.flipped}>
              <Path d="M6 9l6 6 6-6" fill="none" stroke={colors.ink2} strokeWidth={2.6} strokeLinecap="round" />
            </Svg>
          </Pressable>
        )}
      </View>

      {expanded && (
        <Text style={styles.detail}>
          <Detail eta={eta} t={t} />
        </Text>
      )}

      {expanded && needsLocation && (
        <View style={styles.row}>
          <Pill title={t("map.useLocation")} onPress={onRequestLocation} style={styles.grow} />
          <Pill title={t("map.mark")} onPress={onPickPoint} variant="secondary" style={styles.grow} />
        </View>
      )}

      {expanded && userMetres !== null && !needsLocation && (
        <View style={styles.row}>
          {canNotify && alert.mode === "off" && <Pill title={t("eta.notifyMe")} onPress={onEnableAlert} />}
          {alert.mode === "local" && (
            <Text style={styles.alertSet}>
              {t("eta.alertSetKeepOpen", { n: alert.thresholdMin })}{" "}
              <Text accessibilityRole="button" onPress={onDisableAlert} style={styles.link}>
                {t("eta.alertRemove")}
              </Text>
            </Text>
          )}
        </View>
      )}

      <View style={[styles.status, expanded && styles.statusExpanded]}>
        <View style={[styles.dot, { backgroundColor: CONNECTION_COLOR[connection] }]} />
        <Text numberOfLines={1} style={styles.statusText}>
          <Text style={{ fontFamily: fonts.bold, color: CONNECTION_COLOR[connection] }}>
            {t(`eta.connection.${connection}`)}
          </Text>
          {" · "}
          {head ? t("eta.lastReport", { ago: timeAgo(head.ts, now, t), time: shortTime(head.ts) }) : t("eta.noReportsYet")}
          {reference?.phrase ? ` · ${reference.phrase}` : ""}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    boxShadow: "0 -10px 30px -12px rgba(0,0,0,0.28)",
  },
  handle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.line2,
    marginBottom: spacing.sm,
  },
  top: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  headlineBox: { flex: 1, paddingTop: spacing.xs },
  headline: { fontFamily: fonts.extraBold, fontSize: 26, lineHeight: 29, letterSpacing: -0.3, color: colors.ink },
  headlineCompact: { fontSize: 21, lineHeight: 24 },
  toggle: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  flipped: { transform: [{ rotate: "180deg" }] },
  detail: { ...type.body, fontSize: 15, color: colors.ink2, marginTop: spacing.sm },
  warn: { fontFamily: fonts.bold, color: colors.warnText },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  grow: { flex: 1 },
  alertSet: { ...type.caption, fontFamily: fonts.bold, color: colors.ink2, flexShrink: 1 },
  link: { textDecorationLine: "underline" },
  status: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  statusExpanded: { marginTop: 14, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.line },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  statusText: { ...type.caption, flex: 1 },
});
