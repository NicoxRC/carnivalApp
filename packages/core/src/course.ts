import along from "@turf/along";
import turfLength from "@turf/length";
import lineSliceAlong from "@turf/line-slice-along";
import nearestPointOnLine from "@turf/nearest-point-on-line";
import { point } from "@turf/helpers";
import type { Feature, LineString } from "geojson";

import { translate, type Translator } from "./i18n-texts";
import type { Waypoint, Course, WaypointKind } from "./types";

// The course comes from the backend (`GET /api/course`, see `useCourse`): these
// functions take it as an argument instead of reading a fixed one.

const inSpanish: Translator = (key, vars) => translate("es", key, vars);

export const MAX_USER_OFFSET_M = 600;

export interface Projection {
  metres: number;
  offsetM: number;
  lat: number;
  lng: number;
}

export function projectOnCourse(course: Course, lat: number, lng: number): Projection {
  const snap = nearestPointOnLine(course.geojson, point([lng, lat]), { units: "kilometers" });
  const [snapLng, snapLat] = snap.geometry.coordinates;
  return {
    metres: (snap.properties.location ?? 0) * 1000,
    offsetM: (snap.properties.dist ?? 0) * 1000,
    lat: snapLat,
    lng: snapLng,
  };
}

export function pointAtMetre(course: Course, metres: number): { lat: number; lng: number } {
  const clamped = Math.min(Math.max(metres, 0), course.lengthMetres);
  const p = along(course.geojson, clamped / 1000, { units: "kilometers" });
  const [lng, lat] = p.geometry.coordinates;
  return { lat, lng };
}

export const EMPTY_LINE: Feature<LineString> = {
  type: "Feature",
  properties: {},
  geometry: { type: "LineString", coordinates: [] },
};

/**
 * The piece of the course between two metres, to draw it: the stretch the
 * parade covers, the one still ahead, a crowd bin. Empty when it is shorter
 * than a metre.
 */
export function stretch(course: Course, fromM: number, toM: number): Feature<LineString> {
  const a = Math.max(0, Math.min(fromM, course.lengthMetres));
  const b = Math.max(0, Math.min(toM, course.lengthMetres));
  if (b - a < 1) return EMPTY_LINE;
  try {
    return lineSliceAlong(course.geojson, a / 1000, b / 1000, { units: "kilometers" });
  } catch {
    return EMPTY_LINE;
  }
}

export function nearestWaypoint(course: Course, metres: number): Waypoint | null {
  let best: Waypoint | null = null;
  let bestDistance = Infinity;
  for (const h of course.waypoints) {
    const d = Math.abs(h.metres - metres);
    if (d < bestDistance) {
      bestDistance = d;
      best = h;
    }
  }
  return best;
}

const WAYPOINT_RADIUS_M = 180;

export interface CourseReference {
  phrase: string;
  waypoint: Waypoint | null;
}

export function describePosition(
  course: Course,
  metres: number,
  subject: "it" | "you" = "it",
  t: Translator = inSpanish,
): CourseReference {
  if (course.waypoints.length === 0) return { phrase: "", waypoint: null };

  const near = nearestWaypoint(course, metres);
  if (near && Math.abs(near.metres - metres) <= WAYPOINT_RADIUS_M) {
    return { phrase: t(`ref.${subject}.at`, { a: near.name }), waypoint: near };
  }

  const previous = [...course.waypoints].reverse().find((h) => h.metres <= metres) ?? null;
  const next = course.waypoints.find((h) => h.metres > metres) ?? null;

  if (previous && next) {
    return { phrase: t(`ref.${subject}.between`, { a: previous.short, b: next.short }), waypoint: next };
  }
  if (next) return { phrase: t(`ref.${subject}.before`, { a: next.name }), waypoint: next };
  if (previous) return { phrase: t(`ref.${subject}.past`, { a: previous.name }), waypoint: previous };
  return { phrase: "", waypoint: null };
}

export interface CourseDefinition {
  id: string;
  name: string;
  official: boolean;
  warning?: string | null;
  geojson: Feature<LineString>;
  waypoints: { id: string; name: string; short: string; kind: WaypointKind; lat: number; lng: number }[];
}

/**
 * A course measured here, with turf, instead of by the backend: for the seed
 * exporter and the tests. The app uses the metres the backend sends.
 */
export function measureCourse(definition: CourseDefinition): Course {
  const base: Course = {
    id: definition.id,
    name: definition.name,
    official: definition.official,
    warning: definition.warning ?? undefined,
    geojson: definition.geojson,
    lengthMetres: turfLength(definition.geojson, { units: "kilometers" }) * 1000,
    waypoints: [],
  };
  const waypoints = definition.waypoints
    .map((h) => {
      const projection = projectOnCourse(base, h.lat, h.lng);
      return { ...h, metres: projection.metres, offsetM: projection.offsetM };
    })
    .sort((a, b) => a.metres - b.metres);
  return { ...base, waypoints };
}
