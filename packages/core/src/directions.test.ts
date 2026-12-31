import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { pointAtMetre } from "./course";
import { paradeDestination, walkingDirectionsUrl } from "./directions";
import { SAMPLE_COURSE as COURSE } from "./test/course";
import type { ParadeState, ParadeStatus } from "./types";

const START = pointAtMetre(COURSE, 0);

function parade(state: ParadeStatus, headM: number | null): ParadeState {
  return {
    paradeId: "p",
    name: "Desfile",
    state,
    date: "2027-01-02",
    startTime: "14:00",
    courseId: COURSE.id,
    positions:
      headM === null
        ? {}
        : { head: { post: "head", ...pointAtMetre(COURSE, headM), metres: headM, accuracyM: null, ts: 0 } },
    headHistory: [],
    announcements: [],
    serverTs: 0,
  };
}

describe("paradeDestination", () => {
  it("is the head while the parade is live", () => {
    assert.deepEqual(paradeDestination(COURSE, parade("in_progress", 900)), pointAtMetre(COURSE, 900));
  });

  it("is the start of the course when there is no live parade", () => {
    assert.deepEqual(paradeDestination(COURSE, null), START);
    assert.deepEqual(paradeDestination(COURSE, parade("scheduled", null)), START);
    assert.deepEqual(paradeDestination(COURSE, parade("in_progress", null)), START);
    // A finished parade keeps its last head: nobody should walk to it.
    assert.deepEqual(paradeDestination(COURSE, parade("finished", 900)), START);
  });
});

describe("walkingDirectionsUrl", () => {
  it("asks each maps app for a walking route", () => {
    const to = { lat: 1.2136, lng: -77.2811 };
    assert.equal(walkingDirectionsUrl(to, "apple"), "https://maps.apple.com/?daddr=1.213600,-77.281100&dirflg=w");
    assert.equal(
      walkingDirectionsUrl(to, "google"),
      "https://www.google.com/maps/dir/?api=1&destination=1.213600,-77.281100&travelmode=walking",
    );
  });
});
