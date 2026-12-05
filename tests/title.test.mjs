import test from "node:test";
import assert from "node:assert/strict";
import { parseOmpTitle } from "../mods/sheet-tabs-omp/title.js";

test("parses OMP idle, working, and needs-you titles", () => {
  assert.equal(parseOmpTitle("π > Build feature"), "Build feature");
  assert.equal(parseOmpTitle("π ⠋ Build feature"), "Build feature");
  assert.equal(parseOmpTitle("π ! Needs you"), "Needs you");
  assert.equal(parseOmpTitle("π: Generated name"), "Generated name");
});

test("drops a generated category code and private-use glyph", () => {
  assert.equal(parseOmpTitle("π AB12: Generated"), "Generated");
  assert.equal(parseOmpTitle("π \uE000 Private"), "Private");
  assert.equal(parseOmpTitle("π > ABC: Deep work"), "Deep work");
});

test("ignores non-OMP and empty titles", () => {
  assert.equal(parseOmpTitle("hello"), null);
  assert.equal(parseOmpTitle("π > "), null);
  assert.equal(parseOmpTitle("π  "), null);
  assert.equal(parseOmpTitle(null), null);
});
