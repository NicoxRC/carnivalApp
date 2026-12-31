import { describe, expect, it } from "vitest";

import {
  addToQueue,
  MAX_QUEUE,
  pointFromFix,
  pointFromWaypoint,
  positionsBody,
  reportAccess,
  withoutSent,
  type QueuedPoint,
} from "./reporting";

const NOW = 1_800_000_000_000;
const FIX = { lat: 1.21, lng: -77.28, accuracyM: 8.4, ts: NOW };

describe("who may report", () => {
  it("a reporter keeps the post they were given", () => {
    expect(reportAccess({ permissions: ["positions:own"], post: "tail" })).toEqual({ kind: "assigned", post: "tail" });
  });

  it("whoever may send any post picks one, unless they have their own", () => {
    expect(reportAccess({ permissions: ["positions:any"], post: null })).toEqual({ kind: "choose" });
    expect(reportAccess({ permissions: ["positions:any"], post: "head" })).toEqual({ kind: "assigned", post: "head" });
  });

  it("nobody else can", () => {
    expect(reportAccess({ permissions: ["positions:own"], post: null })).toEqual({ kind: "none" });
    expect(reportAccess({ permissions: ["photos:moderate"], post: "head" })).toEqual({ kind: "none" });
  });
});

describe("points to send", () => {
  it("come from a recent and precise reading, with the post only when it was chosen", () => {
    expect(pointFromFix(FIX, NOW)).toEqual({ lat: 1.21, lng: -77.28, accuracyM: 8, ts: NOW });
    expect(pointFromFix(FIX, NOW, "middle")).toMatchObject({ post: "middle" });
    expect(pointFromWaypoint("w1", NOW, "head")).toEqual({ waypointId: "w1", ts: NOW, post: "head" });
  });

  it("are not made from an old or vague reading", () => {
    expect(pointFromFix(null, NOW)).toBeNull();
    expect(pointFromFix(FIX, NOW + 60_001)).toBeNull();
    expect(pointFromFix({ ...FIX, accuracyM: 101 }, NOW)).toBeNull();
  });

  it("carry the server's time", () => {
    expect(JSON.parse(positionsBody([pointFromWaypoint("w1", NOW)], 5_000))).toEqual([{ waypointId: "w1", ts: NOW + 5_000 }]);
  });
});

describe("the queue", () => {
  it("drops the oldest when full, and a send never takes points that arrived meanwhile", () => {
    let queue: QueuedPoint[] = [];
    for (let i = 0; i < MAX_QUEUE; i++) queue = addToQueue(queue, pointFromWaypoint("w1", i));
    const batch = queue;
    queue = addToQueue(queue, pointFromWaypoint("w1", MAX_QUEUE));

    expect(queue).toHaveLength(MAX_QUEUE);
    expect(queue[0].ts).toBe(1);
    expect(withoutSent(queue, batch).map((p) => p.ts)).toEqual([MAX_QUEUE]);
  });
});
