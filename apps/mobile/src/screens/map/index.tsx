import type { StyleSpecification } from "@maplibre/maplibre-react-native";
import { isRunningInExpoGo } from "expo";
import { isService } from "@onde/core/businesses";
import { describePosition, MAX_USER_OFFSET_M } from "@onde/core/course";
import { computeEta, type Eta } from "@onde/core/eta";
import { haversineDistance } from "@onde/core/geo";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { useBusinesses } from "@/hooks/use-businesses";
import { useClock } from "@/hooks/use-clock";
import { useCourse } from "@/hooks/use-course";
import { useDensity } from "@/hooks/use-density";
import { useParadeState } from "@/hooks/use-parade-state";
import { useProximityAlert } from "@/hooks/use-proximity-alert";
import { useUserLocation } from "@/hooks/use-user-location";
import { useLanguage } from "@/i18n";
import { prepareMapFiles } from "@/map/files";
import { mapStyle } from "@/map/style";
import { colors, fonts, mapColors, radius, spacing, type } from "@/theme";

import { CrowdPanel } from "./crowd-panel";
import { EtaBar } from "./eta-bar";
import { LayersMenu } from "./layers-menu";
import type { Framing, ParadeMap as ParadeMapComponent } from "./parade-map";
import { PointCard } from "./point-card";
import { LAYERS, pointsOf, type LayerId, type MapPoint } from "./points";
import { Pill, Sheet } from "./ui";

const NO_REPORT: Eta = { kind: "no_data", reason: "no_report" };

// MapLibre is native and Expo Go does not have it. There the screen runs
// without the base map, so the rest can be tried on any phone; the map itself
// needs the development build. The map is only loaded outside Expo Go.
const ParadeMap: typeof ParadeMapComponent | null = isRunningInExpoGo()
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only where MapLibre exists
    (require("./parade-map") as typeof import("./parade-map")).ParadeMap;

/** The base map, once its files are ready on the phone. */
function useMapStyle(enabled: boolean): { style: StyleSpecification | null; failed: boolean } {
  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    prepareMapFiles().then(
      (files) => alive && setStyle(mapStyle(files)),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [enabled]);
  return { style, failed };
}

