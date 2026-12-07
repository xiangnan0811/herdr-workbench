import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT, makeTemp, removeTree } from "../tools/lib/workbench.mjs";

function fakeHerdr(dir) {
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin, { recursive: true });
  const file = path.join(bin, "herdr-app");
  fs.writeFileSync(file, '#!/bin/sh\ncase "$1" in --version) echo "herdr-app 0.1.20";; check) exit 0;; esac\nexit 0\n');
  fs.chmodSync(file, 0o755);
  return bin;
}

function run(script, args, env) {
  const result = spawnSync(process.execPath, [path.join(REPO_ROOT, script), ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    env: { ...process.env, ...env },
    timeout: 120000,
  });
  assert.equal(result.status, 0, `${script}\n${result.stdout}\n${result.stderr}`);
  return `${result.stdout}${result.stderr}`;
}

test("install and uninstall leave an existing mod, layout and keys alone", () => {
  const root = makeTemp("hwb-install-test-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  try {
    fs.mkdirSync(path.join(app, "mods", "better-changes"), { recursive: true });
    fs.mkdirSync(path.join(app, "mods", "workbench-tabs"), { recursive: true });
    fs.mkdirSync(path.join(app, "layouts"), { recursive: true });
    fs.writeFileSync(path.join(app, "mods", "better-changes", "mod.json"), '{"version":"9.9.9","title":"Existing"}\n');
    fs.writeFileSync(path.join(app, "mods", "workbench-tabs", "mod.json"), '{"version":"9.9.9","title":"Existing tabs"}\n');
    fs.writeFileSync(path.join(app, "keys.json"), '{"global":{"alt-1":"space.select:1"}}\n');
    const bin = fakeHerdr(root);
    const env = { PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state };

    const install = run("tools/install.mjs", [
      "--app-home", app,
      "--layout-name", "workbench-test",
      "--on-conflict", "rename",
      "--no-build",
    ], env);
    assert.match(install, /Installed 12 mods/);
    assert.equal(fs.existsSync(path.join(app, "mods", "image-preview", "main.js")), true);
    assert.equal(fs.existsSync(path.join(app, "layouts", "workbench-test.json")), true);
    const installed = JSON.parse(fs.readFileSync(path.join(app, "layouts", "workbench-test.json"), "utf8"));
    assert.equal(installed.terminal_image_viewer, "image-preview");
    assert.ok(installed.link_handlers?.includes("image-preview"));
    const second = spawnSync(process.execPath, [
      path.join(REPO_ROOT, "tools/install.mjs"),
      "--app-home", app,
      "--layout-name", "workbench-test",
      "--no-build", "--no-check", "--skip-keys",
    ], { cwd: REPO_ROOT, encoding: "utf8", env: { ...process.env, ...env } });
    assert.notEqual(second.status, 0);
    assert.match(`${second.stdout}${second.stderr}`, /already recorded/);
    assert.equal(fs.existsSync(path.join(app, "mods", "better-changes-workbench", "main.js")), true);
    const keys = JSON.parse(fs.readFileSync(path.join(app, "keys.json"), "utf8"));
    assert.equal(keys.global["alt-1"], "space.select:1");
    assert.equal(keys["layout:workbench-test"]["ctrl-alt-1"], "workbench-tabs-workbench.show-files");
    const layout = fs.readFileSync(path.join(app, "layouts", "workbench-test.json"), "utf8");
    assert.match(layout, /better-changes-workbench/);
    assert.doesNotMatch(layout, /"mod": "better-changes"/);
    assert.match(layout, /workbench-tabs-workbench/);

    const dry = run("tools/uninstall.mjs", ["--app-home", app, "--dry-run"], env);
    assert.match(dry, /remove better-alerts/);
    assert.equal(fs.existsSync(path.join(app, "layouts", "workbench-test.json")), true);

    run("tools/uninstall.mjs", ["--app-home", app], env);
    assert.equal(fs.existsSync(path.join(app, "layouts", "workbench-test.json")), false);
    assert.equal(fs.existsSync(path.join(app, "mods", "better-alerts")), false);
    assert.equal(fs.existsSync(path.join(app, "mods", "better-changes", "mod.json")), true);
    assert.equal(fs.existsSync(path.join(app, "mods", "workbench-tabs", "mod.json")), true);
    const after = JSON.parse(fs.readFileSync(path.join(app, "keys.json"), "utf8"));
    assert.equal(after.global["alt-1"], "space.select:1");
    assert.equal(after["layout:workbench-test"], undefined);
    assert.equal(fs.existsSync(path.join(state, "herdr-workbench")), true); // backup remains
  } finally {
    removeTree(root);
  }
});

test("a missing Go toolchain warns and still installs the layout", () => {
  const root = makeTemp("hwb-install-nogo-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    // Only the fake herdr-app is on PATH: no go, no gh, no OMP.
    const result = run("tools/install.mjs", [
      "--app-home", app,
      "--create-home",
      "--layout-name", "workbench-test",
      "--no-check",
    ], { PATH: bin, XDG_STATE_HOME: state });
    assert.match(result, /WARN Branch PR helper was not built/);
    assert.equal(fs.existsSync(path.join(app, "layouts", "workbench-test.json")), true);
    assert.equal(fs.existsSync(path.join(app, "mods", "branch-pr", "main.js")), true);
    assert.equal(fs.existsSync(path.join(app, "mods", "branch-pr", "bin", "herdr-pr")), false);
  } finally {
    removeTree(root);
  }
});
