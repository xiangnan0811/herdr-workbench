#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  REPO_ROOT,
  VERSION,
  buildBranchPr,
  checkMods,
  copyTree,
  fileHash,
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
  themeTarget,
  writeJson,
} from "./lib/workbench.mjs";

function usage() {
  console.log(`Usage: node tools/update.mjs [options]

  --app-home DIR   Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
  --dry-run        Show what would change (default)
  --apply          Back up, update and verify the installation
  --force          Update mods/themes whose installed files were edited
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

// Themes can be added to an install that predates the collection. Recorded
// files are only replaced when they still match the bytes we installed.
const themeRows = [];
const manifestThemes = manifest.themes ?? {};
const stateThemes = state.themes ?? {};
const themeIds = new Set([...Object.keys(stateThemes), ...Object.keys(manifestThemes)]);
for (const id of themeIds) {
  const entry = stateThemes[id];
  const spec = manifestThemes[id];
  const source = spec ? path.join(REPO_ROOT, spec.file) : null;
  if (!entry) {
    if (state.themesOptOut) continue;
    const target = themeTarget(appHome, id);
    if (!source || !fs.existsSync(source)) continue;
    if (!fs.existsSync(target)) {
      themeRows.push({ id, action: "add", target, source, entry: null });
      changed = true;
    } else if (fileHash(target) === fileHash(source)) {
      themeRows.push({ id, action: "adopt", target, source, entry: null });
      changed = true;
    } else {
      themeRows.push({ id, action: "skip (unrecorded theme exists)", target, source, entry: null });
    }
    continue;
  }
  const target = entry.path;
  if (!source) {
    themeRows.push({ id, action: "skip (not in manifest)", target, source: null, entry });
    continue;
  }
  if (!fs.existsSync(source)) {
    themeRows.push({ id, action: "skip (source theme missing)", target, source, entry });
    continue;
  }
  if (!fs.existsSync(target)) {
    themeRows.push({ id, action: "restore", target, source, entry });
    changed = true;
    continue;
  }
  if (entry.adopted && !force) {
    themeRows.push({ id, action: "skip (adopted user theme left untouched)", target, source, entry });
    continue;
  }
  const drift = fileHash(target) !== entry.integrity?.sha256;
  const update = fileHash(target) !== fileHash(source);
  if (drift && !force) themeRows.push({ id, action: "skip (installed theme edited)", target, source, entry, drift, update });
  else if (update) {
    themeRows.push({ id, action: drift ? "replace (edited; --force)" : "update", target, source, entry, drift, update });
    changed = true;
  } else themeRows.push({ id, action: "unchanged", target, source, entry, drift, update });
}
for (const row of themeRows) console.log(`${`theme:${row.id}`.padEnd(18)} ${row.action}`);

const layoutChanged = state.layoutFile && state.layoutHash && fs.existsSync(state.layoutFile)
  ? hashTree(path.dirname(state.layoutFile)).perFile[path.basename(state.layoutFile)] !== state.layoutHash
  : false;
if (state.layoutFile) console.log(`layout             ${!fs.existsSync(state.layoutFile) ? "installed layout is missing; left missing" : layoutChanged ? "installed layout was edited; left untouched" : "regenerate from repo"}`);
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
const createdThemes = [];
const layoutBackup = state.layoutFile ? path.join(backup, `layout-${state.layout}.json`) : null;
const restore = () => {
  for (const { target, saved } of replaced) {
    removeTree(target);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.cpSync(saved, target, { recursive: true });
  }
  for (const file of createdThemes) fs.rmSync(file, { force: true });
  if (layoutBackup && fs.existsSync(layoutBackup)) fs.copyFileSync(layoutBackup, state.layoutFile);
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

  for (const row of themeRows) {
    if (["add", "restore"].includes(row.action)) {
      fs.mkdirSync(path.dirname(row.target), { recursive: true });
      if (fs.existsSync(row.target)) {
        const saved = path.join(backup, "themes", path.basename(row.target));
        fs.mkdirSync(path.dirname(saved), { recursive: true });
        fs.copyFileSync(row.target, saved);
        replaced.push({ target: row.target, saved });
      } else {
        createdThemes.push(row.target);
      }
      fs.copyFileSync(row.source, row.target);
      console.log(`${row.action} theme:${row.id}`);
    } else if (row.action === "update" || row.action.startsWith("replace")) {
      const saved = path.join(backup, "themes", path.basename(row.target));
      fs.mkdirSync(path.dirname(saved), { recursive: true });
      fs.copyFileSync(row.target, saved);
      replaced.push({ target: row.target, saved });
      fs.copyFileSync(row.source, row.target);
      console.log(`updated theme:${row.id}`);
    }
  }

  if (!state.layoutFile) {
    // Themes-only install: nothing to regenerate.
  } else if (!fs.existsSync(state.layoutFile)) {
    console.warn("WARN installed layout is missing; left missing. Reinstall or restore it from backup.");
  } else if (!layoutChanged) {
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

  if (!noCheck && Object.keys(state.mods).length) {
    const results = checkMods(Object.values(state.mods).map((entry) => entry.path), appHome);
    for (const result of results) {
      if (!result.ok) throw new Error(`installed mod failed herdr-app check: ${path.basename(result.dir)}\n${result.output}`);
    }
  }

  const nextThemes = { ...stateThemes };
  for (const row of themeRows) {
    if (!row.source) continue;
    if (["add", "adopt", "restore", "update"].includes(row.action) || row.action.startsWith("replace")) {
      nextThemes[row.id] = {
        installedAs: row.entry?.installedAs ?? row.id,
        path: row.target,
        sourceVersion: manifestThemes[row.id]?.version,
        integrity: { files: 1, sha256: fileHash(row.target) },
        ...(row.action === "adopt" ? { adopted: true } : {}),
      };
    }
  }
  const updatedMods = new Set(rows
    .filter((row) => row.update && (!row.drift || force))
    .map((row) => row.name));
  const nextState = {
    ...state,
    workbenchVersion: VERSION,
    // An edited layout is left untouched; keep its old hash so uninstall still sees the drift.
    layoutHash: state.layoutFile && !layoutChanged && fs.existsSync(state.layoutFile)
      ? hashTree(path.dirname(state.layoutFile)).perFile[path.basename(state.layoutFile)]
      : state.layoutHash ?? null,
    themes: nextThemes,
    mods: Object.fromEntries(Object.entries(state.mods).map(([name, entry]) => [name, updatedMods.has(name) ? {
      ...entry,
      integrity: hashTree(entry.path),
    } : entry])),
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