/** The live map: where the parade is and when it gets to the person. */
export function MapScreen() {
  const { t } = useLanguage();
  const { state, connection, clockOffsetMs } = useParadeState();
  const { course, failed: courseFailed, retry: retryCourse } = useCourse(state?.courseId);
  const { style, failed: mapFailed } = useMapStyle(ParadeMap !== null);
  const { location, permission, request, setManual, clearManual } = useUserLocation(course);
  const localClock = useClock(5000);
  const [marking, setMarking] = useState(false);
  const [layers, setLayers] = useState<ReadonlySet<LayerId>>(new Set<LayerId>(["parade"]));
  const [showCrowd, setShowCrowd] = useState(false);
  const [framing, setFraming] = useState<Framing | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<MapPoint | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showProvisional, setShowProvisional] = useState(false);
  const [etaOpen, setEtaOpen] = useState(false);
  const businesses = useBusinesses(true);

  const now = localClock + clockOffsetMs;
  const userMetres = location?.projection.metres ?? null;
  const closeEnough = location !== null && location.projection.offsetM <= MAX_USER_OFFSET_M;

  const eta = useMemo<Eta>(
    () =>
      state
        ? computeEta({
            state,
            userMetres,
            userOffsetM: location?.projection.offsetM ?? null,
            maxOffsetM: MAX_USER_OFFSET_M,
            now,
          })
        : NO_REPORT,
    [state, userMetres, location, now],
  );

  const { alert, enable, disable } = useProximityAlert(eta, t("alert.title", { name: state?.name ?? "" }), (n) =>
    t("alert.body", { n }),
  );

  const { density, share, decideShare } = useDensity(showCrowd, userMetres, course?.lengthMetres ?? null);

  const points = useMemo(() => pointsOf(businesses, layers, state, course), [businesses, layers, state, course]);
  // A point whose layer was turned off has no card.
  const shownPoint = selectedPoint && points.some((p) => p.id === selectedPoint.id) ? selectedPoint : null;

  const hasServices = businesses.some((c) => isService(c.category));
  const menuLayers = LAYERS.filter((l) => l.id !== "servicio" || hasServices).map((l) => ({
    ...l,
    active: layers.has(l.id),
  }));

  const toggleLayer = (id: LayerId) =>
    setLayers((earlier) => {
      const next = new Set(earlier);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const reframe = (mode: "all" | "me" | "head") => setFraming({ mode, nonce: Date.now() });
  const goTo = (lat: number, lng: number) => setFraming({ mode: "point", lat, lng, nonce: Date.now() });

  if (!course || (ParadeMap && !style && !mapFailed)) {
    return <CourseMissing failed={courseFailed} onRetry={retryCourse} />;
  }

  // The dot is for "the parade is moving", not for "the parade is on the calendar".
  const live = state?.state === "in_progress" && Boolean(state.positions.head);
  const locationMessage =
    permission === "denied" ? t("map.locationDenied") : permission === "error" ? t("map.locationError") : null;

  return (
    <View style={styles.screen}>
      {!ParadeMap && (
        <View style={styles.noMap}>
          <Text style={styles.noMapText}>{t("map.needsDevBuild")}</Text>
        </View>
      )}
      {ParadeMap && style && (
        <ParadeMap
          style={style}
          course={course}
          state={layers.has("parade") ? state : null}
          points={points}
          density={showCrowd ? density : null}
          selectedPointId={shownPoint?.id ?? null}
          onPointPress={setSelectedPoint}
          location={location}
          now={now}
          marking={marking}
          onPick={(lat, lng) => {
            setManual(lat, lng);
            setMarking(false);
          }}
          framing={framing}
        />
      )}

      <SafeAreaView edges={["top"]} style={styles.top} pointerEvents="box-none">
        <View style={styles.header} pointerEvents="box-none">
          <View style={[styles.card, styles.title]}>
            <View style={styles.titleText}>
              <Text numberOfLines={1} style={styles.parade}>
                {state?.name ?? "Onde"}
              </Text>
              {!course.official && (
                <Text
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showProvisional }}
                  onPress={() => setShowProvisional((v) => !v)}
                  style={styles.provisionalTag}
                >
                  {t("map.provisionalTag")}
                </Text>
              )}
            </View>
            {live && <View accessibilityRole="image" accessibilityLabel={t("map.live")} style={styles.live} />}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMenuOpen(true)}
            style={({ pressed }) => [styles.card, styles.menuButton, pressed && styles.pressed]}
          >
            <Text style={styles.menuText}>{t("map.menu")}</Text>
          </Pressable>
        </View>
        {showProvisional && !course.official && <Text style={styles.provisional}>{t("map.provisional")}</Text>}
      </SafeAreaView>

      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.floating} pointerEvents="box-none">
          <Pill
            title={t("map.takeMe")}
            onPress={() => reframe("head")}
            icon={
              <Svg width={15} height={15} viewBox="0 0 24 24">
                <Path d="M6 3l12 9-12 9z" fill={mapColors.head} />
              </Svg>
            }
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={location ? t("map.center") : t("map.useLocation")}
            onPress={() => (location ? reframe("me") : request())}
            style={({ pressed }) => [styles.round, pressed && styles.pressed]}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={mapColors.user} strokeWidth={2} strokeLinecap="round">
              <Circle cx={12} cy={12} r={4} />
              <Line x1={12} y1={2} x2={12} y2={5} />
              <Line x1={12} y1={19} x2={12} y2={22} />
              <Line x1={2} y1={12} x2={5} y2={12} />
              <Line x1={19} y1={12} x2={22} y2={12} />
            </Svg>
          </Pressable>
        </View>

        {showCrowd && (
          <View style={styles.inset}>
            <CrowdPanel density={density} share={share} onDecide={decideShare} />
          </View>
        )}

        {marking && (
          <Text style={[styles.inset, styles.notice]}>
            {t("map.tapWhere")}{" "}
            <Text accessibilityRole="button" onPress={() => setMarking(false)} style={styles.link}>
              {t("map.cancel")}
            </Text>
          </Text>
        )}

        {!marking && locationMessage && <Text style={[styles.inset, styles.notice]}>{locationMessage}</Text>}

        {!marking && location?.manual && (
          <Text style={[styles.inset, styles.manual]}>
            {describePosition(course, location.projection.metres, "you", t).phrase || t("map.manualSpot")}.{" "}
            <Text accessibilityRole="button" onPress={clearManual} style={styles.link}>
              {t("map.useGps")}
            </Text>
          </Text>
        )}

        <SafeAreaView edges={["bottom"]} style={styles.barArea}>
          <EtaBar
            course={course}
            eta={eta}
            state={state}
            connection={connection}
            now={now}
            userMetres={closeEnough ? userMetres : null}
            alert={alert}
            onEnableAlert={() => enable()}
            onDisableAlert={disable}
            onRequestLocation={request}
            onPickPoint={() => setMarking(true)}
            open={etaOpen}
            onToggle={() => setEtaOpen((v) => !v)}
          />
        </SafeAreaView>
      </View>

      <Sheet open={shownPoint !== null} onClose={() => setSelectedPoint(null)}>
        {shownPoint ? (
          <PointCard
            key={shownPoint.id}
            course={course}
            point={shownPoint}
            distanceM={location ? haversineDistance(location.lat, location.lng, shownPoint.lat, shownPoint.lng) : null}
            onShowOnMap={() => {
              goTo(shownPoint.lat, shownPoint.lng);
              setSelectedPoint(null);
            }}
          />
        ) : (
          <View />
        )}
      </Sheet>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <LayersMenu
          layers={menuLayers}
          crowdActive={showCrowd}
          onToggleLayer={(id) => toggleLayer(id as LayerId)}
          onToggleCrowd={() => setShowCrowd((v) => !v)}
        />
      </Sheet>
    </View>
  );
}

