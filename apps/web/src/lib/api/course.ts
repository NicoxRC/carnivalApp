import type { Feature, LineString, Position } from "geojson";

import { bool, list, num, obj, oneOf, str, strOrNull, withoutInvalid } from "@/lib/api/parse";
import { WAYPOINT_KINDS, type Course, type Waypoint } from "@/lib/types";

function waypoint(v: unknown): Waypoint {
  const o = obj(v, "waypoints[]");
  return {
    id: str(o, "id"),
    name: str(o, "name"),
    short: str(o, "short"),
    kind: oneOf(WAYPOINT_KINDS, o, "kind"),
    lat: num(o, "lat"),
    lng: num(o, "lng"),
    metres: num(o, "metres"),
    offsetM: num(o, "offsetM"),
  };
}

function coordinate(v: unknown): Position {
  if (Array.isArray(v) && v.length >= 2 && v.every((n) => typeof n === "number" && Number.isFinite(n))) {
    return [v[0] as number, v[1] as number];
  }
  throw new Error("Invalid API response: a point of the course is not a coordinate.");
}

// The line, bare or inside a Feature: the map always gets a Feature.
function line(v: unknown): Feature<LineString> {
  const o = obj(v, "geojson");
  const geometry = o.type === "Feature" ? obj(o.geometry, "geojson.geometry") : o;
  if (geometry.type !== "LineString") throw new Error("Invalid API response: the course is not a LineString.");
  const coordinates = list(geometry.coordinates, "geojson.coordinates").map(coordinate);
  if (coordinates.length < 2) throw new Error("Invalid API response: the course needs two points.");
  return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } };
}

export function parseCourse(json: unknown): Course {
  const o = obj(json, "the course");
  return {
    id: str(o, "id"),
    name: str(o, "name"),
    official: bool(o, "official"),
    warning: strOrNull(o, "warning") ?? undefined,
    geojson: line(o.geojson),
    lengthMetres: num(o, "lengthM"),
    // In order along the course: "between X and Y" depends on it.
    waypoints: withoutInvalid(list(o.waypoints, "waypoints"), waypoint, "a waypoint").sort(
      (a, b) => a.metres - b.metres,
    ),
  };
}
