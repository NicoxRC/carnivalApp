import { toRange, type MinuteRange } from "@onde/core/eta";

/**
 * The logic behind the onboarding, apart from the screens so it can be tested:
 * the practice course, the ETA the practice shows, what the chosen interests
 * turn on, and the alert the user asked for.
 */

/* ------------------------------ Practice course ----------------------------- */

/** Size of the drawing the practice course lives in (SVG units). */
export const DEMO_WIDTH = 342;
export const DEMO_HEIGHT = 262;

/** How long the practice course pretends to be, and how fast its parade moves. */
export const DEMO_COURSE_M = 4100;
export const DEMO_SPEED_KMH = 1.8;
const DEMO_SPEED_M_PER_MIN = (DEMO_SPEED_KMH * 1000) / 60;

/** The parade's body (tail to head) in the practice, as a share of the course. */
export const DEMO_BODY = 0.13;

type Point = [number, number];

// Two cubic Bézier curves, the second one smooth with the first. The shape is
// only decoration: what matters is that it is a line you can go along, which is
// what the real course is too (the app is 1D: a point is just "how far along").
const CURVES: [Point, Point, Point, Point][] = [
  [[26, 34], [82, 54], [92, 116], [142, 140]],
  [[142, 140], [192, 164], [232, 178], [314, 228]],
];

function bezier([p0, p1, p2, p3]: [Point, Point, Point, Point], t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

const SAMPLES_PER_CURVE = 80;

const POINTS: Point[] = CURVES.flatMap((curve, i) =>
  Array.from({ length: SAMPLES_PER_CURVE + 1 }, (_, k) => bezier(curve, k / SAMPLES_PER_CURVE)).slice(i === 0 ? 0 : 1),
);

// Cumulative length up to each sample, to turn "how far along" into a point.
const ALONG: number[] = [0];
for (let i = 1; i < POINTS.length; i++) {
  ALONG.push(ALONG[i - 1] + Math.hypot(POINTS[i][0] - POINTS[i - 1][0], POINTS[i][1] - POINTS[i - 1][1]));
}
const TOTAL = ALONG[ALONG.length - 1];

const clamp01 = (p: number) => Math.min(1, Math.max(0, p));

/** The point at `p` (0 = start of the course, 1 = end), in drawing units. */
export function demoPoint(p: number): Point {
  const target = clamp01(p) * TOTAL;
  let i = 1;
  while (i < ALONG.length - 1 && ALONG[i] < target) i++;
  const span = ALONG[i] - ALONG[i - 1] || 1;
  const k = (target - ALONG[i - 1]) / span;
  return [
    POINTS[i - 1][0] + (POINTS[i][0] - POINTS[i - 1][0]) * k,
    POINTS[i - 1][1] + (POINTS[i][1] - POINTS[i - 1][1]) * k,
  ];
}

/** How far along the course the point nearest to (x, y) is. The practice's "projection". */
export function demoNearest(x: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < POINTS.length; i++) {
    const d = (POINTS[i][0] - x) ** 2 + (POINTS[i][1] - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return ALONG[best] / TOTAL;
}

/** The stretch of the course between two shares, as points to draw a line through. */
export function demoStretch(from: number, to: number): string {
  const a = clamp01(from) * TOTAL;
  const b = clamp01(to) * TOTAL;
  if (b - a < 0.5) return "";
  const inside = POINTS.filter((_, i) => ALONG[i] > a && ALONG[i] < b);
  return [demoPoint(from), ...inside, demoPoint(to)].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

/* ------------------------------- Practice ETA ------------------------------- */

/** Inside this distance from the head the parade is "passing in front of you". */
const HERE_M = 120;

export type DemoEta =
  | { kind: "arriving"; range: MinuteRange; distanceM: number }
  | { kind: "here"; distanceM: number }
  | { kind: "head_passed"; headDistanceM: number; tailDistanceM: number }
  | { kind: "all_passed"; headDistanceM: number };

/**
 * What the real ETA would say for a user at `user` and a parade whose head is at
 * `head` (both as a share of the course). It uses the real rounding (`toRange`):
 * the practice must not teach an exact minute that the app never gives.
 */
export function demoEta(user: number, head: number): DemoEta {
  const tail = head - DEMO_BODY;
  const distanceM = (user - head) * DEMO_COURSE_M;

  if (Math.abs(distanceM) <= HERE_M) return { kind: "here", distanceM: Math.abs(distanceM) };
  if (distanceM > 0) return { kind: "arriving", range: toRange(distanceM / DEMO_SPEED_M_PER_MIN), distanceM };
  if (user < tail - 0.002) return { kind: "all_passed", headDistanceM: Math.abs(distanceM) };
  return {
    kind: "head_passed",
    headDistanceM: Math.abs(distanceM),
    tailDistanceM: Math.abs((user - tail) * DEMO_COURSE_M),
  };
}

/* -------------------------------- Interests --------------------------------- */

/** What can be chosen, in the order it is shown. The parade is always on. */
export const INTERESTS = ["business", "stage", "crowd"] as const;
export type Interest = (typeof INTERESTS)[number];

/** The map layers an interest turns on. The crowd map is not a layer: it is its own switch. */
export function layersFor(interests: Interest[]): string[] {
  return ["parade", ...interests.filter((i) => i !== "crowd")];
}

export type LocationChoice = "gps" | "manual" | null;

export interface OnboardingResult {
  /** Layers to start with, `parade` always among them. */
  layers: string[];
  crowd: boolean;
  location: LocationChoice;
  /** The alert asked for, `null` when switched off. Kept in the account if one is made. */
  alertMinutes: AlertMinutes | null;
}

/** What skipping the onboarding leaves: the map with nothing extra. */
export const SKIPPED_ONBOARDING: OnboardingResult = { layers: ["parade"], crowd: false, location: null, alertMinutes: null };

/* ---------------------------------- Alerts ---------------------------------- */

export const ALERT_MINUTES = [5, 10, 15] as const;
export type AlertMinutes = (typeof ALERT_MINUTES)[number];

const WANTED_ALERT_KEY = "sed:alert-wanted";

/** Remembers that the user asked, in the onboarding, to be told when the parade is close. */
export function saveWantedAlert(minutes: AlertMinutes) {
  try {
    localStorage.setItem(WANTED_ALERT_KEY, JSON.stringify({ minutes }));
  } catch {}
}

/**
 * Reads the alert the user asked for and forgets it, so it is armed only once:
 * the first time the app knows where the user is and the parade is coming.
 */
export function takeWantedAlert(): { minutes: AlertMinutes } | null {
  try {
    const raw = localStorage.getItem(WANTED_ALERT_KEY);
    if (raw === null) return null;
    localStorage.removeItem(WANTED_ALERT_KEY);
    const minutes = (JSON.parse(raw) as { minutes?: unknown }).minutes;
    return ALERT_MINUTES.find((m) => m === minutes) ? { minutes: minutes as AlertMinutes } : null;
  } catch {
    return null;
  }
}
