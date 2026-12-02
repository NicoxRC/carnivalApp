import assert from "node:assert/strict";
import { describe, it } from "vitest";

import {
  courseBody,
  editCourse,
  emptyDraft,
  lineLengthMetres,
  midpoints,
  startEditing,
  type DraftAction,
  type Editing,
  type LinePoint,
} from "@/lib/courseDraft";

const A: LinePoint = [-77.28, 1.21];
const B: LinePoint = [-77.28, 1.215];
const C: LinePoint = [-77.28, 1.22];

function run(...actions: DraftAction[]): Editing {
  return actions.reduce(editCourse, startEditing(emptyDraft()));
}

describe("drawing a course", () => {
  it("each tap adds a point at the end, in order", () => {
    assert.deepEqual(run({ type: "append", point: A }, { type: "append", point: C }).draft.line, [A, C]);
  });

  it("moves a point, inserts one in the middle of a segment and deletes one", () => {
    const moved = run({ type: "append", point: A }, { type: "append", point: C }, { type: "move", index: 1, point: B });
    assert.deepEqual(moved.draft.line, [A, B]);

    const inserted = run({ type: "append", point: A }, { type: "append", point: C }, { type: "insert", index: 0, point: B });
    assert.deepEqual(inserted.draft.line, [A, B, C]);

    const removed = editCourse(inserted, { type: "remove", index: 1 });
    assert.deepEqual(removed.draft.line, [A, C]);
  });

  it("reverses the direction: the start becomes the finish", () => {
    const editing = run({ type: "append", point: A }, { type: "append", point: B }, { type: "append", point: C });
    assert.deepEqual(editCourse(editing, { type: "reverse" }).draft.line, [C, B, A]);
  });

  it("undoes each drawing step, and nothing when there is nothing to undo", () => {
    let editing = run({ type: "append", point: A }, { type: "append", point: B }, { type: "move", index: 1, point: C });

    editing = editCourse(editing, { type: "undo" });
    assert.deepEqual(editing.draft.line, [A, B]);
    editing = editCourse(editing, { type: "undo" });
    editing = editCourse(editing, { type: "undo" });
    assert.deepEqual(editing.draft.line, []);
    assert.equal(editCourse(editing, { type: "undo" }), editing);
  });

  it("typing a name is not a step to undo", () => {
    let editing = run({ type: "append", point: A }, { type: "details", changes: { name: "Senda del 3" } });

    editing = editCourse(editing, { type: "undo" });

    assert.deepEqual(editing.draft.line, []);
    assert.equal(editing.past.length, 0);
  });

  it("measures the line, and puts a handle in the middle of each segment", () => {
    assert.equal(lineLengthMetres([A]), 0);
    assert.ok(Math.abs(lineLengthMetres([A, C]) - 1111.95) < 1);
    const [[lng, lat]] = midpoints([A, C]);
    assert.equal(lng, -77.28);
    assert.ok(Math.abs(lat - 1.215) < 1e-9);
    assert.deepEqual(midpoints([A]), []);
  });
});

describe("waypoints", () => {
  it("are added with a free id, named, moved and removed", () => {
    let editing = run({ type: "addWaypoint", lat: 1.21, lng: -77.28 }, { type: "addWaypoint", lat: 1.22, lng: -77.28 });
    assert.deepEqual(
      editing.draft.waypoints.map((w) => w.id),
      ["w-1", "w-2"],
    );

    editing = editCourse(editing, { type: "editWaypoint", id: "w-1", changes: { name: "Iglesia", kind: "church" } });
    editing = editCourse(editing, { type: "moveWaypoint", id: "w-1", lat: 1.212, lng: -77.281 });
    editing = editCourse(editing, { type: "removeWaypoint", id: "w-2" });
    assert.deepEqual(editing.draft.waypoints, [
      { id: "w-1", name: "Iglesia", short: "", kind: "church", lat: 1.212, lng: -77.281 },
    ]);

    // An id is not reused while it is taken.
    editing = editCourse(editing, { type: "addWaypoint", lat: 1.2, lng: -77.28 });
    assert.equal(editing.draft.waypoints[1].id, "w-2");
  });
});

describe("what is sent to the backend", () => {
  it("is a LineString with the points in order, and no warning when it is blank", () => {
    const { draft } = run(
      { type: "append", point: A },
      { type: "append", point: C },
      { type: "details", changes: { name: "Senda del 3", warning: "  " } },
    );

    assert.deepEqual(courseBody(draft), {
      name: "Senda del 3",
      official: false,
      warning: null,
      geojson: { type: "LineString", coordinates: [A, C] },
      waypoints: [],
    });
  });
});
