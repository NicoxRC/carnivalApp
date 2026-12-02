import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map,
  Marker,
  type LngLatBounds,
  type StyleSpecification,
} from "@maplibre/maplibre-react-native";
import { EMPTY_LINE, stretch } from "@onde/core/course";
import { LEVEL_COLOR, type Density } from "@onde/core/density";
import { noSignal } from "@onde/core/eta";
import { timeAgo } from "@onde/core/format";
import { pointColor, pointIcon, WAYPOINT_ICON } from "@onde/core/map-icons";
import { POSTS, type Course, type ParadeState, type Post } from "@onde/core/types";
import type { FeatureCollection } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path, SvgXml } from "react-native-svg";

import type { UserLocation } from "@/hooks/use-user-location";
import { useLanguage } from "@/i18n";
import { TILES_BOUNDS, ZOOM_MAX, ZOOM_MIN } from "@/map/style";
import { colors, fonts, mapColors, radius } from "@/theme";

import type { MapPoint } from "./points";

// Below this zoom the waypoints show only their icon: their names would pile up.
const LABELS_ZOOM = 13.6;
const PADDING = { top: 56, right: 56, bottom: 56, left: 56 };
const EASE_MS = 600;
const CLOSE_ZOOM = 15.5;

export type Framing =
  | { mode: "all" | "me" | "head"; nonce: number }
  | { mode: "point"; lat: number; lng: number; nonce: number };

interface Props {
  style: StyleSpecification;
  course: Course;
  state: ParadeState | null;
  points: MapPoint[];
  density: Density | null;
  selectedPointId: string | null;
  onPointPress: (point: MapPoint) => void;
  location: UserLocation | null;
  now: number;
  // Waiting for the person to tap where they will wait.
  marking: boolean;
  onPick: (lat: number, lng: number) => void;
  framing: Framing | null;
}

const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };

export function courseBounds(course: Course): LngLatBounds {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lng, lat] of course.geojson.geometry.coordinates) {
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return [west, south, east, north];
}

