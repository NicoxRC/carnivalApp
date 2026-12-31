import { parsePositionsResult } from "@onde/core/api/auth";
import {
  addToQueue,
  MAX_QUEUE,
  pointFromFix,
  pointFromWaypoint,
  positionsBody,
  SEND_INTERVAL_MS,
  withoutSent,
  type Fix,
  type GpsState,
  type NetworkState,
  type QueuedPoint,
} from "@onde/core/reporting";
import type { Post } from "@onde/core/types";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { useSyncExternalStore } from "react";

import { ApiError } from "@/api/client";
import { teamRequest } from "@/api/team";
import { leaveTeam } from "@/hooks/use-team";
import { readStored, writeStored } from "@/storage";
import { colors } from "@/theme";

// Reporting the parade's position. It lives outside React: the system hands
// over the locations with the screen locked, when no component is watching.
// This module is imported by the root layout, because the task has to be
// defined when the app launches.

const TASK = "onde-report-position";
const QUEUE_KEY = "onde:reporter-queue";
/** How often it checks whether something has to go out. */
const CHECK_MS = 5_000;

export interface Reporting {
  active: boolean;
  /** The post the person picked, `null` when it is the one of their user. */
  post: Post | null;
  gps: GpsState;
  fix: Fix | null;
  network: NetworkState;
  lastSentAt: number | null;
  pending: number;
  /** Another reporter holds the post: this one is the backup. */
  onHold: boolean;
}

const IDLE: Reporting = {
  active: false,
  post: null,
  gps: "off",
  fix: null,
  network: "ok",
  lastSentAt: null,
  pending: 0,
  onHold: false,
};

const isQueue = (value: unknown): value is QueuedPoint[] => Array.isArray(value);

let queue: QueuedPoint[] = (readStored(QUEUE_KEY, isQueue) ?? []).slice(-MAX_QUEUE);
let snapshot: Reporting = { ...IDLE, pending: queue.length };
let clockOffsetMs = 0;
let sending = false;
let lastRoundAt = 0;
let timer: ReturnType<typeof setInterval> | null = null;
// Each start has its own number: one that was stopped while the permission was asked does not go on.
let run = 0;
const listeners = new Set<() => void>();

function publish(changes: Partial<Reporting>) {
  snapshot = { ...snapshot, ...changes };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setQueue(next: QueuedPoint[]) {
  queue = next;
  writeStored(QUEUE_KEY, queue.length > 0 ? queue : null);
  publish({ pending: queue.length });
}

async function flush(): Promise<void> {
  if (sending || queue.length === 0) return;
  sending = true;
  const batch = queue;
  try {
    const r = await teamRequest("/api/positions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: positionsBody(batch, clockOffsetMs),
    });
    const result = parsePositionsResult(await r.json());
    clockOffsetMs = result.serverTs - Date.now();
    setQueue(withoutSent(queue, batch));
    publish({ onHold: result.waiting, lastSentAt: Date.now(), network: "ok" });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await stopLocation();
      publish({ active: false, gps: "off", fix: null, network: "session_expired" });
      await leaveTeam({ expired: true });
      return;
    }
    // The backend will never take this batch: keeping it would block the rest.
    if (error instanceof ApiError && error.status === 400) setQueue(withoutSent(queue, batch));
    publish({ network: "no_signal" });
  } finally {
    sending = false;
  }
}

function enqueueFix(): boolean {
  const point = pointFromFix(snapshot.fix, Date.now(), snapshot.post);
  if (point) setQueue(addToQueue(queue, point));
  return point !== null;
}

/** Every `SEND_INTERVAL_MS`, whoever calls: the timer, or the system with a new location. */
function round() {
  if (!snapshot.active || Date.now() - lastRoundAt < SEND_INTERVAL_MS) return;
  if (!enqueueFix() && queue.length === 0) return;
  lastRoundAt = Date.now();
  void flush();
}

async function stopLocation() {
  run += 1;
  if (timer) clearInterval(timer);
  timer = null;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  } catch {}
}

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (!snapshot.active) {
    // Left running by an app that was closed: nobody asked for it now.
    await stopLocation();
    return;
  }
  if (error) {
    publish({ gps: "error" });
    return;
  }
  const last = data?.locations?.at(-1);
  if (!last) return;
  publish({
    gps: "ok",
    fix: {
      lat: last.coords.latitude,
      lng: last.coords.longitude,
      accuracyM: last.coords.accuracy ?? Infinity,
      ts: last.timestamp,
    },
  });
  round();
});

/**
 * Starts sending the position, also with the screen locked. Has to be called
 * with the app open: that is why "while using the app" is permission enough.
 * `post` is only for who picks one; a reporter's own is set by the backend.
 */
export async function startReporting(post: Post | null = null) {
  if (snapshot.active) return;
  const mine = ++run;
  lastRoundAt = 0;
  publish({ active: true, post, lastSentAt: null, gps: "searching", fix: null, network: "ok", onHold: false });
  timer = setInterval(round, CHECK_MS);
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (mine !== run) return;
    if (!granted) {
      publish({ gps: "denied" });
      return;
    }
    await Location.startLocationUpdatesAsync(TASK, {
      // The most precise one also keeps the locations coming while the parade stands still.
      accuracy: Location.Accuracy.Highest,
      timeInterval: CHECK_MS,
      distanceInterval: 0,
      activityType: Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Estás reportando el desfile",
        notificationBody: "Onde está mandando tu ubicación. Para parar, abrí la app y tocá «Terminar el recorrido».",
        notificationColor: colors.brand,
        killServiceOnDestroy: true,
      },
    });
    // Stopped while it was starting.
    if (mine !== run && !snapshot.active) await Location.stopLocationUpdatesAsync(TASK);
  } catch {
    if (mine === run) publish({ gps: "error" });
  }
}

/** Stops reading the location and sends what was left. */
export async function stopReporting() {
  publish({ active: false, gps: "off", fix: null, onHold: false });
  await stopLocation();
  await flush();
}

/** Sends the position now. `false` when there is no good GPS reading. */
export function imHere(): boolean {
  const ok = enqueueFix();
  if (ok) void flush();
  return ok;
}

export function markWaypoint(waypointId: string) {
  setQueue(addToQueue(queue, pointFromWaypoint(waypointId, Date.now(), snapshot.post)));
  void flush();
}

/** Logs the team out. What was not sent goes too: the next person on this phone is not who walked it. */
export async function logOutTeam() {
  await stopLocation();
  setQueue([]);
  publish(IDLE);
  await leaveTeam();
}

/** When the app launches: a location left on by an app that was closed is turned off. */
export async function stopLeftoverReporting() {
  if (!snapshot.active) await stopLocation();
}

export function useReporting(): Reporting {
  return useSyncExternalStore(subscribe, () => snapshot);
}
