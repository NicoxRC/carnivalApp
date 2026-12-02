import { parseCourse } from "@onde/core/api/course";
import type { Course } from "@onde/core/types";
import { useEffect, useSyncExternalStore } from "react";
import { AppState, type NativeEventSubscription } from "react-native";

import { getApi } from "@/api/client";

// The course of the current parade, read once and shared by every component
// that needs it. It lives outside React so every screen sees the same one.

export interface CourseLoad {
  course: Course | null;
  // It could not be read and there is no copy: the screen offers to retry.
  failed: boolean;
}

const EMPTY: CourseLoad = { course: null, failed: false };

let snapshot: CourseLoad = EMPTY;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();
let appState: NativeEventSubscription | null = null;

function publish(next: CourseLoad) {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function loadCourse(): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = getApi("/api/course", parseCourse)
    .then((course) => publish({ course, failed: false }))
    // The one already shown stays: a failed refresh does not take the map away.
    .catch(() => {
      if (!snapshot.course) publish({ course: null, failed: true });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  appState ??= AppState.addEventListener("change", (next) => {
    if (next === "active") void loadCourse();
  });
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      appState?.remove();
      appState = null;
    }
  };
}

const read = () => snapshot;

/** For the tests: forget the course, as if the app had just opened. */
export function resetCourse() {
  snapshot = EMPTY;
  inFlight = null;
}

/**
 * The course of the current parade. With `courseId` (the one the live state
 * says), it is read again when the current parade walks another course.
 */
export function useCourse(courseId?: string | null): CourseLoad & { retry: () => void } {
  const load = useSyncExternalStore(subscribe, read);
  const loadedId = load.course?.id ?? null;

  useEffect(() => {
    if (!snapshot.course && !inFlight) void loadCourse();
  }, []);

  useEffect(() => {
    if (courseId && loadedId && courseId !== loadedId) void loadCourse();
  }, [courseId, loadedId]);

  return { ...load, retry: () => void loadCourse() };
}
