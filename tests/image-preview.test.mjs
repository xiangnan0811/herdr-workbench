import test from "node:test";
import assert from "node:assert/strict";
import { actualView, clampPan, fitScale, fitView, zoomAround, zoomCenter } from "../mods/image-preview/model.js";

test("fit shrinks a large picture and never enlarges a small one", () => {
  assert.equal(fitScale(2000, 1000, 800, 600), 0.4);
  assert.equal(fitScale(200, 100, 800, 600), 1);
  assert.equal(fitScale(0, 0, 800, 600), 1);
});

test("zoom keeps the picture point under the pointer", () => {
  const before = { imageWidth: 2000, imageHeight: 1600, scale: 0.5, panX: 20, panY: -10, stageWidth: 800, stageHeight: 600 };
  const left = (before.stageWidth - before.imageWidth * before.scale) / 2 + before.panX;
  const top = (before.stageHeight - before.imageHeight * before.scale) / 2 + before.panY;
  const mx = 300;
  const my = 240;
  const u = (mx - left) / before.scale;
  const v = (my - top) / before.scale;
  const after = zoomAround({ ...before, mx, my, factor: 2 });
  const nextLeft = (before.stageWidth - before.imageWidth * after.scale) / 2 + after.panX;
  const nextTop = (before.stageHeight - before.imageHeight * after.scale) / 2 + after.panY;
  assert.ok(Math.abs(nextLeft + u * after.scale - mx) < 1e-6);
  assert.ok(Math.abs(nextTop + v * after.scale - my) < 1e-6);
});

test("zoom keeps the point under the pointer for a small picture too", () => {
  const before = { imageWidth: 100, imageHeight: 100, scale: 1, panX: 0, panY: 0, stageWidth: 800, stageHeight: 600 };
  const left = (before.stageWidth - before.imageWidth * before.scale) / 2;
  const top = (before.stageHeight - before.imageHeight * before.scale) / 2;
  const mx = 360;
  const my = 260;
  const u = (mx - left) / before.scale;
  const v = (my - top) / before.scale;
  const after = zoomAround({ ...before, mx, my, factor: 1.25 });
  const nextLeft = (before.stageWidth - before.imageWidth * after.scale) / 2 + after.panX;
  const nextTop = (before.stageHeight - before.imageHeight * after.scale) / 2 + after.panY;
  assert.ok(Math.abs(nextLeft + u * after.scale - mx) < 1e-6);
  assert.ok(Math.abs(nextTop + v * after.scale - my) < 1e-6);
});

test("dragging stops at the picture's edges", () => {
  // A picture smaller than the stage may still be offset by pointer zoom;
  // its margin bounds that offset.
  assert.deepEqual(clampPan(500, -500, 400, 300, 1, 800, 600), { x: 200, y: -150 });
  assert.deepEqual(clampPan(1000, 1000, 1000, 800, 1, 800, 600), { x: 100, y: 100 });
});

test("fit and actual reset the view", () => {
  assert.deepEqual(fitView(2000, 1000, 800, 600), { mode: "fit", scale: 0.4, panX: 0, panY: 0 });
  assert.deepEqual(actualView(), { mode: "actual", scale: 1, panX: 0, panY: 0 });
});

test("button zoom keeps an existing pan", () => {
  const view = zoomCenter({ imageWidth: 2000, imageHeight: 1600, scale: 0.5, panX: 40, panY: -30, stageWidth: 800, stageHeight: 600, factor: 1.25 });
  assert.equal(view.scale, 0.625);
  assert.equal(view.panX, 50);
  assert.equal(view.panY, -37.5);
});

test("button zoom is centred and bounded", () => {
  const view = zoomCenter({ imageWidth: 100, imageHeight: 100, scale: 1, stageWidth: 800, stageHeight: 600, factor: 1.25 });
  assert.equal(view.scale, 1.25);
  assert.equal(view.panX, 0);
  assert.equal(view.panY, 0);
  const capped = zoomCenter({ imageWidth: 100, imageHeight: 100, scale: 1, stageWidth: 800, stageHeight: 600, factor: 100, max: 16 });
  assert.equal(capped.scale, 16);
});