function CourseMissing({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <View style={styles.missing}>
      {failed ? (
        <View accessibilityRole="alert" style={styles.missingBox}>
          <Text style={styles.missingText}>{t("course.failed")}</Text>
          <Pill title={t("course.retry")} onPress={onRetry} />
        </View>
      ) : (
        <Text accessibilityRole="progressbar" style={styles.missingText}>
          {t("course.loading")}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper2 },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 14, gap: 6 },
  header: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderCurve: "continuous",
    boxShadow: "0 8px 24px -8px rgba(0,0,0,0.28)",
  },
  title: { flex: 1, height: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, gap: 10 },
  titleText: { flex: 1 },
  parade: { fontFamily: fonts.black, fontSize: 15, color: colors.ink },
  provisionalTag: { fontFamily: fonts.bold, fontSize: 11, color: colors.warnText, marginTop: 2 },
  live: { width: 10, height: 10, borderRadius: radius.full, backgroundColor: colors.ok },
  menuButton: { height: 52, justifyContent: "center", paddingHorizontal: spacing.md, backgroundColor: colors.ink },
  menuText: { fontFamily: fonts.extraBold, fontSize: 14, color: colors.paper },
  pressed: { opacity: 0.8 },
  provisional: {
    ...type.caption,
    fontFamily: fonts.bold,
    color: colors.warnText,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    overflow: "hidden",
  },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, gap: spacing.sm },
  floating: { alignItems: "flex-start", gap: 10, paddingHorizontal: 14 },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: "center",
    justifyContent: "center",
  },
  inset: { marginHorizontal: 14 },
  notice: {
    ...type.caption,
    color: colors.ink,
    textAlign: "center",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: 10,
    overflow: "hidden",
  },
  manual: { ...type.caption, fontFamily: fonts.bold, textAlign: "center" },
  link: { textDecorationLine: "underline", fontFamily: fonts.bold },
  barArea: { backgroundColor: colors.white },
  noMap: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  noMapText: { ...type.body, fontFamily: fonts.bold, color: colors.ink2, textAlign: "center", marginBottom: 160 },
  missing: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper2, padding: spacing.xl },
  missingBox: { alignItems: "center", gap: spacing.md },
  missingText: { ...type.body, fontFamily: fonts.bold, color: colors.ink2, textAlign: "center" },
});
