#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  REPO_ROOT,
  VERSION,
  buildBranchPr,
  checkMods,
  copyTree,
  hashTree,
  loadManifest,
  makeTemp,
  readJson,
  removeTree,
  resolveAppHome,
  rewriteLayout,
  rewriteModNames,
  stateDir,
  statePath,
  writeJson,
} from "./lib/workbench.mjs";

function usage() {
  console.log(`Usage: node tools/update.mjs [options]

  --app-home DIR   Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
  --dry-run        Show what would change (default)
  --apply          Back up, update and verify the installation
  --force          Update mods whose installed files were edited
  --no-check       Skip herdr-app check
  --no-build       Do not rebuild the Branch PR helper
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
const apply = has("--apply");
const force = has("--force");
const noCheck = has("--no-check");
const noBuild = has("--no-build");
const appHome = resolveAppHome(value("--app-home", undefined));
const stateFile = statePath(appHome);
const state = readJson(stateFile);
if (!state) throw new Error(`no install state for ${appHome}; install first`);
const manifest = loadManifest();

const renameMap = {};
for (const [name, entry] of Object.entries(state.mods)) {
  if (entry.installedAs && entry.installedAs !== name) renameMap[name] = entry.installedAs;
}

const rows = [];
let changed = false;
for (const [name, entry] of Object.entries(state.mods)) {
  const installed = entry.path;
  const source = path.join(REPO_ROOT, "mods", name);
  const current = hashTree(installed);
  const wanted = hashTree(source);
  const drift = current.sha256 !== entry.integrity?.sha256;
  const update = current.sha256 !== wanted.sha256;
  if (drift) rows.push({ name, action: force ? "replace (edited; --force)" : "skip (installed files edited)", update, drift });
  else if (update) rows.push({ name, action: "update", update, drift });
  else rows.push({ name, action: "unchanged", update, drift });
  if ((update && (!drift || force))) changed = true;
}
for (const row of rows) console.log(`${row.name.padEnd(18)} ${row.action}`);

const layoutChanged = state.layoutHash && fs.existsSync(state.layoutFile)
  ? hashTree(path.dirname(state.layoutFile)).perFile[path.basename(state.layoutFile)] !== state.layoutHash
  : false;
console.log(`layout             ${layoutChanged ? "installed layout was edited; left untouched" : "regenerate from repo"}`);
console.log(`state              ${stateFile}`);
console.log(`workbench          ${state.workbenchVersion} -> ${VERSION}`);

if (!apply) {
  console.log("\nDry run: nothing was written. Re-run with --apply to update.");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backup = path.join(stateDir(), "backups", `${stamp}-${state.workbenchVersion}-to-${VERSION}`);
fs.mkdirSync(backup, { recursive: true });
writeJson(path.join(backup, "state.json"), state);

const replaced = [];
const layoutBackup = path.join(backup, `layout-${state.layout}.json`);
const restore = () => {
  for (const { target, saved } of replaced) {
    removeTree(target);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.cpSync(saved, target, { recursive: true });
  }
  if (fs.existsSync(layoutBackup)) fs.copyFileSync(layoutBackup, state.layoutFile);
};

try {
  for (const row of rows) {
    if (!row.update || (row.drift && !force)) continue;
    const entry = state.mods[row.name];
    const target = entry.path;
    const saved = path.join(backup, "mods", path.basename(target));
    fs.mkdirSync(path.dirname(saved), { recursive: true });
    fs.cpSync(target, saved, { recursive: true });
    replaced.push({ target, saved });

    const staging = makeTemp("herdr-workbench-update-");
    try {
      const next = path.join(staging, path.basename(target));
      copyTree(path.join(REPO_ROOT, "mods", row.name), next);
      if (Object.keys(renameMap).length) {
        for (const rel of fs.readdirSync(next, { recursive: true, withFileTypes: true })) {
          if (!rel.isFile()) continue;
          const file = path.join(rel.parentPath ?? rel.path, rel.name);
          const buffer = fs.readFileSync(file);
          if (buffer.includes(0)) continue;
          const text = buffer.toString("utf8");
          const rewritten = rewriteModNames(text, renameMap);
          if (rewritten !== text) fs.writeFileSync(file, rewritten, "utf8");
        }
      }
      // Keep the person's settings when upstream changes mod.json defaults.
      const oldManifest = readJson(path.join(target, "mod.json"));
      const newManifest = readJson(path.join(next, "mod.json"));
      if (oldManifest?.settings && newManifest) {
        newManifest.settings = deepMerge(newManifest.settings ?? {}, oldManifest.settings);
        writeJson(path.join(next, "mod.json"), newManifest);
      }
      removeTree(target);
      fs.cpSync(next, target, { recursive: true });
      console.log(`updated ${row.name}`);
    } finally {
      removeTree(staging);
    }
  }

  if (!layoutChanged && fs.existsSync(state.layoutFile)) {
    fs.copyFileSync(state.layoutFile, layoutBackup);
    writeJson(state.layoutFile, rewriteLayout(readJson(path.join(REPO_ROOT, manifest.layout.file)), renameMap));
    console.log(`updated layout ${state.layout}`);
  }

  if (!noBuild) {
    const bp = Object.entries(state.mods).find(([name]) => name === "branch-pr");
    if (bp) {
      const result = buildBranchPr(bp[1].path);
      if (!result.ok) console.warn(`WARN Branch PR helper was not rebuilt: ${result.reason}`);
      else console.log(`rebuilt Branch PR helper: ${result.path}`);
    }
  }

  if (!noCheck) {
    const results = checkMods(Object.values(state.mods).map((entry) => entry.path), appHome);
    for (const result of results) {
      if (!result.ok) throw new Error(`installed mod failed herdr-app check: ${path.basename(result.dir)}\n${result.output}`);
    }
  }

  const nextState = {
    ...state,
    workbenchVersion: VERSION,
    layoutHash: hashTree(path.dirname(state.layoutFile)).perFile[path.basename(state.layoutFile)],
    mods: Object.fromEntries(Object.entries(state.mods).map(([name, entry]) => [name, {
      ...entry,
      integrity: hashTree(entry.path),
    }])),
    updatedAt: new Date().toISOString(),
    lastBackup: backup,
  };
  writeJson(stateFile, nextState);
  console.log(`\nUpdated to ${VERSION}. Backup: ${backup}`);
} catch (error) {
  restore();
  console.error(`\nUpdate failed; restored the previous install from ${backup}`);
  throw error;
}

function deepMerge(base, override) {
  const out = { ...base };
  for (const [key, value] of Object.entries(override ?? {})) {
    if (value && typeof value === "object" && !Array.isArray(value) && out[key] && typeof out[key] === "object" && !Array.isArray(out[key])) {
      out[key] = deepMerge(out[key], value);
    } else {
      out[key] = value;
    }
  }
  return out;
}
