#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  copyEntry,
  entryExists,
  fileHash,
  hashTree,
  isRealDirectory,
  isRegularFile,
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
const skippedThemes = [];
const removedMods = [];
const removedThemes = [];
const missing = [];
const plan = [];

for (const [name, entry] of Object.entries(state.mods ?? {})) {
  if (!entryExists(entry.path)) {
    missing.push(`mods:${name}`);
    continue;
  }
  const realDir = isRealDirectory(entry.path);
  const edited = !realDir || hashTree(entry.path).sha256 !== entry.integrity?.sha256;
  if (edited && !force) {
    skipped.push({ name, reason: "edited after install" });
    plan.push(`keep   ${name} (edited after install; use --force to remove)`);
    continue;
  }
  plan.push(`remove ${name} -> ${entry.path}`);
  removedMods.push({ name, entry });
}

for (const [id, entry] of Object.entries(state.themes ?? {})) {
  if (!entryExists(entry.path)) {
    missing.push(`theme:${id}`);
    continue;
  }
  const edited = !isRegularFile(entry.path) || fileHash(entry.path) !== entry.integrity?.sha256;
  if (entry.adopted && !force) {
    skippedThemes.push({ id, reason: "adopted from an existing user theme" });
    plan.push(`keep   theme:${id} (adopted from an existing user theme; use --force to remove)`);
    continue;
  }
  if (edited && !force) {
    skippedThemes.push({ id, reason: "edited after install" });
    plan.push(`keep   theme:${id} (edited after install; use --force to remove)`);
    continue;
  }
  plan.push(`remove theme:${id} -> ${entry.path}`);
  removedThemes.push({ id, entry });
}

let removeLayout = false;
if (state.layoutFile && !entryExists(state.layoutFile)) missing.push(`layout:${state.layout}`);
if (state.layoutFile && entryExists(state.layoutFile)) {
  const realFile = isRegularFile(state.layoutFile);
  const edited = !realFile || (state.layoutHash && fileHash(state.layoutFile) !== state.layoutHash);
  if (edited && !force) {
    skipped.push({ name: `layout:${state.layout}`, reason: "layout edited after install" });
    plan.push(`keep   layout:${state.layout} (edited after install; use --force to remove)`);
  } else {
    plan.push(`remove layout:${state.layout} -> ${state.layoutFile}`);
    removeLayout = true;
  }
}

const keysFile = path.join(appHome, "keys.json");
let keys;
if (state.keysSection && state.keysEntry && fs.existsSync(keysFile)) {
  try {
    keys = JSON.parse(fs.readFileSync(keysFile, "utf8"));
  } catch {
    throw new Error(`keys.json is not valid JSON: ${keysFile}`);
  }
}
if (state.keysEntry && !keys?.[state.keysSection]) missing.push(`keys:${state.keysSection}`);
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

const removedThemeIds = new Set(removedThemes.map(({ id, entry }) => entry.installedAs ?? id));
function addThemeSelection(out, removedIds, where, selection) {
  if (typeof selection === "string") {
    if (removedIds.has(selection)) out.push({ file: where, half: "fixed", id: selection });
    return;
  }
  for (const half of ["light", "dark"]) {
    if (removedIds.has(selection?.[half])) out.push({ file: where, half, id: selection[half] });
  }
}

const selectedRemoved = [];
const layoutStateDir = path.join(appHome, "layouts", ".state");
if (removedThemeIds.size && fs.existsSync(layoutStateDir)) {
  for (const name of fs.readdirSync(layoutStateDir).filter((n) => n.endsWith(".json"))) {
    const layoutState = readJson(path.join(layoutStateDir, name));
    for (const half of ["light", "dark"]) {
      if (removedThemeIds.has(layoutState?.theme?.[half])) {
        selectedRemoved.push({ file: `layouts/.state/${name}`, half, id: layoutState.theme[half] });
      }
    }
  }
}
if (removedThemeIds.size) {
  const layoutsDir = path.join(appHome, "layouts");
  if (fs.existsSync(layoutsDir)) {
    for (const name of fs.readdirSync(layoutsDir).filter((n) => n.endsWith(".json"))) {
      const layout = readJson(path.join(layoutsDir, name));
      addThemeSelection(selectedRemoved, removedThemeIds, `layouts/${name}`, layout?.theme);
    }
  }
}
const settingsFile = path.join(appHome, "settings.json");
if (removedThemeIds.size && fs.existsSync(settingsFile)) {
  addThemeSelection(selectedRemoved, removedThemeIds, "settings.json", readJson(settingsFile)?.theme);
}

