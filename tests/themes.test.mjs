import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { REPO_ROOT, THEME_COLOR_KEYS, contrastRatio, loadManifest, readJson, relativeLuminance, themeEntries, validateTheme } from "../tools/lib/workbench.mjs";
import { inkOn } from "../mods/better-sidebar/views/ink.js";
import { makeTemp, removeTree } from "../tools/lib/workbench.mjs";

const MIN_TEXT = 4.5;
const MIN_BOUNDARY = 3;

test("the three theme files are valid light themes with stable IDs and names", () => {
  const manifest = loadManifest();
  assert.deepEqual(Object.keys(manifest.themes), ["wb-daylight", "wb-linen", "wb-mist"]);
  for (const theme of themeEntries(manifest)) {
    assert.equal(theme.spec.file, `themes/${theme.id}.json`);
    const value = readJson(theme.source);
    assert.deepEqual(validateTheme(value), [], theme.id);
    assert.ok(relativeLuminance(value.background) >= 0.5, `${theme.id} background is light`);
    assert.equal(theme.spec.appearance, "light");
  }
  // Herdr 0.1.20 drops a theme with any unknown top-level field; a `name` or
  // `title` would look like an independent display name but is rejected.
  const day = readJson(path.join(REPO_ROOT, "themes", "wb-daylight.json"));
  assert.match(validateTheme({ ...day, name: "WB Daylight" }).join(" "), /unknown top-level field: name/);
  assert.match(validateTheme({ ...day, title: "WB Daylight" }).join(" "), /unknown top-level field: title/);
});

test("published light themes match the approved full payload", () => {
  for (const id of ["wb-daylight", "wb-linen", "wb-mist"]) {
    const t = readJson(path.join(REPO_ROOT, "themes", `${id}.json`));
    const approved = readJson(path.join(REPO_ROOT, "tests", "fixtures", "themes", `${id}.json`));
    assert.deepEqual(t, approved, `${id} differs from the approved payload`);
  }
});

test("theme contrast covers text, ANSI, selection, status, avatars and input boundaries", () => {
  const manifest = loadManifest();
  for (const { id, source } of themeEntries(manifest)) {
    const t = readJson(source);
    for (const key of THEME_COLOR_KEYS) assert.ok(t.colors[key], `${id} missing colors.${key}`);
    const pairs = [
      ["foreground/background", t.foreground, t.background, MIN_TEXT],
      ["foreground/selection", t.foreground, t.selection, MIN_TEXT],
      ["foreground/selected", t.foreground, t.colors.selected, MIN_TEXT],
      ["foreground/chrome", t.foreground, t.colors.chrome, MIN_TEXT],
      ["foreground/surface", t.foreground, t.colors.surface, MIN_TEXT],
      ["dim/background", t.colors.dim, t.background, MIN_TEXT],
      ["muted/background", t.colors.muted, t.background, MIN_TEXT],
      ["dim/selection", t.colors.dim, t.selection, MIN_TEXT],
      ["dim/selected", t.colors.dim, t.colors.selected, MIN_TEXT],
      ["dim/chrome", t.colors.dim, t.colors.chrome, MIN_TEXT],
      ["dim/surface", t.colors.dim, t.colors.surface, MIN_TEXT],
      ["muted/chrome", t.colors.muted, t.colors.chrome, MIN_TEXT],
      ["muted/surface", t.colors.muted, t.colors.surface, MIN_TEXT],
      ["accent_foreground/accent", t.colors.accent_foreground, t.colors.accent, MIN_TEXT],
      ["solid_foreground/solid", t.colors.solid_foreground, t.colors.solid, MIN_TEXT],
      ["input/background", t.colors.input, t.background, MIN_BOUNDARY],
      ["input/chrome", t.colors.input, t.colors.chrome, MIN_BOUNDARY],
      ["input/surface", t.colors.input, t.colors.surface, MIN_BOUNDARY],
      ["input/canvas", t.colors.input, t.colors.canvas, MIN_BOUNDARY],
      ["input/popover", t.colors.input, t.colors.popover, MIN_BOUNDARY],
      ["input/raised", t.colors.input, t.colors.raised, MIN_BOUNDARY],
    ];
    for (const status of ["working", "blocked", "done", "idle", "unknown"]) {
      pairs.push([`${status}/background`, t.colors[status], t.background, MIN_TEXT]);
    }
    for (let i = 0; i < 16; i += 1) pairs.push([`ansi${i}/background`, t.ansi[i], t.background, MIN_TEXT]);
    for (const [label, a, b, minimum] of pairs) {
      const ratio = contrastRatio(a, b);
      assert.ok(ratio !== null, `${id} ${label} uses #rrggbb`);
      assert.ok(ratio >= minimum, `${id} ${label}: ${ratio.toFixed(2)} < ${minimum}`);
    }
  }
});

