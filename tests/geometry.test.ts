import assert from "node:assert/strict";
import test from "node:test";
import {
  LEGACY_DEFAULT_RECT,
  fitRectToViewport,
  moveRect,
  parseStoredRect,
  resizeRect,
  resolveRect,
  toRelativeRect,
} from "../src/geometry";

test("parseStoredRect only accepts finite, positive rectangles", () => {
  assert.deepEqual(parseStoredRect({ top: 1, left: 2, width: 300, height: 40 }), {
    top: 1,
    left: 2,
    width: 300,
    height: 40,
  });
  assert.equal(parseStoredRect(null), null);
  assert.equal(parseStoredRect({ ...LEGACY_DEFAULT_RECT, width: 0 }), null);
  assert.equal(parseStoredRect({ ...LEGACY_DEFAULT_RECT, top: Number.NaN }), null);
});

test("a new mask is centered over the lower video area or the window", () => {
  const frame = { top: 100, left: 20, width: 1000, height: 600 };
  const expected = { top: 583, left: 100, width: 840, height: 75 };
  assert.deepEqual(resolveRect(frame, "video", undefined, null), expected);
  assert.deepEqual(resolveRect(frame, "fullscreen", null, null), expected);
  assert.deepEqual(resolveRect(frame, "window", null, null), {
    top: 602, left: 160, width: 720, height: 56,
  });
});

test("custom layouts scale with the player and do not snap to its boundaries", () => {
  const frame = { top: 50, left: 100, width: 800, height: 400 };
  const rect = { top: 370, left: 60, width: 640, height: 40 };
  const relative = toRelativeRect(rect, frame);
  assert.deepEqual(resolveRect(frame, "video", relative, null), rect);
  assert.deepEqual(resolveRect({ top: 0, left: 60, width: 400, height: 200 }, "video", relative, null),
    { top: 160, left: 40, width: 320, height: 20 });
});

test("legacy pixel coordinates survive until reset but never override fullscreen", () => {
  const frame = { top: 0, left: 0, width: 1200, height: 800 };
  const legacy = { top: 432, left: 10, width: 480, height: 32 };
  assert.deepEqual(resolveRect(frame, "video", undefined, legacy), legacy);
  assert.notDeepEqual(resolveRect(frame, "fullscreen", undefined, legacy), legacy);
  assert.notDeepEqual(resolveRect(frame, "video", null, legacy), legacy);
  assert.deepEqual(resolveRect(frame, "video", undefined, LEGACY_DEFAULT_RECT),
    resolveRect(frame, "video", undefined, null));
});

test("fitRectToViewport keeps a restored mask reachable", () => {
  assert.deepEqual(
    fitRectToViewport({ top: 999, left: -50, width: 900, height: 100 }, { width: 640, height: 360 }),
    { top: 260, left: 0, width: 640, height: 100 },
  );
});

test("moveRect clamps every edge to the viewport", () => {
  const viewport = { width: 500, height: 300 };
  const rect = { top: 50, left: 50, width: 200, height: 50 };
  assert.deepEqual(moveRect(rect, -100, -100, viewport), { ...rect, top: 0, left: 0 });
  assert.deepEqual(moveRect(rect, 999, 999, viewport), { ...rect, top: 250, left: 300 });
});

test("resizeRect honors minimum size and available space", () => {
  const viewport = { width: 500, height: 300 };
  const rect = { top: 100, left: 100, width: 200, height: 50 };
  assert.deepEqual(resizeRect(rect, -999, -999, viewport), {
    ...rect,
    width: 160,
    height: 24,
  });
  assert.deepEqual(resizeRect(rect, 999, 999, viewport), {
    ...rect,
    width: 400,
    height: 200,
  });
});

test("each edge keeps the opposite side fixed, including at viewport limits", () => {
  const box = { left: 100, top: 50, width: 300, height: 60 };
  const view = { width: 600, height: 300 };
  assert.deepEqual(resizeRect(box, -500, -500, view, "nw"),
    { left: 0, top: 0, width: 400, height: 110 });
  assert.deepEqual(resizeRect(box, 500, 500, view, "nw"),
    { left: 240, top: 86, width: 160, height: 24 });
  assert.deepEqual(resizeRect(box, 10, 15, view, "sw"),
    { left: 110, top: 50, width: 290, height: 75 });
  assert.deepEqual(resizeRect(box, 10, 15, view, "ne"),
    { left: 100, top: 65, width: 310, height: 45 });
});
