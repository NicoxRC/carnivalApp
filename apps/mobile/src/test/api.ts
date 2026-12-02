import { pointAtMetre } from "@onde/core/course";
import { SAMPLE_COURSE_API } from "@onde/core/test/course";
import type { Course, ParadeState } from "@onde/core/types";

// The backend, replaced: tests never reach the network.

export type Route = (path: string, init: RequestInit) => Response | Promise<Response>;

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export function mockFetch(route: Route) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  jest.spyOn(global, "fetch").mockImplementation(async (input, init = {}) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const path = new URL(href).pathname;
    calls.push({ method: init.method ?? "GET", path, body: typeof init.body === "string" ? JSON.parse(init.body) : null });
    return route(path, init);
  });
  return calls;
}

export { SAMPLE_COURSE_API };

/** The current parade with its head at `headM` metres, reported `agoMs` ago, moving at about 1 km/h. */
export function paradeAt(course: Course, headM: number, now = Date.now(), agoMs = 30_000): ParadeState {
  const head = pointAtMetre(course, headM);
  const ts = now - agoMs;
  return {
    paradeId: "d2-1",
    name: "Desfile de Colonias",
    state: "in_progress",
    date: "2027-01-02",
    startTime: "14:00",
    courseId: course.id,
    positions: { head: { post: "head", ...head, metres: headM, accuracyM: 10, ts } },
    // 10 minutes covering 170 m: a measured speed of about 1 km/h.
    headHistory: [
      { metres: headM - 170, ts: ts - 600_000 },
      { metres: headM, ts },
    ],
    announcements: [],
    serverTs: now,
  };
}
