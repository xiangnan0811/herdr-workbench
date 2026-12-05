#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  hashTree,
  readJson,
  removeTree,
  resolveAppHome,
  stateDir,
  statePath,
  writeJson,
} from "./lib/workbench.mjs";

function usage() {
  console.log(`Usage: node tools/uninstall.mjs [options]

  --app-home DIR   Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
  --dry-run        Show what would be removed
  --force          Remove files even if they were edited after install
  --no-backup      Do not copy removed files to the state folder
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
const force = has("--force");
const backup = !has("--no-backup");
const appHome = resolveAppHome(value("--app-home", undefined));
const stateFile = statePath(appHome);
const state = readJson(stateFile);
if (!state) throw new Error(`no install state for ${appHome}; nothing to uninstall`);
if (state.appHome && path.resolve(state.appHome) !== appHome) {
  throw new Error(`state belongs to ${state.appHome}, not ${appHome}`);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(stateDir(), "backups", `${stamp}-uninstall-${state.workbenchVersion}`);
const skipped = [];
const removedMods = [];
const plan = [];

for (const [name, entry] of Object.entries(state.mods)) {
  if (!fs.existsSync(entry.path)) continue;
  const current = hashTree(entry.path);
  const edited = current.sha256 !== entry.integrity?.sha256;
  if (edited && !force) {
    skipped.push({ name, reason: "edited after install" });
    plan.push(`keep   ${name} (edited after install; use --force to remove)`);
    continue;
  }
  plan.push(`remove ${name} -> ${entry.path}`);
  removedMods.push({ name, entry });
}

let removeLayout = false;
if (state.layoutFile && fs.existsSync(state.layoutFile)) {
  const currentHash = hashTree(path.dirname(state.layoutFile)).perFile[path.basename(state.layoutFile)];
  const edited = state.layoutHash && currentHash !== state.layoutHash;
  if (edited && !force) {
    skipped.push({ name: `layout:${state.layout}`, reason: "layout edited after install" });
    plan.push(`keep   layout:${state.layout} (edited after install; use --force to remove)`);
  } else {
    plan.push(`remove layout:${state.layout} -> ${state.layoutFile}`);
    removeLayout = true;
  }
}

const keysFile = path.join(appHome, "keys.json");
const keys = readJson(keysFile);
let removeKeys = false;
if (state.keysSection && state.keysEntry && keys?.[state.keysSection]) {
  const same = JSON.stringify(keys[state.keysSection]) === JSON.stringify(state.keysEntry);
  if (same || force) {
    plan.push(`remove ${state.keysSection} from ${keysFile}`);
    removeKeys = true;
  } else {
    skipped.push({ name: `keys:${state.keysSection}`, reason: "key section edited after install" });
    plan.push(`keep   ${state.keysSection} (edited after install; use --force to remove)`);
  }
}

console.log(plan.join("\n") || "nothing to remove");
if (dryRun) {
  console.log("\nDry run: nothing was removed.");
  process.exit(0);
}
if (!removedMods.length && !removeLayout && !removeKeys) {
  console.log("\nNothing was safe to remove. Use --force only if you mean to discard local edits.");
  process.exit(skipped.length ? 1 : 0);
}

if (backup) {
  fs.mkdirSync(backupDir, { recursive: true });
  for (const { name, entry } of removedMods) {
    fs.cpSync(entry.path, path.join(backupDir, "mods", name), { recursive: true });
  }
  if (removeLayout) fs.copyFileSync(state.layoutFile, path.join(backupDir, `layout-${state.layout}.json`));
  writeJson(path.join(backupDir, "state.json"), state);
  console.log(`\nBackup: ${backupDir}`);
}

for (const { entry } of removedMods) removeTree(entry.path);
if (removeLayout) fs.rmSync(state.layoutFile, { force: true });
if (removeKeys) {
  delete keys[state.keysSection];
  writeJson(keysFile, keys);
}

if (skipped.length) {
  const remaining = { ...state, mods: {} };
  for (const { name } of skipped) if (state.mods[name]) remaining.mods[name] = state.mods[name];
  writeJson(stateFile, remaining);
  console.log(`Kept ${skipped.length} edited item(s); state remains at ${stateFile}`);
  process.exit(1);
}
fs.rmSync(stateFile, { force: true });
console.log("Uninstalled. Herdr settings and unrelated mods/layouts/keys were not touched.");
