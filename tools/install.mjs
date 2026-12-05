#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  REPO_ROOT,
  VERSION,
  buildBranchPr,
  checkMods,
  copyTree,
  hashTree,
  loadManifest,
  makeTemp,
  mergeKeys,
  readJson,
  removeTree,
  resolveAppHome,
  rewriteKeyCommands,
  rewriteLayout,
  rewriteModNames,
  statePath,
  uniqueModName,
  versionAtLeast,
  writeJson,
} from "./lib/workbench.mjs";

function usage() {
  console.log(`Usage: node tools/install.mjs [options]

  --app-home DIR       Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
  --layout-name NAME   Install the layout as NAME (default: workbench)
  --dry-run            Print the plan, write nothing
  --on-conflict MODE   abort (default) or rename conflicting mods
  --skip-keys          Do not add the layout:NAME key section
  --no-check           Skip herdr-app check (not recommended)
  --no-build           Do not build the optional Branch PR helper
  --create-home        Create the Herdr config folder if it does not exist
`);
}

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  usage();
  process.exit(0);
}
const has = (flag) => args.includes(flag);
const value = (flag, fallback) => {
  const i = args.indexOf(flag);
  if (i < 0) return fallback;
  if (!args[i + 1] || args[i + 1].startsWith("--")) throw new Error(`${flag} needs a value`);
  return args[i + 1];
};

const dryRun = has("--dry-run");
const skipKeys = has("--skip-keys");
const noCheck = has("--no-check");
const noBuild = has("--no-build");
const createHome = has("--create-home");
const onConflict = value("--on-conflict", "abort");
if (!["abort", "rename"].includes(onConflict)) throw new Error("--on-conflict must be abort or rename");
const layoutName = value("--layout-name", "workbench");
if (!/^[a-z0-9][a-z0-9._-]*$/i.test(layoutName)) throw new Error("--layout-name must be a simple file name");
const appHome = resolveAppHome(value("--app-home", undefined));

const manifest = loadManifest();
const layoutSource = path.join(REPO_ROOT, manifest.layout.file);
const layout = readJson(layoutSource);
if (!layout) throw new Error(`cannot read layout: ${layoutSource}`);

const appVersion = spawnSync("herdr-app", ["--version"], { encoding: "utf8" }).stdout?.trim();
if (!appVersion) {
  console.error("herdr-app was not found on PATH. Install Herdr App 0.1.20 or newer first.");
  process.exit(1);
}
if (!versionAtLeast(appVersion, manifest.herdr.minimum)) {
  console.error(`Herdr ${appVersion} is older than the tested minimum ${manifest.herdr.minimum}.`);
  process.exit(1);
}

if (!fs.existsSync(appHome)) {
  if (!createHome) throw new Error(`Herdr config folder does not exist: ${appHome} (use --create-home to create it)`);
  if (!dryRun) fs.mkdirSync(appHome, { recursive: true });
}
const stateFile = statePath(appHome);
if (fs.existsSync(stateFile)) {
  throw new Error(`a workbench install is already recorded for this config: ${stateFile}. Use tools/update.mjs, or uninstall first.`);
}

const layoutTarget = path.join(appHome, "layouts", `${layoutName}.json`);
if (fs.existsSync(layoutTarget)) {
  throw new Error(`layout already exists and will not be overwritten: ${layoutTarget}. Choose --layout-name.`);
}

const taken = new Set(Object.keys(manifest.mods));
const renameMap = {};
const targets = [];
for (const name of Object.keys(manifest.mods)) {
  const target = path.join(appHome, "mods", name);
  if (!fs.existsSync(target)) {
    targets.push({ name, target, existing: false });
    continue;
  }
  if (onConflict === "abort") {
    throw new Error(`mod already exists and will not be overwritten: ${target}. Choose --on-conflict rename.`);
  }
  const renamed = uniqueModName(name, taken);
  renameMap[name] = renamed;
  targets.push({ name, target: path.join(appHome, "mods", renamed), existing: true, renamed });
}

const keysFile = path.join(appHome, "keys.json");
const keysSource = readJson(path.join(REPO_ROOT, manifest.layout.keys), {});
let keys = {};
let keysAction = "add";
if (!skipKeys) {
  if (fs.existsSync(keysFile)) {
    keys = readJson(keysFile);
    if (!keys) throw new Error(`keys.json is not valid JSON: ${keysFile}`);
    if (keys[`layout:${layoutName}`]) keysAction = "skip-existing-section";
  }
  if (keysAction === "add") {
    const snippet = rewriteKeyCommands(readJson(path.join(REPO_ROOT, manifest.layout.keys)), renameMap);
    const merged = mergeKeys(keys, layoutName, snippet);
    keys = merged.keys;
  }
}

