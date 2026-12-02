"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { requestApi } from "@/lib/api/client";
import { parseCourse } from "@onde/core/api/course";
import type { Course } from "@onde/core/types";

// The course of the current parade, read once and shared: the map, the ETA bar
// and the cards all ask for it, and it is one request, not one per component.
// It lives outside React so every screen sees the same one.

export interface CourseLoad {
  course: Course | null;
  // It could not be read and there is no copy: the screen offers to retry.
  failed: boolean;
}

const EMPTY: CourseLoad = { course: null, failed: false };

let snapshot: CourseLoad = EMPTY;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: CourseLoad) {
  snapshot = next;
  for (const listener of listeners) listener();
}

/**
 * Reads the course again. `fresh` skips the browser's HTTP cache: used when the
 * live state says the current parade walks another course.
 */
export function loadCourse(fresh = false): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = requestApi("/api/course", fresh ? { cache: "no-cache" } : undefined)
    .then((r) => r.json())
    .then((json) => publish({ course: parseCourse(json), failed: false }))
    .catch((error: unknown) => {
      // No network is expected (the street, no signal): not worth a warning.
      if (!(error instanceof TypeError)) console.warn("Could not read the course:", error);
      // The one already shown stays: a failed refresh does not take the map away.
      if (!snapshot.course) publish({ course: null, failed: true });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function onVisible() {
  if (document.visibilityState === "visible") void loadCourse();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) document.addEventListener("visibilitychange", onVisible);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) document.removeEventListener("visibilitychange", onVisible);
  };
}

const read = () => snapshot;
const readOnServer = () => EMPTY;

/** For the tests: forget the course, as if the app had just opened. */
export function resetCourse() {
  snapshot = EMPTY;
  inFlight = null;
  byId.clear();
}

/**
 * The course of the current parade. With `courseId` (the one the live state
 * says), it is read again when the current parade walks another course: the
 * parade of the 3rd finished and the 4th is now the current one.
 */
export function useCourse(courseId?: string | null): CourseLoad & { retry: () => void } {
  const load = useSyncExternalStore(subscribe, read, readOnServer);
  const loadedId = load.course?.id ?? null;

  useEffect(() => {
    if (!snapshot.course && !inFlight) void loadCourse();
  }, []);

  useEffect(() => {
    if (courseId && loadedId && courseId !== loadedId) void loadCourse(true);
  }, [courseId, loadedId]);

  return { ...load, retry: () => void loadCourse() };
}

// Courses by id, read once each: several parades of the schedule may walk the same one.
const byId = new Map<string, Promise<Course>>();

function courseById(courseId: string): Promise<Course> {
  let pending = byId.get(courseId);
  if (!pending) {
    pending = requestApi(`/api/courses/${encodeURIComponent(courseId)}`)
      .then((r) => r.json())
      .then(parseCourse);
    // A failure is not remembered: the next time it is asked again.
    pending.catch(() => byId.delete(courseId));
    byId.set(courseId, pending);
  }
  return pending;
}

/** Any course by id, for the schedule: each parade says which one it walks. */
export function useCourseById(courseId: string | null): CourseLoad {
  const [loaded, setLoaded] = useState<{ id: string } & CourseLoad>({ id: "", ...EMPTY });

  useEffect(() => {
    if (!courseId) return;
    let alive = true;
    courseById(courseId).then(
      (course) => {
        if (alive) setLoaded({ id: courseId, course, failed: false });
      },
      (error: unknown) => {
        if (!(error instanceof TypeError)) console.warn("Could not read the course:", error);
        if (alive) setLoaded({ id: courseId, course: null, failed: true });
      },
    );
    return () => {
      alive = false;
    };
  }, [courseId]);

  return courseId && loaded.id === courseId ? { course: loaded.course, failed: loaded.failed } : EMPTY;
}
