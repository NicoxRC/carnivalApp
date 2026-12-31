import { pointAtMetre } from "./course";
import type { Course, ParadeState } from "./types";

export interface Destination {
  lat: number;
  lng: number;
}

/** The parade is moving: not just on the calendar, someone is reporting its head. */
export function isLive(state: ParadeState | null): boolean {
  return state?.state === "in_progress" && Boolean(state.positions.head);
}

/** Where "take me to the parade" goes: its head while it is live, the start of the course otherwise. */
export function paradeDestination(course: Course, state: ParadeState | null): Destination {
  const head = state?.positions.head;
  return pointAtMetre(course, isLive(state) && head ? head.metres : 0);
}

/** Walking directions from wherever the person is, in Apple Maps or Google Maps. */
export function walkingDirectionsUrl({ lat, lng }: Destination, maps: "apple" | "google"): string {
  const to = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  return maps === "apple"
    ? `https://maps.apple.com/?daddr=${to}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=walking`;
}