const renamedLayout = rewriteLayout(layout, renameMap);
const installedMods = targets.map((t) => ({ ...t, source: path.join(REPO_ROOT, "mods", t.name) }));
const plan = [];
plan.push(`Herdr: ${appVersion}`);
plan.push(`Config: ${appHome}`);
plan.push(`Layout: ${layoutTarget}`);
for (const t of installedMods) plan.push(`Mod: ${t.name} -> ${t.target}${t.renamed ? ` (renamed from ${t.name})` : ""}`);
plan.push(`Keys: ${skipKeys ? "skipped" : keysAction === "skip-existing-section" ? `layout:${layoutName} already exists; left untouched` : `add layout:${layoutName} to ${keysFile}`}`);
plan.push(`Branch PR helper: ${noBuild ? "not built" : "build when Go is available"}`);
plan.push(`herdr-app check: ${noCheck ? "skipped" : "rehearse before writing, then verify the install"}`);
console.log(plan.join("\n"));

if (dryRun) {
  console.log("\nDry run: nothing was written.");
  process.exit(0);
}

// Stage every mod, including renames, and check it before touching the live
// config. A failed check leaves the existing configuration untouched.
const staging = makeTemp("herdr-workbench-install-");
try {
  const staged = [];
  for (const t of installedMods) {
    const dest = path.join(staging, path.basename(t.target));
    copyTree(t.source, dest);
    if (Object.keys(renameMap).length) {
      for (const rel of fs.readdirSync(dest, { recursive: true, withFileTypes: true })) {
        if (!rel.isFile()) continue;
        const file = path.join(rel.parentPath ?? rel.path, rel.name);
        const buffer = fs.readFileSync(file);
        if (buffer.includes(0)) continue;
        const text = buffer.toString("utf8");
        const next = rewriteModNames(text, renameMap);
        if (next !== text) fs.writeFileSync(file, next, "utf8");
      }
    }
    staged.push(dest);
  }
  if (!noCheck) {
    const results = checkMods(staged, staging);
    for (const result of results) {
      if (!result.ok) {
        throw new Error(`herdr-app check failed for ${path.basename(result.dir)}:\n${result.output}`);
      }
    }
    console.log("Preflight: all staged mods pass herdr-app check.");
  }

  fs.mkdirSync(path.join(appHome, "mods"), { recursive: true });
  fs.mkdirSync(path.join(appHome, "layouts"), { recursive: true });
  for (const t of installedMods) {
    const dest = path.join(appHome, "mods", path.basename(t.target));
    copyTree(t.source, dest);
    if (Object.keys(renameMap).length) {
      for (const rel of fs.readdirSync(dest, { recursive: true, withFileTypes: true })) {
        if (!rel.isFile()) continue;
        const file = path.join(rel.parentPath ?? rel.path, rel.name);
        const buffer = fs.readFileSync(file);
        if (buffer.includes(0)) continue;
        const text = buffer.toString("utf8");
        const next = rewriteModNames(text, renameMap);
        if (next !== text) fs.writeFileSync(file, next, "utf8");
      }
    }
  }
  writeJson(layoutTarget, renamedLayout);
  if (!skipKeys && keysAction === "add") writeJson(keysFile, keys);

  let branchPr = { ok: false, reason: "not installed" };
  if (!noBuild) {
    const bp = targets.find((t) => t.name === "branch-pr");
    if (bp) {
      branchPr = buildBranchPr(path.join(appHome, "mods", path.basename(bp.target)));
      if (!branchPr.ok) console.warn(`WARN Branch PR helper was not built: ${branchPr.reason}`);
      else console.log(`Built Branch PR helper: ${branchPr.path}`);
    }
  }

  if (!noCheck) {
    const dirs = installedMods.map((t) => path.join(appHome, "mods", path.basename(t.target)));
    const results = checkMods(dirs, appHome);
    for (const result of results) {
      if (!result.ok) throw new Error(`installed mod failed herdr-app check: ${path.basename(result.dir)}\n${result.output}`);
    }
  }

  const record = {
    schema: 1,
    workbenchVersion: VERSION,
    herdrVersion: appVersion,
    appHome,
    layout: layoutName,
    layoutFile: layoutTarget,
    layoutHash: hashTree(path.dirname(layoutTarget)).perFile[path.basename(layoutTarget)],
    keysSection: skipKeys ? null : `layout:${layoutName}`,
    keysEntry: skipKeys || keysAction !== "add" ? null : keys[`layout:${layoutName}`],
    mods: Object.fromEntries(targets.map((t) => [t.name, {
      installedAs: path.basename(t.target),
      path: t.target,
      integrity: hashTree(t.target),
    }])),
    branchPr,
    installedAt: new Date().toISOString(),
  };
  writeJson(stateFile, record);
  console.log(`\nInstalled ${Object.keys(manifest.mods).length} mods and layout "${layoutName}".`);
  console.log(`State: ${stateFile}`);
  console.log(`Open Herdr and choose the "${layoutName}" layout.`);
  if (keysAction === "skip-existing-section") console.log(`Existing layout:${layoutName} keys were left untouched.`);
  if (!skipKeys && keysAction === "add") console.log(`Added layout:${layoutName} keys to ${keysFile}. Restart Herdr if they do not appear.`);
} finally {
  removeTree(staging);
}
