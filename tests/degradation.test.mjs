import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildBranchPr, makeTemp, removeTree } from "../tools/lib/workbench.mjs";
import { parseOmpTitle } from "../mods/workbench-tabs/title.js";
import { ghProblem } from "../mods/branch-pr/github/model.js";

test("a missing Go toolchain makes the helper build fail without throwing", () => {
  const dest = makeTemp("hwb-no-go-");
  const old = process.env.PATH;
  process.env.PATH = "/nonexistent";
  try {
    const result = buildBranchPr(dest);
    assert.equal(result.ok, false);
    assert.match(result.reason, /ENOENT|not found|spawnSync go/i);
    assert.equal(fs.existsSync(path.join(dest, "bin", "herdr-pr")), false);
  } finally {
    process.env.PATH = old;
    removeTree(dest);
  }
});

test("OMP title parsing is optional and inert for non-OMP titles", () => {
  assert.equal(parseOmpTitle(""), null);
  assert.equal(parseOmpTitle("bash"), null);
  assert.equal(parseOmpTitle("project — zsh"), null);
  assert.equal(parseOmpTitle("π > Fix parser"), "Fix parser");
});

test("optional dependencies are inert or panel-local when absent", () => {
  assert.equal(fs.existsSync(path.join(process.cwd(), "mods", "branch-pr", "bin", "herdr-pr")), false);
  const names = fs.readFileSync(path.join(process.cwd(), "mods", "workbench-tabs", "names.js"), "utf8");
  assert.doesNotMatch(names, /exec\(|spawn|child_process|which\(/);
  assert.match(names, /parseOmpTitle/);
  const missingGh = ghProblem("GitHub CLI (gh) is not installed");
  assert.equal(missingGh.kind, "missing");
  assert.match(missingGh.detail, /panel reads and writes through gh/);
  assert.equal(ghProblem("some unrelated helper failure"), null);
});
