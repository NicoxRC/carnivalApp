import turfLength from "@turf/length";
import { lineString } from "@turf/helpers";

import type { WaypointKind } from "@onde/core/types";

// A course while the team draws it in the panel. The line is the points in
// order, from the start to the finish, straight between them: the parade does
// not always follow streets, so nothing snaps to them.

/** [lng, lat], the GeoJSON order. */
export type LinePoint = [number, number];

export interface DraftWaypoint {
  id: string;
  name: string;
  short: string;
  kind: WaypointKind;
  lat: number;
  lng: number;
}

export interface CourseDraft {
  // `null` while it has never been saved: the id comes from the name then.
  id: string | null;
  name: string;
  official: boolean;
  warning: string;
  line: LinePoint[];
  waypoints: DraftWaypoint[];
}

export type DraftAction =
  | { type: "append"; point: LinePoint }
  | { type: "move"; index: number; point: LinePoint }
  // Between `index` and `index + 1`: what dragging the middle of a segment does.
  | { type: "insert"; index: number; point: LinePoint }
  | { type: "remove"; index: number }
  | { type: "reverse" }
  | { type: "addWaypoint"; lat: number; lng: number }
  | { type: "moveWaypoint"; id: string; lat: number; lng: number }
  | { type: "editWaypoint"; id: string; changes: Partial<Pick<DraftWaypoint, "name" | "short" | "kind">> }
  | { type: "removeWaypoint"; id: string }
  | { type: "details"; changes: Partial<Pick<CourseDraft, "name" | "official" | "warning">> }
  | { type: "undo" };

export interface Editing {
  draft: CourseDraft;
  // The drafts before each change of the line or the waypoints, for "undo".
  past: CourseDraft[];
}

// Enough to undo a long session; not unbounded.
const MAX_UNDO = 200;

export function emptyDraft(): CourseDraft {
  return { id: null, name: "", official: false, warning: "", line: [], waypoints: [] };
}

export function startEditing(draft: CourseDraft): Editing {
  return { draft, past: [] };
}

function freeWaypointId(waypoints: DraftWaypoint[]): string {
  const used = new Set(waypoints.map((w) => w.id));
  for (let n = 1; ; n++) if (!used.has(`w-${n}`)) return `w-${n}`;
}

function change(draft: CourseDraft, action: DraftAction): CourseDraft {
  switch (action.type) {
    case "append":
      return { ...draft, line: [...draft.line, action.point] };
    case "move":
      return { ...draft, line: draft.line.map((p, i) => (i === action.index ? action.point : p)) };
    case "insert":
      return {
        ...draft,
        line: [...draft.line.slice(0, action.index + 1), action.point, ...draft.line.slice(action.index + 1)],
      };
    case "remove":
      return { ...draft, line: draft.line.filter((_, i) => i !== action.index) };
    case "reverse":
      return { ...draft, line: [...draft.line].reverse() };
    case "addWaypoint":
      return {
        ...draft,
        waypoints: [
          ...draft.waypoints,
          { id: freeWaypointId(draft.waypoints), name: "", short: "", kind: "square", lat: action.lat, lng: action.lng },
        ],
      };
    case "moveWaypoint":
      return {
        ...draft,
        waypoints: draft.waypoints.map((w) => (w.id === action.id ? { ...w, lat: action.lat, lng: action.lng } : w)),
      };
    case "editWaypoint":
      return {
        ...draft,
        waypoints: draft.waypoints.map((w) => (w.id === action.id ? { ...w, ...action.changes } : w)),
      };
    case "removeWaypoint":
      return { ...draft, waypoints: draft.waypoints.filter((w) => w.id !== action.id) };
    case "details":
      return { ...draft, ...action.changes };
    case "undo":
      return draft;
  }
}

export function editCourse(editing: Editing, action: DraftAction): Editing {
  if (action.type === "undo") {
    const previous = editing.past.at(-1);
    return previous ? { draft: previous, past: editing.past.slice(0, -1) } : editing;
  }
  const draft = change(editing.draft, action);
  // Typing a name is not a step to undo: only what is drawn.
  if (action.type === "details" || action.type === "editWaypoint") return { ...editing, draft };
  return { draft, past: [...editing.past, editing.draft].slice(-MAX_UNDO) };
}

export function lineLengthMetres(line: LinePoint[]): number {
  return line.length < 2 ? 0 : turfLength(lineString(line), { units: "kilometers" }) * 1000;
}

/** Where the handles that insert a point go: the middle of each segment. */
export function midpoints(line: LinePoint[]): LinePoint[] {
  return line.slice(1).map(([lng, lat], i) => [(line[i][0] + lng) / 2, (line[i][1] + lat) / 2]);
}

/** What `PUT /api/admin/courses/{id}` takes. */
export function courseBody(draft: CourseDraft) {
  return {
    name: draft.name,
    official: draft.official,
    warning: draft.warning.trim() || null,
    geojson: { type: "LineString", coordinates: draft.line },
    waypoints: draft.waypoints,
  };
}
