import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT, fileHash, hashTree, makeTemp, readJson, removeTree, statePath, VERSION } from "../tools/lib/workbench.mjs";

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

test("update installs newly added mods from a v0.3 install state and converges", () => {
  const root = makeTemp("hwb-update-v03-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  const env = { PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state };
  try {
    run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-check", "--no-build"], env);
    const stateFile = path.join(state, "herdr-workbench", path.basename(statePath(app)));
    const record = readJson(stateFile);
    // Simulate a v0.3.0 install before image-preview existed, with runtime .cache and branch-pr helper present.
    removeTree(path.join(app, "mods", "image-preview"));
    delete record.mods["image-preview"];
    record.workbenchVersion = "0.3.0";
    fs.mkdirSync(path.join(app, "mods", "better-files", ".cache"), { recursive: true });
    fs.writeFileSync(path.join(app, "mods", "better-files", ".cache", "web-demo.png"), "cached-png\n");
    const bpFile = path.join(app, "mods", "branch-pr", "main.js");
    fs.writeFileSync(bpFile, "// older v0.3 branch-pr\n");
    const bpBin = path.join(app, "mods", "branch-pr", "bin", process.platform === "win32" ? "herdr-pr.exe" : "herdr-pr");
    fs.mkdirSync(path.dirname(bpBin), { recursive: true });
    fs.writeFileSync(bpBin, "compiled-helper\n");
    record.mods["branch-pr"].integrity = hashTree(path.join(app, "mods", "branch-pr"));
    record.branchPr = { ok: true, path: bpBin };
    const layoutPath = path.join(app, "layouts", "workbench.json");
    const oldLayout = readJson(layoutPath);
    delete oldLayout.terminal_image_viewer;
    delete oldLayout.link_handlers;
    fs.writeFileSync(layoutPath, `${JSON.stringify(oldLayout, null, 2)}\n`);
    record.layoutHash = fileHash(layoutPath);
    fs.writeFileSync(stateFile, `${JSON.stringify(record, null, 2)}\n`);

    const up = run("tools/update.mjs", ["--app-home", app, "--apply", "--no-check", "--no-build"], env);
    assert.match(up, /added image-preview/);
    assert.match(up, /updated branch-pr/);
    assert.doesNotMatch(up, /better-files\s+skip \(installed files edited\)/);
    assert.equal(fs.existsSync(bpBin), true);
    assert.equal(fs.existsSync(path.join(app, "mods", "image-preview", "main.js")), true);
    assert.equal(fs.existsSync(path.join(app, "mods", "image-preview", "i18n.js")), true);
    const afterRecord = readJson(stateFile);
    assert.equal(afterRecord.workbenchVersion, VERSION);
    assert.equal(afterRecord.branchPr?.ok, true);
    assert.equal(Object.keys(afterRecord.mods).length, 12);
    const afterLayout = readJson(layoutPath);
    assert.equal(afterLayout.terminal_image_viewer, "image-preview");
    assert.deepEqual(afterLayout.link_handlers, ["image-preview"]);

    const dry = run("tools/update.mjs", ["--app-home", app, "--no-check", "--no-build"], env);
    assert.match(dry, /image-preview\s+unchanged/);
    assert.doesNotMatch(dry, /^\S+\s+(?:update|replace)\b/m);
  } finally {
    removeTree(root);
  }
});

test("update converges for renamed mods and resolves new-mod collisions safely", () => {
  const root = makeTemp("hwb-update-rename-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  const env = { PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state };
  try {
    fs.mkdirSync(path.join(app, "mods", "better-changes"), { recursive: true });
    fs.mkdirSync(path.join(app, "mods", "workbench-tabs"), { recursive: true });
    fs.writeFileSync(path.join(app, "mods", "better-changes", "mod.json"), '{"title":"Existing"}\n');
    fs.writeFileSync(path.join(app, "mods", "workbench-tabs", "mod.json"), '{"title":"Existing tabs"}\n');
    run("tools/install.mjs", ["--app-home", app, "--on-conflict", "rename", "--no-check", "--no-build"], env);

    const dry1 = run("tools/update.mjs", ["--app-home", app, "--no-check", "--no-build"], env);
    assert.match(dry1, /better-changes\s+unchanged/);
    assert.match(dry1, /workbench-tabs\s+unchanged/);

    // Now simulate an older install gaining image-preview when image-preview already exists on disk.
    const stateFile = path.join(state, "herdr-workbench", path.basename(statePath(app)));
    const record = readJson(stateFile);
    removeTree(path.join(app, "mods", "image-preview"));
    delete record.mods["image-preview"];
    fs.writeFileSync(stateFile, `${JSON.stringify(record, null, 2)}\n`);
    fs.mkdirSync(path.join(app, "mods", "image-preview"), { recursive: true });
    fs.writeFileSync(path.join(app, "mods", "image-preview", "mod.json"), '{"title":"User preview"}\n');

    const abortRun = spawnSync(process.execPath, [
      path.join(REPO_ROOT, "tools/update.mjs"), "--app-home", app, "--no-check", "--no-build",
    ], { cwd: REPO_ROOT, encoding: "utf8", env: { ...process.env, ...env } });
    assert.notEqual(abortRun.status, 0);
    assert.match(`${abortRun.stdout}${abortRun.stderr}`, /new mod already exists/);

    const renamedUp = run("tools/update.mjs", [
      "--app-home", app, "--apply", "--on-conflict", "rename", "--no-check", "--no-build",
    ], env);
    assert.match(renamedUp, /added image-preview as image-preview-workbench/);
    assert.equal(fs.readFileSync(path.join(app, "mods", "image-preview", "mod.json"), "utf8"), '{"title":"User preview"}\n');
    assert.equal(fs.existsSync(path.join(app, "mods", "image-preview-workbench", "main.js")), true);
    const layout = readJson(path.join(app, "layouts", "workbench.json"));
    assert.equal(layout.terminal_image_viewer, "image-preview-workbench");
    assert.deepEqual(layout.link_handlers, ["image-preview-workbench"]);
    assert.match(fs.readFileSync(path.join(app, "mods", "better-files", "views", "viewer.js"), "utf8"), /mod:\s*"image-preview-workbench"/);
  } finally {
    removeTree(root);
  }
});

test("install passes isolated HERDR_APP_HOME to preflight and post-install checks", () => {
  const root = makeTemp("hwb-check-env-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const sentinelHome = path.join(root, "parent-home");
  const log = path.join(root, "herdr-home.log");
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin, { recursive: true });
  const herdr = path.join(bin, "herdr-app");
  fs.writeFileSync(herdr, [
    "#!/bin/sh",
    'if [ "$1" = "--version" ]; then echo "herdr-app 0.1.20"; exit 0; fi',
    'if [ "$1" = "check" ]; then echo "$HERDR_APP_HOME" >> "$CHECK_LOG"; exit 0; fi',
    "exit 0",
  ].join("\n"));
  fs.chmodSync(herdr, 0o755);
  try {
    run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-build"], {
      PATH: `${bin}:${process.env.PATH}`,
      XDG_STATE_HOME: state,
      HERDR_APP_HOME: sentinelHome,
      CHECK_LOG: log,
    });
    const seen = fs.readFileSync(log, "utf8").trim().split("\n");
    assert.equal(seen.length, 24);
    assert.equal(seen.includes(sentinelHome), false);
    assert.equal(seen.slice(-12).every((entry) => entry === app), true);
    assert.equal(seen.slice(0, 12).every((entry) => entry !== app), true);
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

test("update treats dangling mod symlinks as existing collisions and skips recorded broken links", () => {
  const root = makeTemp("hwb-update-symlink-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const bin = fakeHerdr(root);
  const env = { PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state };
  try {
    run("tools/install.mjs", ["--app-home", app, "--create-home", "--no-build", "--no-check"], env);

    const stateFile = path.join(state, "herdr-workbench", path.basename(statePath(app)));
    const installedState = readJson(stateFile);
    delete installedState.mods["image-preview"];
    installedState.workbenchVersion = "0.3.0";
    fs.writeFileSync(stateFile, JSON.stringify(installedState, null, 2));
    removeTree(path.join(app, "mods", "image-preview"));
    const danglingNew = path.join(app, "mods", "image-preview");
    fs.symlinkSync("/nonexistent/user-custom-preview", danglingNew);

    // Default conflict mode aborts instead of deleting the dangling symlink.
    const abortRun = spawnSync("node", ["tools/update.mjs", "--app-home", app, "--apply", "--no-build", "--no-check"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      env: { ...process.env, ...env },
    });
    assert.notEqual(abortRun.status, 0);
    assert.match(abortRun.stderr, /new mod already exists/);
    assert.equal(fs.lstatSync(danglingNew).isSymbolicLink(), true);
    assert.equal(fs.readlinkSync(danglingNew), "/nonexistent/user-custom-preview");

    // Rename mode installs image-preview under image-preview-2 without removing the dangling symlink.
    // Replace recorded better-alerts with a dangling symlink too; updater skips without deleting it.
    removeTree(path.join(app, "mods", "better-alerts"));
    const danglingRecorded = path.join(app, "mods", "better-alerts");
    fs.symlinkSync("/nonexistent/user-alerts", danglingRecorded);

    const out = run("tools/update.mjs", ["--app-home", app, "--apply", "--on-conflict", "rename", "--no-build", "--no-check"], env);
    assert.match(out, /better-alerts\s+skip \(installed entry altered\)/);
    assert.match(out, /added image-preview as image-preview-workbench/);
    assert.equal(fs.lstatSync(danglingNew).isSymbolicLink(), true);
    assert.equal(fs.lstatSync(danglingRecorded).isSymbolicLink(), true);
    assert.equal(fs.existsSync(path.join(app, "mods", "image-preview-workbench", "mod.json")), true);
  } finally {
    removeTree(root);
  }
});

test("install aborts on dangling theme/layout symlinks and update/uninstall leave symlinked layout untouched", () => {
  const root = makeTemp("hwb-symlink-safety-");
  const app = path.join(root, "app");
  const state = path.join(root, "state");
  const external = path.join(root, "dotfiles");
  const bin = fakeHerdr(root);
  const env = { PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: state };
  try {
    fs.mkdirSync(path.join(app, "themes"), { recursive: true });
    fs.mkdirSync(path.join(app, "layouts"), { recursive: true });
    fs.mkdirSync(external, { recursive: true });

    const danglingThemeTarget = path.join(external, "wb-daylight.json");
    const themeLink = path.join(app, "themes", "wb-daylight.json");
    fs.symlinkSync(danglingThemeTarget, themeLink);
    const themeAbort = spawnSync("node", ["tools/install.mjs", "--app-home", app, "--themes-only", "--apply", "--no-check"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      env: { ...process.env, ...env },
    });
    assert.notEqual(themeAbort.status, 0);
    assert.match(themeAbort.stderr, /theme already exists/);
    assert.equal(fs.existsSync(danglingThemeTarget), false);
    fs.rmSync(themeLink);

    const danglingLayoutTarget = path.join(external, "workbench.json");
    const layoutLink = path.join(app, "layouts", "workbench.json");
    fs.symlinkSync(danglingLayoutTarget, layoutLink);
    const layoutAbort = spawnSync("node", ["tools/install.mjs", "--app-home", app, "--apply", "--no-build", "--no-check"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      env: { ...process.env, ...env },
    });
    assert.notEqual(layoutAbort.status, 0);
    assert.match(layoutAbort.stderr, /layout already exists/);
    assert.equal(fs.existsSync(danglingLayoutTarget), false);
    fs.rmSync(layoutLink);

    // Install normally, replace layouts/workbench.json with a byte-identical symlink to dotfiles,
    // then confirm update & uninstall do not write through or delete the symlink.
    run("tools/install.mjs", ["--app-home", app, "--apply", "--no-build", "--no-check"], env);
    const liveLayout = path.join(app, "layouts", "workbench.json");
    const extLayout = path.join(external, "workbench.json");
    fs.copyFileSync(liveLayout, extLayout);
    fs.rmSync(liveLayout);
    fs.symlinkSync(extLayout, liveLayout);

    // Replace better-alerts with a live symlink to an empty folder (non-loadable mod)
    // and branch-pr with a live matching symlink; update skips both without failing post-check or calling go.
    const modAlerts = path.join(app, "mods", "better-alerts");
    const extAlerts = path.join(external, "better-alerts");
    fs.mkdirSync(extAlerts, { recursive: true });
    removeTree(modAlerts);
    fs.symlinkSync(extAlerts, modAlerts);

    const modBranchPr = path.join(app, "mods", "branch-pr");
    const extBranchPr = path.join(external, "branch-pr");
    fs.cpSync(modBranchPr, extBranchPr, { recursive: true });
    removeTree(modBranchPr);
    fs.symlinkSync(extBranchPr, modBranchPr);

    const fakeGoBin = path.join(root, "fake-go-bin");
    const fakeGoLog = path.join(root, "fake-go.log");
    fs.mkdirSync(fakeGoBin, { recursive: true });
    const fakeGo = path.join(fakeGoBin, "go");
    fs.writeFileSync(fakeGo, `#!/bin/sh\necho "$@" >> "${fakeGoLog}"\nexit 99\n`);
    fs.chmodSync(fakeGo, 0o755);

    const fakeHerdrCheckLog = path.join(root, "check-mods.log");
    const herdrWithCheckLog = path.join(bin, "herdr-app");
    fs.writeFileSync(
      herdrWithCheckLog,
      [
        "#!/bin/sh",
        'if [ "$1" = "--version" ]; then echo "herdr-app 0.1.20"; exit 0; fi',
        `if [ "$1" = "check" ]; then if [ ! -f "$2/main.js" ]; then echo "missing main.js" >&2; exit 1; fi; echo "$2" >> "${fakeHerdrCheckLog}"; exit 0; fi`,
        "exit 0",
      ].join("\n"),
    );
    fs.chmodSync(herdrWithCheckLog, 0o755);

    const up = run("tools/update.mjs", ["--app-home", app, "--apply"], {
      PATH: `${fakeGoBin}:${bin}:${process.env.PATH}`,
      XDG_STATE_HOME: state,
    });
    assert.match(up, /layout\s+installed layout was edited; left untouched/);
    assert.match(up, /better-alerts\s+skip \(installed entry altered\)/);
    assert.match(up, /branch-pr\s+skip \(installed entry altered\)/);
    assert.equal(fs.lstatSync(liveLayout).isSymbolicLink(), true);
    assert.equal(fs.lstatSync(modAlerts).isSymbolicLink(), true);
    assert.equal(fs.lstatSync(modBranchPr).isSymbolicLink(), true);
    assert.equal(fs.existsSync(fakeGoLog), false);
    assert.equal(fs.existsSync(path.join(extBranchPr, "bin", "herdr-pr")), false);

    const rm = spawnSync("node", ["tools/uninstall.mjs", "--app-home", app], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      env: { ...process.env, ...env },
    });
    assert.equal(rm.status, 1);
    assert.match(rm.stdout, /keep\s+better-alerts/);
    assert.match(rm.stdout, /keep\s+layout:workbench/);
    assert.equal(fs.lstatSync(liveLayout).isSymbolicLink(), true);
    assert.equal(fs.lstatSync(modAlerts).isSymbolicLink(), true);

    // uninstall --force backs up and unlinks symlinks (with a mod symlink first) without ENOENT.
    const forceRm = run("tools/uninstall.mjs", ["--app-home", app, "--force"], env);
    assert.match(forceRm, /remove better-alerts/);
    assert.throws(() => fs.lstatSync(modAlerts), /ENOENT/);
    assert.throws(() => fs.lstatSync(modBranchPr), /ENOENT/);
    assert.throws(() => fs.lstatSync(liveLayout), /ENOENT/);
    const backupMatch = forceRm.match(/Backup: (.+)/);
    assert.ok(backupMatch);
    assert.equal(fs.lstatSync(path.join(backupMatch[1].trim(), "mods", "better-alerts")).isSymbolicLink(), true);
    assert.equal(fs.readlinkSync(path.join(backupMatch[1].trim(), "mods", "better-alerts")), extAlerts);
    assert.equal(fs.lstatSync(path.join(backupMatch[1].trim(), "layout-workbench.json")).isSymbolicLink(), true);
    assert.equal(fs.readlinkSync(path.join(backupMatch[1].trim(), "layout-workbench.json")), extLayout);
    assert.equal(fs.existsSync(extAlerts), true);
    assert.equal(fs.existsSync(extBranchPr), true);
    assert.equal(fs.existsSync(extLayout), true);
  } finally {
    removeTree(root);
  }
});
