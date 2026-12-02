import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { offerActive } from "./businesses";
import { EMPTY_LINE, projectOnCourse, stretch } from "./course";
import { haversineDistance } from "./geo";
import { SAMPLE_COURSE as COURSE } from "./test/course";
import type { Business, ParadeState, Position } from "./types";

function lineLength(coords: number[][]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineDistance(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]);
  }
  return total;
}

describe("stretch", () => {
  it("cuts the part of the course between two distances", () => {
    const line = stretch(COURSE, 300, 900);
    const coords = line.geometry.coordinates;
    assert.ok(Math.abs(lineLength(coords) - 600) < 10);
    const [lng, lat] = coords[0];
    assert.ok(Math.abs(projectOnCourse(COURSE, lat, lng).metres - 300) < 10);
  });

  it("stays inside the course and is empty when there is nothing to draw", () => {
    const all = stretch(COURSE, -500, COURSE.lengthMetres + 500);
    assert.ok(Math.abs(lineLength(all.geometry.coordinates) - COURSE.lengthMetres) < 15);
    assert.equal(stretch(COURSE, 400, 400), EMPTY_LINE);
    assert.equal(stretch(COURSE, 900, 300), EMPTY_LINE);
  });
});

describe("offerActive", () => {
  const front = COURSE.waypoints[1];
  const business = (overrides: Partial<Business>): Business => ({
    id: "b1",
    name: "Tasca",
    category: "tasca",
    description: "",
    address: "",
    hours: "",
    lat: front.lat,
    lng: front.lng,
    plan: "basic",
    offer: "2x1",
    offerTiming: "always",
    menu: [],
    whatsapp: null,
    link: null,
    visible: true,
    ...overrides,
  });
  const at = (metres: number): Position => ({ post: "head", lat: 0, lng: 0, metres, accuracyM: null, ts: 0 });
  const parade = (head: number, tail: number): ParadeState => ({
    paradeId: "p",
    name: "Desfile",
    state: "in_progress",
    date: "2027-01-02",
    startTime: "14:00",
    courseId: COURSE.id,
    positions: { head: at(head), tail: { ...at(tail), post: "tail" } },
    headHistory: [],
    announcements: [],
    serverTs: 0,
  });
  const metres = projectOnCourse(COURSE, front.lat, front.lng).metres;

  it("needs a plan and an offer", () => {
    assert.equal(offerActive(business({ plan: null }), null, COURSE), false);
    assert.equal(offerActive(business({ offer: null }), null, COURSE), false);
    assert.equal(offerActive(business({}), null, null), true);
  });

  it("shows 'before' until the head passes and 'after' once the tail has", () => {
    const before = business({ offerTiming: "before" });
    const after = business({ offerTiming: "after" });
    assert.equal(offerActive(before, null, COURSE), true);
    assert.equal(offerActive(before, parade(metres - 200, metres - 800), COURSE), true);
    assert.equal(offerActive(before, parade(metres + 200, metres - 400), COURSE), false);
    assert.equal(offerActive(after, parade(metres + 200, metres - 400), COURSE), false);
    assert.equal(offerActive(after, parade(metres + 900, metres + 100), COURSE), true);
  });
});
