import { describe, expect, it } from "vitest";

import {
  DEMO_BODY,
  DEMO_HEIGHT,
  DEMO_WIDTH,
  demoEta,
  demoNearest,
  demoPoint,
  demoStretch,
  layersFor,
  saveWantedAlert,
  takeWantedAlert,
} from "@/lib/onboarding";

describe("the practice course", () => {
  it("goes from one end to the other inside its drawing", () => {
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      const [x, y] = demoPoint(p);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(DEMO_WIDTH);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(DEMO_HEIGHT);
    }
    expect(demoPoint(-1)).toEqual(demoPoint(0));
    expect(demoPoint(2)).toEqual(demoPoint(1));
  });

  it("projects a point back onto where it was taken from: the course is one-dimensional", () => {
    for (const p of [0.05, 0.3, 0.5, 0.66, 0.95]) {
      const [x, y] = demoPoint(p);
      expect(demoNearest(x, y)).toBeCloseTo(p, 2);
    }
  });

  it("projects a point off the course onto the nearest part of it", () => {
    const [x, y] = demoPoint(0.5);
    expect(demoNearest(x + 6, y - 6)).toBeCloseTo(0.5, 1);
  });

  it("draws a stretch, and nothing for an empty one", () => {
    expect(demoStretch(0.2, 0.4).split(" ").length).toBeGreaterThan(2);
    expect(demoStretch(0.4, 0.4)).toBe("");
    expect(demoStretch(0.5, 0.4)).toBe("");
  });
});

describe("the practice ETA", () => {
  it("gives a range in steps of 5, never an exact minute, like the real one", () => {
    for (const user of [0.5, 0.66, 0.9]) {
      const eta = demoEta(user, 0.3);
      expect(eta.kind).toBe("arriving");
      if (eta.kind !== "arriving") continue;
      expect(eta.range.minMin % 5).toBe(0);
      expect(eta.range.maxMin % 5).toBe(0);
      expect(eta.range.maxMin).toBeGreaterThan(eta.range.minMin);
    }
  });

  it("takes longer the further the user is from the head", () => {
    const near = demoEta(0.5, 0.3);
    const far = demoEta(0.9, 0.3);
    if (near.kind !== "arriving" || far.kind !== "arriving") throw new Error("expected both to be arriving");
    expect(far.range.maxMin).toBeGreaterThan(near.range.maxMin);
  });

  it("says the parade is passing when the head is within 120 m, ahead or behind", () => {
    expect(demoEta(0.3, 0.3).kind).toBe("here");
    expect(demoEta(0.3 + 100 / 4100, 0.3).kind).toBe("here");
    expect(demoEta(0.3 - 100 / 4100, 0.3).kind).toBe("here");
  });

  it("tells the head from the whole parade having passed", () => {
    // Between the tail and the head: the head is gone, the tail has not come yet.
    const between = demoEta(0.3 - DEMO_BODY / 2, 0.3);
    expect(between.kind).toBe("head_passed");
    // Behind the tail: it has all passed.
    expect(demoEta(0.3 - DEMO_BODY - 0.05, 0.3).kind).toBe("all_passed");
  });
});

describe("interests", () => {
  it("always keeps the parade, and turns on what was chosen", () => {
    expect(layersFor([])).toEqual(["parade"]);
    expect(layersFor(["business", "stage"])).toEqual(["parade", "business", "stage"]);
  });

  it("does not make the crowd map a layer: it has its own switch", () => {
    expect(layersFor(["crowd"])).toEqual(["parade"]);
    expect(layersFor(["crowd", "business"])).toEqual(["parade", "business"]);
  });
});

describe("the alert asked for in the onboarding", () => {
  it("is remembered once, and forgotten as it is read", () => {
    saveWantedAlert(15);
    expect(takeWantedAlert()).toEqual({ minutes: 15 });
    expect(takeWantedAlert()).toBeNull();
  });

  it("is null when nobody asked", () => {
    expect(takeWantedAlert()).toBeNull();
  });

  it("ignores a value that is not one of the offered minutes, and still forgets it", () => {
    localStorage.setItem("sed:alert-wanted", JSON.stringify({ minutes: 999 }));
    expect(takeWantedAlert()).toBeNull();
    expect(localStorage.getItem("sed:alert-wanted")).toBeNull();

    localStorage.setItem("sed:alert-wanted", "not json");
    expect(takeWantedAlert()).toBeNull();
  });
});
