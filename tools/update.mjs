#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  REPO_ROOT,
  VERSION,
  buildBranchPr,
  checkMods,
  copyEntry,
  entryExists,
  fileHash,
  hashTree,
  isRealDirectory,
  isRegularFile,
  loadManifest,
  makeTemp,
  readJson,
  removeTree,
  resolveAppHome,
  rewriteLayout,
  stageMod,
  stateDir,
  statePath,
  themeTarget,
  uniqueModName,
  writeJson,
} from "./lib/workbench.mjs";

function usage() {
  console.log(`Usage: node tools/update.mjs [options]

  --app-home DIR       Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
  --dry-run            Show what would change (default)
  --apply              Back up, update and verify the installation
  --force              Update mods/themes whose installed files were edited
  --on-conflict MODE   abort (default) or rename newly added colliding mods
  --no-check           Skip herdr-app check
  --no-build           Do not rebuild the Branch PR helper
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
const onConflict = value("--on-conflict", "abort");
if (!["abort", "rename"].includes(onConflict)) throw new Error("--on-conflict must be abort or rename");
const appHome = resolveAppHome(value("--app-home", undefined));
const stateFile = statePath(appHome);
if (!fs.existsSync(stateFile)) throw new Error(`no install state for ${appHome}; install first`);
const state = readJson(stateFile);
if (!state) throw new Error(`install state is not valid JSON: ${stateFile}`);
const manifest = loadManifest();

const isFullWorkbench = Boolean(state.layout || Object.keys(state.mods ?? {}).length);
const renameMap = {};
for (const [name, entry] of Object.entries(state.mods ?? {})) {
  if (entry.installedAs && entry.installedAs !== name) renameMap[name] = entry.installedAs;
}

const taken = new Set([
  ...Object.keys(manifest.mods),
  ...Object.values(state.mods ?? {}).map((entry) => entry.installedAs).filter(Boolean),
]);
const modsDir = path.join(appHome, "mods");
if (fs.existsSync(modsDir)) {
  for (const entry of fs.readdirSync(modsDir, { withFileTypes: true })) {
    taken.add(entry.name);
  }
}

const addedMods = [];
if (isFullWorkbench) {
  for (const name of Object.keys(manifest.mods)) {
    if (state.mods?.[name]) continue;
    const target = path.join(appHome, "mods", name);
    if (!entryExists(target)) {
      addedMods.push({ name, target, installedAs: name });
      continue;
    }
    if (onConflict === "abort") {
      throw new Error(`new mod already exists and will not be overwritten: ${target}. Choose --on-conflict rename.`);
    }
    const renamed = uniqueModName(name, taken);
    renameMap[name] = renamed;
    addedMods.push({ name, target: path.join(appHome, "mods", renamed), installedAs: renamed });
  }
}

const compareStaging = makeTemp("herdr-workbench-update-stage-");
try {
  const rows = [];
  let changed = false;
  for (const [name, entry] of Object.entries(state.mods ?? {})) {
    const installed = entry.path;
    const installedAs = entry.installedAs ?? path.basename(installed);
    const source = path.join(REPO_ROOT, "mods", name);
    if (!fs.existsSync(source)) {
      rows.push({ name, action: "skip (source mod missing)", update: false, drift: false, missingSource: true });
      continue;
    }
    const stagedDir = path.join(compareStaging, "mods", installedAs);
    const hasInstalled = entryExists(installed);
    const isDir = isRealDirectory(installed);
    const existingManifest = isDir ? readJson(path.join(installed, "mod.json")) : null;
    stageMod(source, stagedDir, renameMap, existingManifest);
    if (!hasInstalled) {
      rows.push({ name, action: "restore", update: true, drift: false, missingInstalled: true, stagedDir });
      changed = true;
      continue;
    }
    if (!isDir) {
      rows.push({
        name,
        action: force ? "replace (edited; --force)" : "skip (installed entry altered)",
        update: true,
        drift: true,
        stagedDir,
      });
      if (force) changed = true;
      continue;
    }
    const current = hashTree(installed);
    const wanted = hashTree(stagedDir);
    const drift = current.sha256 !== entry.integrity?.sha256;
    const update = current.sha256 !== wanted.sha256;
    if (drift) rows.push({ name, action: force ? "replace (edited; --force)" : "skip (installed files edited)", update, drift, stagedDir });
    else if (update) rows.push({ name, action: "update", update, drift, stagedDir });
    else rows.push({ name, action: "unchanged", update, drift, stagedDir });
    if (update && (!drift || force)) changed = true;
  }
  for (const item of addedMods) {
    const stagedDir = path.join(compareStaging, "mods", item.installedAs);
    stageMod(path.join(REPO_ROOT, "mods", item.name), stagedDir, renameMap);
    item.stagedDir = stagedDir;
    changed = true;
  }

  for (const row of rows) console.log(`${row.name.padEnd(18)} ${row.action}`);
  for (const item of addedMods) {
    console.log(`${item.name.padEnd(18)} add -> ${item.target}${item.installedAs !== item.name ? ` (renamed from ${item.name})` : ""}`);
  }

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
      if (!entryExists(target)) {
        themeRows.push({ id, action: "add", target, source, entry: null });
        changed = true;
      } else if (fs.existsSync(target) && fs.statSync(target).isFile() && fileHash(target) === fileHash(source)) {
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
    if (!entryExists(target)) {
      themeRows.push({ id, action: "restore", target, source, entry });
      changed = true;
      continue;
    }
    if (entry.adopted && !force) {
      themeRows.push({ id, action: "skip (adopted user theme left untouched)", target, source, entry });
      continue;
    }
    const isFile = isRegularFile(target);
    const drift = !isFile || fileHash(target) !== entry.integrity?.sha256;
    const update = !isFile || fileHash(target) !== fileHash(source);
    if (drift && !force) themeRows.push({ id, action: "skip (installed theme edited)", target, source, entry, drift, update });
    else if (update) {
      themeRows.push({ id, action: drift ? "replace (edited; --force)" : "update", target, source, entry, drift, update });
      changed = true;
    } else themeRows.push({ id, action: "unchanged", target, source, entry, drift, update });
  }
  for (const row of themeRows) console.log(`${`theme:${row.id}`.padEnd(18)} ${row.action}`);

  const layoutPresent = state.layoutFile ? entryExists(state.layoutFile) : false;
  const layoutRegular = state.layoutFile ? isRegularFile(state.layoutFile) : false;
  const layoutChanged = layoutPresent && (!layoutRegular || (state.layoutHash ? fileHash(state.layoutFile) !== state.layoutHash : false));
  if (state.layoutFile) console.log(`layout             ${!layoutPresent ? "installed layout is missing; left missing" : layoutChanged ? "installed layout was edited; left untouched" : "regenerate from repo"}`);
  console.log(`state              ${stateFile}`);
  console.log(`workbench          ${state.workbenchVersion} -> ${VERSION}`);

  if (!apply) {
    console.log("\nDry run: nothing was written. Re-run with --apply to update.");
  } else {
    const hasMods = Object.keys(state.mods ?? {}).length > 0 || addedMods.length > 0;
    if (!noCheck && hasMods) {
      const appCheck = spawnSync("herdr-app", ["--version"], { encoding: "utf8" });
      if (appCheck.status !== 0 || !appCheck.stdout?.trim()) {
        throw new Error("herdr-app was not found on PATH. Install Herdr App 0.1.20 or newer, or pass --no-check.");
      }
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backup = path.join(stateDir(), "backups", `${stamp}-${state.workbenchVersion}-to-${VERSION}`);
    fs.mkdirSync(backup, { recursive: true });
    writeJson(path.join(backup, "state.json"), state);

    const replaced = [];
    const createdMods = [];
    const createdThemes = [];
    const layoutBackup = state.layoutFile ? path.join(backup, `layout-${state.layout}.json`) : null;
    const restore = () => {
      for (const { target, saved } of replaced) {
        removeTree(target);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        copyEntry(saved, target);
      }
      for (const dir of createdMods) removeTree(dir);
      for (const file of createdThemes) fs.rmSync(file, { force: true });
      if (layoutBackup && fs.existsSync(layoutBackup)) fs.copyFileSync(layoutBackup, state.layoutFile);
    };

    try {
      for (const row of rows) {
        if (!row.update || (row.drift && !force)) continue;
        const entry = state.mods[row.name];
        const target = entry.path;
        if (!row.missingInstalled) {
          const saved = path.join(backup, "mods", path.basename(target));
          fs.mkdirSync(path.dirname(saved), { recursive: true });
          copyEntry(target, saved);
          replaced.push({ target, saved });
        } else {
          createdMods.push(target);
        }
        removeTree(target);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.cpSync(row.stagedDir, target, { recursive: true });
        console.log(`${row.missingInstalled ? "restored" : "updated"} ${row.name}`);
      }

      for (const item of addedMods) {
        createdMods.push(item.target);
        fs.mkdirSync(path.dirname(item.target), { recursive: true });
        fs.cpSync(item.stagedDir, item.target, { recursive: true });
        console.log(`added ${item.name}${item.installedAs !== item.name ? ` as ${item.installedAs}` : ""}`);
      }

      for (const row of themeRows) {
        if (["add", "restore"].includes(row.action)) {
          fs.mkdirSync(path.dirname(row.target), { recursive: true });
          if (entryExists(row.target)) {
            const saved = path.join(backup, "themes", path.basename(row.target));
            fs.mkdirSync(path.dirname(saved), { recursive: true });
            copyEntry(row.target, saved);
            replaced.push({ target: row.target, saved });
            fs.rmSync(row.target, { force: true });
          } else {
            createdThemes.push(row.target);
          }
          fs.copyFileSync(row.source, row.target);
          console.log(`${row.action} theme:${row.id}`);
        } else if (row.action === "update" || row.action.startsWith("replace")) {
          const saved = path.join(backup, "themes", path.basename(row.target));
          fs.mkdirSync(path.dirname(saved), { recursive: true });
          copyEntry(row.target, saved);
          replaced.push({ target: row.target, saved });
          fs.rmSync(row.target, { force: true });
          fs.copyFileSync(row.source, row.target);
          console.log(`updated theme:${row.id}`);
        }
      }

      if (!state.layoutFile) {
        // Themes-only install: nothing to regenerate.
      } else if (!layoutPresent) {
        console.warn("WARN installed layout is missing; left missing. Reinstall or restore it from backup.");
      } else if (!layoutChanged) {
        fs.copyFileSync(state.layoutFile, layoutBackup);
        writeJson(state.layoutFile, rewriteLayout(readJson(path.join(REPO_ROOT, manifest.layout.file)), renameMap));
        console.log(`updated layout ${state.layout}`);
      }

      let nextBranchPr = state.branchPr ?? null;
      const bpAdded = addedMods.find((item) => item.name === "branch-pr");
      const bpExisting = state.mods?.["branch-pr"];
      const bpRow = rows.find((r) => r.name === "branch-pr");
      const bpSkipped = Boolean(bpRow && (bpRow.missingSource || (bpRow.drift && !force)));
      const bpTarget = bpAdded?.target ?? bpExisting?.path;
      if (bpTarget && isRealDirectory(bpTarget)) {
        const binName = process.platform === "win32" ? "herdr-pr.exe" : "herdr-pr";
        const binPath = path.join(bpTarget, "bin", binName);
        const savedBin = path.join(backup, "mods", path.basename(bpTarget), "bin");
        const bpUpdated = Boolean(bpAdded) || Boolean(bpRow && bpRow.update && (!bpRow.drift || force));
        const binMissing = !fs.existsSync(binPath);
        if (noBuild) {
          if (bpUpdated && binMissing && fs.existsSync(savedBin)) {
            fs.cpSync(savedBin, path.join(bpTarget, "bin"), { recursive: true });
          }
          nextBranchPr = fs.existsSync(binPath)
            ? { ok: true, path: binPath }
            : bpSkipped
              ? state.branchPr ?? null
              : { ok: false, reason: "not built" };
        } else if (!bpSkipped && (bpUpdated || binMissing)) {
          if (!bpAdded && !replaced.some((r) => r.target === bpTarget) && !createdMods.includes(bpTarget)) {
            const saved = path.join(backup, "mods", path.basename(bpTarget));
            fs.mkdirSync(path.dirname(saved), { recursive: true });
            fs.cpSync(bpTarget, saved, { recursive: true });
            replaced.push({ target: bpTarget, saved });
          }
          const result = buildBranchPr(bpTarget);
          if (!result.ok && binMissing && fs.existsSync(path.join(savedBin, binName))) {
            fs.cpSync(savedBin, path.join(bpTarget, "bin"), { recursive: true });
            nextBranchPr = { ok: true, path: binPath, preserved: true, buildWarning: result.reason };
            console.warn(`WARN Branch PR helper was not rebuilt (${result.reason}); kept existing helper.`);
          } else {
            nextBranchPr = result;
            if (!result.ok) console.warn(`WARN Branch PR helper was not rebuilt: ${result.reason}`);
            else console.log(`rebuilt Branch PR helper: ${result.path}`);
          }
        }
      }

      const skippedNames = new Set(
        rows.filter((row) => row.missingSource || (row.drift && !force)).map((row) => row.name),
      );
      const nextModEntries = [
        ...Object.entries(state.mods ?? {}),
        ...addedMods.map((item) => [item.name, { installedAs: item.installedAs, path: item.target, integrity: null }]),
      ];
      if (!noCheck && nextModEntries.length) {
        const checkPaths = nextModEntries
          .filter(([name, entry]) => !skippedNames.has(name) && isRealDirectory(entry.path))
          .map(([, entry]) => entry.path);
        const results = checkMods(checkPaths, appHome);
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
      const nextMods = Object.fromEntries(Object.entries(state.mods ?? {}).map(([name, entry]) => [name, updatedMods.has(name) ? {
        ...entry,
        integrity: hashTree(entry.path),
      } : entry]));
      for (const item of addedMods) {
        nextMods[item.name] = {
          installedAs: item.installedAs,
          path: item.target,
          integrity: hashTree(item.target),
        };
      }
      const nextState = {
        ...state,
        workbenchVersion: VERSION,
        // An edited layout is left untouched; keep its old hash so uninstall still sees the drift.
        layoutHash: state.layoutFile && !layoutChanged && fs.existsSync(state.layoutFile)
          ? fileHash(state.layoutFile)
          : state.layoutHash ?? null,
        themes: nextThemes,
        mods: nextMods,
        branchPr: nextBranchPr,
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
  }
} finally {
  removeTree(compareStaging);
}