test("inkOn picks the better of black and white for theme and user colors", () => {
  assert.equal(inkOn("#ffffff"), "#000000");
  assert.equal(inkOn("#000000"), "#ffffff");
  assert.equal(inkOn("#2459A6"), "#ffffff");
  assert.equal(inkOn("#22A99A"), "#000000");
  assert.equal(inkOn("#777"), "#000000");
  assert.equal(inkOn("#8b7cf6ff"), "#000000");
  assert.equal(inkOn("not-a-color"), "#ffffff");
  for (const fill of ["#E3814F", "#3FAE6A", "#5B8DEF", "#8B7CF6", "#D9649A", "#777777", "#888888", "#2459A6"]) {
    const ink = inkOn(fill);
    assert.ok(contrastRatio(ink, fill) >= 4.5, `${fill} -> ${ink}`);
  }
});

function fakeHerdr(dir) {
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin, { recursive: true });
  const file = path.join(bin, "herdr-app");
  fs.writeFileSync(file, '#!/bin/sh\ncase "$1" in --version) echo "herdr-app 0.1.20";; check) exit 0;; esac\nexit 0\n');
  fs.chmodSync(file, 0o755);
  return bin;
}

function run(script, args, env) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, script), ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    env: { ...process.env, ...env },
    timeout: 120000,
  });
}

function installThemes(app, state, bin) {
  return run("tools/install.mjs", ["--app-home", app, "--themes-only", "--create-home", "--no-check", "--no-build"], {
    PATH: `${bin}:${process.env.PATH}`,
    XDG_STATE_HOME: state,
  });
}

test("theme-only install is idempotent, does not add a layout or mods, and leaves settings alone", () => {
  const root = makeTemp("hwb-themes-only-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    fs.mkdirSync(app, { recursive: true });
    fs.writeFileSync(path.join(app, "settings.json"), '{"appearance":"light"}\n');
    fs.mkdirSync(path.join(app, "layouts", ".state"), { recursive: true });
    fs.writeFileSync(path.join(app, "layouts", ".state", "workbench.json"), '{"theme":{"light":"paper","dark":"graphite"}}\n');

    const first = installThemes(app, state, bin);
    assert.equal(first.status, 0, `${first.stdout}\n${first.stderr}`);
    for (const id of ["wb-daylight", "wb-linen", "wb-mist"]) {
      assert.equal(fs.existsSync(path.join(app, "themes", `${id}.json`)), true);
    }
    assert.equal(fs.existsSync(path.join(app, "mods")), false);
    assert.equal(fs.existsSync(path.join(app, "layouts", "workbench.json")), false);
    assert.equal(fs.readFileSync(path.join(app, "settings.json"), "utf8"), '{"appearance":"light"}\n');
    assert.equal(fs.readFileSync(path.join(app, "layouts", ".state", "workbench.json"), "utf8"), '{"theme":{"light":"paper","dark":"graphite"}}\n');

    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    const record = readJson(stateFile);
    assert.equal(record.layout, null);
    assert.deepEqual(record.mods, {});
    assert.deepEqual(Object.keys(record.themes).sort(), ["wb-daylight", "wb-linen", "wb-mist"]);
    const before = fs.readFileSync(stateFile, "utf8");
    const second = installThemes(app, state, bin);
    assert.equal(second.status, 0, `${second.stdout}\n${second.stderr}`);
    assert.match(second.stdout, /Kept 3 themes/);
    assert.equal(fs.readFileSync(stateFile, "utf8"), before);

    const dry = run("tools/uninstall.mjs", ["--app-home", app, "--dry-run"], { XDG_STATE_HOME: state });
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /remove theme:wb-daylight/);
    assert.match(dry.stdout, /remove theme:wb-mist/);
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-daylight.json")), true);

    const gone = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(gone.status, 0, `${gone.stdout}\n${gone.stderr}`);
    assert.deepEqual(fs.readdirSync(path.join(app, "themes")), []);
    assert.equal(fs.existsSync(stateFile), false);
    assert.equal(fs.readFileSync(path.join(app, "settings.json"), "utf8"), '{"appearance":"light"}\n');
  } finally {
    removeTree(root);
  }
});

