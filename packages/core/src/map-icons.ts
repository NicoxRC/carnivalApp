import type { WaypointKind } from "./types";

// The icons and colours of what the map shows besides the parade, shared by
// the web and the app. Each icon is the inside of a 24×24 SVG drawn with a
// stroke (no fill): the web puts it in an <svg>, the app in react-native-svg.

export const BUSINESS_COLOR = "#2fa898";

export const SERVICE_COLOR = "#3b3a7a";

export const WAYPOINT_ICON: Record<WaypointKind, string> = {
  church: '<path d="M12 2v3M10.5 3.5h3M12 5 7 9v12h10V9z"/>',
  mall: '<path d="M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2"/>',
  school: '<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v5c0 1 2 2 5 2s5-1 5-2v-5"/>',
  university: '<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v5c0 1 2 2 5 2s5-1 5-2v-5"/>',
  square: '<path d="M4 20h16M7 20V9l5-4 5 4v11"/><path d="M10 20v-5h4v5"/>',
  park: '<path d="M12 3 7 12h10zM12 8l-4 7h8z"/><path d="M12 15v6"/>',
  stadium: '<ellipse cx="12" cy="12" rx="9" ry="6"/><ellipse cx="12" cy="12" rx="4" ry="2.6"/>',
  hospital: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
};

export const POINT_COLOR: Record<string, string> = {
  stage: "#e43c2f",
  toilet: SERVICE_COLOR,
  water: SERVICE_COLOR,
  first_aid: "#c0271b",
  police: SERVICE_COLOR,
  road_closure: "#8a5a00",
};

export const POINT_ICON: Record<string, string> = {
  stage: '<path d="M4 18V9l8-5 8 5v9z"/>',
  restaurant: '<path d="M7 2v9M5 2v5a2 2 0 0 0 4 0V2M7 11v11M17 2c-1.5 1-2 3-2 5s.5 3 2 3v12"/>',
  tasca: '<path d="M5 3h14l-6 8v7h3v3H8v-3h3v-7z"/>',
  cafe: '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h2a2.5 2.5 0 0 1 0 5h-2M6 2v3M10 2v3M14 2v3"/>',
  ice_cream: '<path d="M8 9a4 4 0 1 1 8 0zM7.5 10h9L12 22z"/>',
  bakery: '<path d="M4 12c0-3 2-5 4-5h8c2 0 4 2 4 5v2a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM9 8v9M15 8v9"/>',
  shop: '<path d="M4 9h16v10H4zM4 9l1.5-5h13L20 9M9 19v-5h6v5"/>',
  bar: '<path d="M9 3h6v4c0 1-1 2-1 3v10h-4V10c0-1-1-2-1-3zM9 7h6"/>',
  pharmacy: '<path d="M5 5h14v14H5zM12 8v8M8 12h8"/>',
  toilet: '<circle cx="8" cy="5" r="2"/><circle cx="16" cy="5" r="2"/><path d="M8 9v11M5.5 13h5M16 9l-2.5 6h5zM16 15v5"/>',
  water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  first_aid: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  police: '<path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/>',
  road_closure: '<circle cx="12" cy="12" r="9"/><path d="M7 12h10"/>',
};

export const DEFAULT_ICON = '<circle cx="12" cy="12" r="7"/>';

export function pointColor(category: string): string {
  return POINT_COLOR[category] ?? BUSINESS_COLOR;
}

export function pointIcon(category: string): string {
  return POINT_ICON[category] ?? DEFAULT_ICON;
}
