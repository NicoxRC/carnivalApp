import type { SessionUser } from "./api/auth";
import type { Post } from "./types";

// The rules for reporting the parade's position, the same in the web's panel
// and in the app: who may report what, which GPS readings are good enough and
// what waits on the phone while there is no signal.

/** How often the position goes out on its own. */
export const SEND_INTERVAL_MS = 20_000;
/** A reading older than this no longer says where the person is. */
const STALE_FIX_MS = 60_000;
/** The backend takes at most this many points in one request (`MAX_BATCH`). */
export const MAX_QUEUE = 200;
export const ACCEPTABLE_ACCURACY_M = 100;

export interface Fix {
  lat: number;
  lng: number;
  accuracyM: number;
  ts: number;
}

/** A point waiting to be sent. `post` goes only when the person chose it: a reporter's is set by the backend. */
export type QueuedPoint = { ts: number; post?: Post } & (
  | { lat: number; lng: number; accuracyM: number }
  | { waypointId: string }
);

export type GpsState = "off" | "searching" | "ok" | "denied" | "error";
export type NetworkState = "ok" | "no_signal" | "session_expired";

export type ReportAccess =
  /** Always this post: the person cannot change it. */
  | { kind: "assigned"; post: Post }
  /** May send for any post and has none of their own: they pick one before starting. */
  | { kind: "choose" }
  | { kind: "none" };

export function reportAccess(user: Pick<SessionUser, "permissions" | "post">): ReportAccess {
  const any = user.permissions.includes("positions:any");
  if (user.post !== null && (any || user.permissions.includes("positions:own"))) {
    return { kind: "assigned", post: user.post };
  }
  return any ? { kind: "choose" } : { kind: "none" };
}

// The team's screens are only in Spanish.
export const POST_TEXT: Record<Post, { name: string; help: string }> = {
  head: { name: "Cabeza", help: "Caminá con la primera carroza o comparsa." },
  middle: { name: "Mitad", help: "Caminá a la mitad del desfile." },
  tail: { name: "Cola", help: "Caminá con lo último del desfile." },
};

/** The backup rule between reporters does not apply to who picks a post. */
export const CHOOSE_WARNING =
  "Elegí solo un puesto que nadie esté reportando. Si dos celulares mandan el mismo, el desfile salta de un lado a otro en el mapa.";

/** The point to send for a GPS reading, or `null` when it is too old or too vague. */
export function pointFromFix(fix: Fix | null, now: number, post: Post | null = null): QueuedPoint | null {
  if (!fix || now - fix.ts > STALE_FIX_MS || fix.accuracyM > ACCEPTABLE_ACCURACY_M) return null;
  return { lat: fix.lat, lng: fix.lng, accuracyM: Math.round(fix.accuracyM), ts: now, ...(post && { post }) };
}

/** The point to send when there is no GPS: the person says which waypoint they are at. */
export function pointFromWaypoint(waypointId: string, now: number, post: Post | null = null): QueuedPoint {
  return { waypointId, ts: now, ...(post && { post }) };
}

/** When it is full, the oldest points are the ones that go. */
export function addToQueue(queue: QueuedPoint[], point: QueuedPoint): QueuedPoint[] {
  return [...queue, point].slice(-MAX_QUEUE);
}

/** What is left after sending `batch`, keeping the points that arrived meanwhile. */
export function withoutSent(queue: QueuedPoint[], batch: QueuedPoint[]): QueuedPoint[] {
  const sent = new Set(batch);
  return queue.filter((point) => !sent.has(point));
}

/** The body of `POST /api/positions`, with the times on the server's clock. */
export function positionsBody(batch: QueuedPoint[], clockOffsetMs: number): string {
  return JSON.stringify(batch.map((point) => ({ ...point, ts: point.ts + clockOffsetMs })));
}