console.log(plan.join("\n") || "nothing to remove");
for (const { file, half, id } of selectedRemoved) {
  console.log(`warning: theme:${id} is ${half === "fixed" ? `the fixed theme of ${file}` : `selected as the ${half} theme in ${file}`}.`);
  console.log("         Herdr 0.1.20 does not reliably fall back to Paper; switch to another theme before uninstalling.");
}
if (dryRun) {
  console.log("\nDry run: nothing was removed.");
  process.exit(0);
}
if (!removedMods.length && !removedThemes.length && !removeLayout && !removeKeys && !missing.length) {
  console.log("\nNothing was safe to remove. Use --force only if you mean to discard local edits.");
  process.exit(skipped.length || skippedThemes.length ? 1 : 0);
}

if (backup) {
  fs.mkdirSync(backupDir, { recursive: true });
  for (const { name, entry } of removedMods) {
    copyEntry(entry.path, path.join(backupDir, "mods", path.basename(entry.path) || name));
  }
  fs.mkdirSync(path.join(backupDir, "themes"), { recursive: true });
  for (const { entry } of removedThemes) {
    copyEntry(entry.path, path.join(backupDir, "themes", path.basename(entry.path)));
  }
  if (removeLayout) copyEntry(state.layoutFile, path.join(backupDir, `layout-${state.layout}.json`));
  if (removeKeys && fs.existsSync(keysFile)) fs.copyFileSync(keysFile, path.join(backupDir, "keys.json"));
  writeJson(path.join(backupDir, "state.json"), state);
  console.log(`\nBackup: ${backupDir}`);
}

for (const { entry } of removedMods) removeTree(entry.path);
for (const { entry } of removedThemes) fs.rmSync(entry.path, { force: true });
if (removeLayout) fs.rmSync(state.layoutFile, { force: true });
if (removeKeys) {
  delete keys[state.keysSection];
  writeJson(keysFile, keys);
}

const remaining = {
  ...state,
  mods: { ...(state.mods ?? {}) },
  themes: { ...(state.themes ?? {}) },
};
for (const [name, entry] of Object.entries(remaining.mods)) {
  if (!entryExists(entry.path)) delete remaining.mods[name];
}
for (const [id, entry] of Object.entries(remaining.themes)) {
  if (!entryExists(entry.path)) delete remaining.themes[id];
}
if (removeLayout || (remaining.layoutFile && !entryExists(remaining.layoutFile))) {
  remaining.layout = null;
  remaining.layoutFile = null;
  remaining.layoutHash = null;
}
if (removeKeys || (remaining.keysSection && (!remaining.keysEntry || !keys?.[remaining.keysSection]))) {
  remaining.keysSection = null;
  remaining.keysEntry = null;
}
const hasRemaining = Boolean(
  Object.keys(remaining.mods).length ||
  Object.keys(remaining.themes).length ||
  remaining.layoutFile ||
  remaining.keysSection,
);

if (skipped.length || skippedThemes.length) {
  writeJson(stateFile, remaining);
  console.log(`Kept ${skipped.length + skippedThemes.length} edited item(s); state remains at ${stateFile}`);
  process.exit(1);
}
if (hasRemaining) {
  writeJson(stateFile, remaining);
  console.log(`Removed installed items; state remains at ${stateFile}`);
} else {
  fs.rmSync(stateFile, { force: true });
  console.log("Uninstalled. Herdr settings and unrelated mods/layouts/keys/themes were not touched.");
}