export function ParadeMap({
  style,
  course,
  state,
  points,
  density,
  selectedPointId,
  onPointPress,
  location,
  now,
  marking,
  onPick,
  framing,
}: Props) {
  const { t } = useLanguage();
  const camera = useRef<CameraRef>(null);
  const [zoom, setZoom] = useState(13);

  const head = state?.positions.head ?? null;
  const tail = state?.positions.tail ?? null;
  // Solid where the parade is, dotted what it still has ahead, grey what it left behind.
  const ahead = useMemo(
    () => stretch(course, head?.metres ?? 0, course.lengthMetres),
    [course, head?.metres],
  );
  const parade = useMemo(
    () => (head ? stretch(course, tail?.metres ?? 0, head.metres) : EMPTY_LINE),
    [course, head, tail?.metres],
  );
  const crowd = useMemo<FeatureCollection>(() => {
    if (!density?.enough) return EMPTY_COLLECTION;
    return {
      type: "FeatureCollection",
      features: density.bins.map((b) => ({
        ...stretch(course, b.fromM, b.toM),
        properties: { level: b.level },
      })),
    };
  }, [density, course]);

  // Another course (another day) is framed again.
  const framedCourse = useRef(course.id);
  useEffect(() => {
    if (framedCourse.current === course.id) return;
    framedCourse.current = course.id;
    camera.current?.fitBounds(courseBounds(course), { padding: PADDING, duration: EASE_MS });
  }, [course]);

  useEffect(() => {
    const c = camera.current;
    if (!c || !framing) return;
    if (framing.mode === "all") c.fitBounds(courseBounds(course), { padding: PADDING, duration: EASE_MS });
    else if (framing.mode === "me" && location)
      c.easeTo({ center: [location.lng, location.lat], zoom: CLOSE_ZOOM, duration: EASE_MS });
    else if (framing.mode === "head" && head)
      c.easeTo({ center: [head.lng, head.lat], zoom: CLOSE_ZOOM, duration: EASE_MS });
    else if (framing.mode === "point")
      c.easeTo({ center: [framing.lng, framing.lat], zoom: 16, duration: EASE_MS });
    // Only a new framing moves the camera, not every new position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framing?.nonce]);

  return (
    <Map
      style={StyleSheet.absoluteFill}
      mapStyle={style}
      accessibilityLabel={t("map.label")}
      touchRotate={false}
      touchPitch={false}
      compass={false}
      logo={false}
      attributionPosition={{ bottom: 8, right: 8 }}
      onPress={(e) => {
        if (marking) onPick(e.nativeEvent.lngLat[1], e.nativeEvent.lngLat[0]);
      }}
      // A long press marks the spot at any time, without opening "mark on the map".
      onLongPress={(e) => onPick(e.nativeEvent.lngLat[1], e.nativeEvent.lngLat[0])}
      onRegionDidChange={(e) => setZoom(e.nativeEvent.zoom)}
    >
      <Camera
        ref={camera}
        initialViewState={{ bounds: courseBounds(course), padding: PADDING }}
        minZoom={ZOOM_MIN}
        maxZoom={ZOOM_MAX}
        maxBounds={TILES_BOUNDS}
      />

      <GeoJSONSource id="crowd" data={crowd}>
        <Layer
          id="crowd"
          type="line"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{
            "line-width": 38,
            "line-blur": 16,
            "line-opacity": 0.62,
            "line-color": [
              "match",
              ["get", "level"],
              "full",
              LEVEL_COLOR.full,
              "busy",
              LEVEL_COLOR.busy,
              LEVEL_COLOR.calm,
            ],
          }}
        />
      </GeoJSONSource>
      <GeoJSONSource id="course" data={course.geojson}>
        <Layer
          id="course-done"
          type="line"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": mapColors.courseDone, "line-width": 9 }}
        />
      </GeoJSONSource>
      <GeoJSONSource id="stretch-ahead" data={ahead}>
        <Layer
          id="course-ahead"
          type="line"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": mapColors.courseAhead, "line-width": 6, "line-dasharray": [0.5, 2] }}
        />
      </GeoJSONSource>
      <GeoJSONSource id="stretch-parade" data={parade}>
        <Layer
          id="course-parade"
          type="line"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": mapColors.head, "line-width": 11 }}
        />
      </GeoJSONSource>

      {course.waypoints.map((w) => (
        <Marker key={`waypoint-${w.id}`} id={`waypoint-${w.id}`} lngLat={[w.lng, w.lat]}>
          <View accessible style={styles.waypoint} accessibilityRole="image" accessibilityLabel={w.name}>
            <View style={styles.waypointIcon}>
              <SvgXml xml={strokeSvg(WAYPOINT_ICON[w.kind], colors.ink, 1.9)} width={13} height={13} />
            </View>
            {zoom >= LABELS_ZOOM && <Text style={styles.waypointName}>{w.short}</Text>}
          </View>
        </Marker>
      ))}

      {points.map((p) => (
        <Marker key={`point-${p.id}`} id={`point-${p.id}`} lngLat={[p.lng, p.lat]} onPress={() => onPointPress(p)}>
          <View
            style={[
              styles.point,
              { borderColor: pointColor(p.category) },
              p.id === selectedPointId && styles.pointSelected,
            ]}
            accessible
            accessibilityRole="button"
            accessibilityLabel={p.name}
          >
            <SvgXml xml={strokeSvg(pointIcon(p.category), pointColor(p.category), 2)} width={15} height={15} />
          </View>
        </Marker>
      ))}

      {location && (
        <Marker id="user" lngLat={[location.lng, location.lat]}>
          <View accessible style={styles.userHalo} accessibilityRole="image" accessibilityLabel={t("map.you")}>
            <View style={styles.user} />
          </View>
        </Marker>
      )}

      {state &&
        POSTS.map((post) => {
          const pos = state.positions[post];
          if (!pos) return null;
          const off = noSignal(pos.ts, now);
          return (
            <Marker key={`post-${post}`} id={`post-${post}`} lngLat={[pos.lng, pos.lat]}>
              <View style={styles.postWrap}>
                <View
                  style={[styles.post, { backgroundColor: POST_COLOR[post] }, off && styles.postOff]}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={t(`map.post.${post}`)}
                >
                  {post === "head" && (
                    <Svg width={16} height={16} viewBox="0 0 24 24">
                      <Path d="M6 3l12 9-12 9z" fill={colors.white} />
                    </Svg>
                  )}
                </View>
                {post === "head" && (
                  <Text style={styles.headBubble}>
                    {off ? t("map.headNoSignal") : t("map.headHere", { ago: timeAgo(pos.ts, now, t) })}
                  </Text>
                )}
              </View>
            </Marker>
          );
        })}
    </Map>
  );
}

const POST_COLOR: Record<Post, string> = {
  head: mapColors.head,
  middle: mapColors.middle,
  tail: mapColors.tail,
};

// The shared icons are the inside of a 24×24 stroked SVG.
function strokeSvg(inner: string, color: string, width: number): string {
  return (
    `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" ` +
    `stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
  );
}

const styles = StyleSheet.create({
  waypoint: { flexDirection: "row", alignItems: "center", gap: 4 },
  waypointIcon: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  waypointName: {
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.ink,
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: "hidden",
  },
  point: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    borderWidth: 2,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  pointSelected: { transform: [{ scale: 1.25 }], borderWidth: 3 },
  userHalo: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: "rgba(43,53,222,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  user: {
    width: 16,
    height: 16,
    borderRadius: radius.full,
    backgroundColor: mapColors.user,
    borderWidth: 3,
    borderColor: colors.white,
  },
  postWrap: { alignItems: "center", gap: 4 },
  post: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  postOff: { opacity: 0.45 },
  headBubble: {
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.white,
    backgroundColor: colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    overflow: "hidden",
  },
});