test("a user theme collision aborts, rename keeps it, and edited installs survive update/uninstall", () => {
  const root = makeTemp("hwb-themes-conflict-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    fs.mkdirSync(path.join(app, "themes"), { recursive: true });
    fs.writeFileSync(path.join(app, "themes", "wb-daylight.json"), '{"mine":true}\n');

    const abort = installThemes(app, state, bin);
    assert.notEqual(abort.status, 0);
    assert.match(abort.stderr, /theme already exists and will not be overwritten/);
    assert.equal(fs.readFileSync(path.join(app, "themes", "wb-daylight.json"), "utf8"), '{"mine":true}\n');

    const renamed = run("tools/install.mjs", [
      "--app-home", app, "--themes-only", "--create-home", "--on-conflict", "rename", "--no-check", "--no-build",
    ], { PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state });
    assert.equal(renamed.status, 0, `${renamed.stdout}\n${renamed.stderr}`);
    assert.equal(fs.readFileSync(path.join(app, "themes", "wb-daylight.json"), "utf8"), '{"mine":true}\n');
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-daylight-workbench.json")), true);

    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    const record = readJson(stateFile);
    assert.equal(record.themes["wb-daylight"].installedAs, "wb-daylight-workbench");

    const installed = path.join(app, "themes", "wb-daylight-workbench.json");
    fs.writeFileSync(installed, fs.readFileSync(installed, "utf8").replace(/"selection": "#[0-9A-Fa-f]{6}"/, '"selection": "#EEEEEE"'));
    const edited = fs.readFileSync(installed, "utf8");
    const again = installThemes(app, state, bin);
    assert.equal(again.status, 0);
    assert.match(again.stderr, /was edited after install; kept/);
    assert.equal(fs.readFileSync(installed, "utf8"), edited);

    const update = run("tools/update.mjs", ["--app-home", app, "--apply", "--no-check", "--no-build"], { XDG_STATE_HOME: state });
    assert.equal(update.status, 0, `${update.stdout}\n${update.stderr}`);
    assert.match(update.stdout, /skip \(installed theme edited\)/);
    assert.equal(fs.readFileSync(installed, "utf8"), edited);

    const forced = run("tools/update.mjs", ["--app-home", app, "--apply", "--force", "--no-check", "--no-build"], { XDG_STATE_HOME: state });
    assert.equal(forced.status, 0, `${forced.stdout}\n${forced.stderr}`);
    assert.equal(fs.readFileSync(installed, "utf8"), fs.readFileSync(path.join(REPO_ROOT, "themes", "wb-daylight.json"), "utf8"));

    fs.writeFileSync(installed, `${fs.readFileSync(installed, "utf8")}\n`);
    const keep = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(keep.status, 1);
    assert.match(keep.stdout, /keep   theme:wb-daylight \(edited after install/);
    assert.equal(fs.existsSync(installed), true);

    const force = run("tools/uninstall.mjs", ["--app-home", app, "--force"], { XDG_STATE_HOME: state });
    assert.equal(force.status, 0, force.stderr);
    assert.equal(fs.existsSync(installed), false);
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-daylight.json")), true);
    const backupDir = force.stdout.match(/Backup: (.+)/)?.[1];
    assert.ok(backupDir, force.stdout);
    assert.equal(fs.existsSync(path.join(backupDir, "themes", "wb-daylight-workbench.json")), true);
    assert.equal(fs.existsSync(path.join(backupDir, "themes", "wb-daylight.json")), false);
  } finally {
    removeTree(root);
  }
});

test("workbench installs include themes; an old install gains them on update and themes-only add", () => {
  const root = makeTemp("hwb-themes-upgrade-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    assert.match(install.stdout, /Installed 11 mods, 3 themes and layout/);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    const record = readJson(stateFile);
    assert.equal(record.layout, "workbench");
    assert.equal(Object.keys(record.themes).length, 3);
    assert.equal(Object.keys(record.mods).length, 11);

    // Simulate a v0.2 install that predates the collection.
    for (const id of ["wb-daylight", "wb-linen", "wb-mist"]) fs.rmSync(path.join(app, "themes", `${id}.json`));
    delete record.themes;
    fs.writeFileSync(stateFile, `${JSON.stringify(record, null, 2)}\n`);
    const layoutBefore = fs.readFileSync(path.join(app, "layouts", "workbench.json"), "utf8");
    const update = run("tools/update.mjs", ["--app-home", app, "--apply", "--no-check", "--no-build"], { XDG_STATE_HOME: state });
    assert.equal(update.status, 0, `${update.stdout}\n${update.stderr}`);
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-mist.json")), true);
    assert.equal(fs.readFileSync(path.join(app, "layouts", "workbench.json"), "utf8"), layoutBefore);

    // A full install can also add the collection without touching mods/layout.
    const again = readJson(stateFile);
    delete again.themes;
    fs.writeFileSync(stateFile, `${JSON.stringify(again, null, 2)}\n`);
    for (const id of ["wb-daylight", "wb-linen", "wb-mist"]) fs.rmSync(path.join(app, "themes", `${id}.json`));
    const themesOnly = run("tools/install.mjs", ["--app-home", app, "--themes-only", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(themesOnly.status, 0, `${themesOnly.stdout}\n${themesOnly.stderr}`);
    assert.equal(Object.keys(readJson(stateFile).mods).length, 11);
    assert.equal(readJson(stateFile).layout, "workbench");
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-linen.json")), true);
  } finally {
    removeTree(root);
  }
});

test("rename conflict does not overwrite a user's renamed theme", () => {
  const root = makeTemp("hwb-theme-rename-collision-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    fs.mkdirSync(path.join(app, "themes"), { recursive: true });
    fs.writeFileSync(path.join(app, "themes", "wb-daylight.json"), '{"mine":true}\n');
    const userRenamed = path.join(app, "themes", "wb-daylight-workbench.json");
    fs.writeFileSync(userRenamed, '{"user-renamed":true}\n');
    const result = run("tools/install.mjs", [
      "--app-home", app, "--themes-only", "--create-home", "--on-conflict", "rename", "--no-check", "--no-build",
    ], { PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.equal(fs.readFileSync(userRenamed, "utf8"), '{"user-renamed":true}\n');
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-daylight-workbench-2.json")), true);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    assert.equal(readJson(stateFile).themes["wb-daylight"].installedAs, "wb-daylight-workbench-2");
  } finally {
    removeTree(root);
  }
});

test("update preserves the old hash of a skipped edited mod and uninstall keeps it", () => {
  const root = makeTemp("hwb-update-edited-mod-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    const file = path.join(app, "mods", "better-alerts", "main.js");
    fs.writeFileSync(file, `${fs.readFileSync(file, "utf8")}\n// local edit\n`);
    const update = run("tools/update.mjs", ["--app-home", app, "--apply", "--no-check", "--no-build"], {
      XDG_STATE_HOME: state,
    });
    assert.equal(update.status, 0, `${update.stdout}\n${update.stderr}`);
    assert.match(update.stdout, /skip \(installed files edited\)/);
    const keep = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(keep.status, 1, keep.stdout);
    assert.match(keep.stdout, /keep   better-alerts \(edited after install/);
    assert.equal(fs.existsSync(file), true);
  } finally {
    removeTree(root);
  }
});

test("uninstall forgets already-missing mod and layout paths instead of blocking reinstall", () => {
  const root = makeTemp("hwb-uninstall-missing-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    removeTree(path.join(app, "mods", "better-files"));
    fs.rmSync(path.join(app, "layouts", "workbench.json"));
    // Recreate the layout directory so the recorded file is genuinely gone, not just the tree.
    fs.mkdirSync(path.join(app, "layouts"), { recursive: true });
    const uninstall = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(uninstall.status, 0, `${uninstall.stdout}\n${uninstall.stderr}`);
    assert.equal(fs.existsSync(stateFile), false);
  } finally {
    removeTree(root);
  }
});

test("--no-themes is remembered by update and themes-only adds them later", () => {
  const root = makeTemp("hwb-no-themes-optout-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-themes", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    assert.equal(readJson(stateFile).themesOptOut, true);
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-daylight.json")), false);
    const update = run("tools/update.mjs", ["--app-home", app, "--apply", "--no-check", "--no-build"], {
      XDG_STATE_HOME: state,
    });
    assert.equal(update.status, 0, `${update.stdout}\n${update.stderr}`);
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-daylight.json")), false);
    const add = run("tools/install.mjs", ["--app-home", app, "--themes-only", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(add.status, 0, `${add.stdout}\n${add.stderr}`);
    assert.equal(fs.existsSync(path.join(app, "themes", "wb-daylight.json")), true);
    assert.equal(readJson(stateFile).themesOptOut, false);
  } finally {
    removeTree(root);
  }
});

test("themes-only install can be upgraded by a full install and keeps user files", () => {
  const root = makeTemp("hwb-themes-full-upgrade-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const themesOnly = installThemes(app, state, bin);
    assert.equal(themesOnly.status, 0, `${themesOnly.stdout}\n${themesOnly.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    assert.match(themesOnly.stdout, /Installed 3 themes/);
    assert.equal(readJson(stateFile).layout, null);

    const full = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(full.status, 0, `${full.stdout}\n${full.stderr}`);
    const record = readJson(stateFile);
    assert.equal(record.layout, "workbench");
    assert.equal(Object.keys(record.mods).length, 11);
    assert.deepEqual(Object.keys(record.themes).sort(), ["wb-daylight", "wb-linen", "wb-mist"]);

    const userTheme = path.join(app, "themes", "my-theme.json");
    fs.writeFileSync(userTheme, '{"user":true}\n');
    const update = run("tools/update.mjs", ["--app-home", app, "--apply", "--no-check", "--no-build"], {
      XDG_STATE_HOME: state,
    });
    assert.equal(update.status, 0, `${update.stdout}\n${update.stderr}`);
    assert.equal(fs.readFileSync(userTheme, "utf8"), '{"user":true}\n');
    const gone = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(gone.status, 0, `${gone.stdout}\n${gone.stderr}`);
    assert.equal(fs.readFileSync(userTheme, "utf8"), '{"user":true}\n');
  } finally {
    removeTree(root);
  }
});

test("uninstall warns when removing a currently selected theme and does not rewrite selection", () => {
  const root = makeTemp("hwb-selected-theme-warning-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = installThemes(app, state, bin);
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    fs.mkdirSync(path.join(app, "layouts", ".state"), { recursive: true });
    const selection = path.join(app, "layouts", ".state", "workbench.json");
    fs.writeFileSync(selection, '{"theme":{"light":"wb-daylight","dark":"graphite"}}\n');
    const dry = run("tools/uninstall.mjs", ["--app-home", app, "--dry-run"], { XDG_STATE_HOME: state });
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /warning: theme:wb-daylight is selected as the light theme/);
    assert.match(dry.stdout, /does not reliably fall back to Paper/);
    assert.equal(fs.readFileSync(selection, "utf8"), '{"theme":{"light":"wb-daylight","dark":"graphite"}}\n');
  } finally {
    removeTree(root);
  }
});

test("uninstall warns for layout-fixed and dark-half theme selections", () => {
  const root = makeTemp("hwb-selected-theme-variants-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = installThemes(app, state, bin);
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    fs.mkdirSync(path.join(app, "layouts", ".state"), { recursive: true });
    fs.writeFileSync(path.join(app, "layouts", "fixed.json"), '{"id":"root","theme":"wb-daylight"}\n');
    fs.writeFileSync(path.join(app, "layouts", ".state", "fixed.json"), '{"theme":{"light":"paper","dark":"wb-mist"}}\n');
    const dry = run("tools/uninstall.mjs", ["--app-home", app, "--dry-run"], { XDG_STATE_HOME: state });
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /warning: theme:wb-daylight is the fixed theme of layouts\/fixed.json/);
    assert.match(dry.stdout, /warning: theme:wb-mist is selected as the dark theme in layouts\/\.state\/fixed.json/);
    assert.equal(fs.readFileSync(path.join(app, "layouts", "fixed.json"), "utf8"), '{"id":"root","theme":"wb-daylight"}\n');
  } finally {
    removeTree(root);
  }
});

test("uninstall warns for object layout themes and settings.json selections", () => {
  const root = makeTemp("hwb-selected-theme-object-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = installThemes(app, state, bin);
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    fs.mkdirSync(path.join(app, "layouts"), { recursive: true });
    fs.writeFileSync(path.join(app, "layouts", "object.json"), '{"id":"root","theme":{"light":"wb-daylight","dark":"graphite"}}\n');
    fs.writeFileSync(path.join(app, "settings.json"), '{"appearance":"light","theme":"wb-mist"}\n');
    const dry = run("tools/uninstall.mjs", ["--app-home", app, "--dry-run"], { XDG_STATE_HOME: state });
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /theme:wb-daylight is selected as the light theme in layouts\/object.json/);
    assert.match(dry.stdout, /theme:wb-mist is the fixed theme of settings.json/);
    assert.equal(fs.readFileSync(path.join(app, "layouts", "object.json"), "utf8"), '{"id":"root","theme":{"light":"wb-daylight","dark":"graphite"}}\n');
  } finally {
    removeTree(root);
  }
});

test("themes-only uninstall works when unrelated keys.json is corrupt", () => {
  const root = makeTemp("hwb-themes-keys-corrupt-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = installThemes(app, state, bin);
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    fs.writeFileSync(path.join(app, "keys.json"), "{broken\n");
    const dry = run("tools/uninstall.mjs", ["--app-home", app, "--dry-run"], { XDG_STATE_HOME: state });
    assert.equal(dry.status, 0, `${dry.stdout}\n${dry.stderr}`);
    assert.match(dry.stdout, /remove theme:wb-daylight/);
    assert.doesNotMatch(dry.stdout, /keys\.json is not valid JSON/);
  } finally {
    removeTree(root);
  }
});

test("uninstall does not warn for a selected theme that is kept as edited", () => {
  const root = makeTemp("hwb-selected-kept-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = installThemes(app, state, bin);
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    fs.mkdirSync(path.join(app, "layouts", ".state"), { recursive: true });
    fs.writeFileSync(path.join(app, "layouts", ".state", "workbench.json"), '{"theme":{"light":"wb-daylight","dark":"graphite"}}\n');
    const file = path.join(app, "themes", "wb-daylight.json");
    fs.writeFileSync(file, `${fs.readFileSync(file, "utf8")}\n`);
    const dry = run("tools/uninstall.mjs", ["--app-home", app, "--dry-run"], { XDG_STATE_HOME: state });
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /keep   theme:wb-daylight/);
    assert.doesNotMatch(dry.stdout, /warning: theme:wb-daylight/);
  } finally {
    removeTree(root);
  }
});

test("full install refuses --no-themes when themes-only already owns themes", () => {
  const root = makeTemp("hwb-no-themes-owner-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const themesOnly = installThemes(app, state, bin);
    assert.equal(themesOnly.status, 0, `${themesOnly.stdout}\n${themesOnly.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    const before = fs.readFileSync(stateFile, "utf8");
    const full = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-themes", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.notEqual(full.status, 0);
    assert.match(full.stderr, /already owns installed themes/);
    assert.equal(fs.readFileSync(stateFile, "utf8"), before);
  } finally {
    removeTree(root);
  }
});

test("uninstall aborts on corrupt keys.json instead of dropping the state", () => {
  const root = makeTemp("hwb-corrupt-keys-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    fs.writeFileSync(path.join(app, "keys.json"), "{broken\n");
    const result = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /keys\.json is not valid JSON/);
    assert.equal(fs.existsSync(stateFile), true);
  } finally {
    removeTree(root);
  }
});

test("uninstall does not abort on corrupt keys.json when it owns no key section", () => {
  const root = makeTemp("hwb-corrupt-keys-unowned-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    fs.mkdirSync(app, { recursive: true });
    const keysFile = path.join(app, "keys.json");
    const existing = '{"layout:workbench":["existing-user-binding"]}\n';
    fs.writeFileSync(keysFile, existing);
    const install = run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-check", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state,
    });
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    const record = readJson(stateFile);
    assert.equal(record.keysSection, "layout:workbench");
    assert.equal(record.keysEntry, null);
    fs.writeFileSync(keysFile, "{broken\n");
    const result = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.equal(fs.readFileSync(keysFile, "utf8"), "{broken\n");
    assert.equal(fs.existsSync(stateFile), false);
  } finally {
    removeTree(root);
  }
});

test("uninstall removes state when every recorded theme file is already gone", () => {
  const root = makeTemp("hwb-uninstall-all-missing-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    const install = installThemes(app, state, bin);
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    for (const id of ["wb-daylight", "wb-linen", "wb-mist"]) fs.rmSync(path.join(app, "themes", `${id}.json`));
    const uninstall = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(uninstall.status, 0, `${uninstall.stdout}\n${uninstall.stderr}`);
    assert.equal(fs.existsSync(stateFile), false);
  } finally {
    removeTree(root);
  }
});

test("an adopted byte-identical user theme is not deleted by uninstall", () => {
  const root = makeTemp("hwb-adopt-user-theme-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  try {
    fs.mkdirSync(path.join(app, "themes"), { recursive: true });
    const userTheme = path.join(app, "themes", "wb-daylight.json");
    fs.copyFileSync(path.join(REPO_ROOT, "themes", "wb-daylight.json"), userTheme);
    const install = installThemes(app, state, bin);
    assert.equal(install.status, 0, `${install.stdout}\n${install.stderr}`);
    const stateFile = path.join(state, "herdr-workbench", `install-${stateId(app)}.json`);
    assert.equal(readJson(stateFile).themes["wb-daylight"].adopted, true);
    const uninstall = run("tools/uninstall.mjs", ["--app-home", app], { XDG_STATE_HOME: state });
    assert.equal(uninstall.status, 1, `${uninstall.stdout}\n${uninstall.stderr}`);
    assert.equal(fs.existsSync(userTheme), true);
    const forced = run("tools/uninstall.mjs", ["--app-home", app, "--force"], { XDG_STATE_HOME: state });
    assert.equal(forced.status, 0, `${forced.stdout}\n${forced.stderr}`);
    assert.equal(fs.existsSync(userTheme), false);
  } finally {
    removeTree(root);
  }
});

function stateId(app) {
  return crypto.createHash("sha256").update(path.resolve(app)).digest("hex").slice(0, 12);
}
