#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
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
  mergeKeys,
  readJson,
  removeTree,
  resolveAppHome,
  rewriteKeyCommands,
  rewriteLayout,
  rewriteModNames,
  statePath,
  themeEntries,
  themeTarget,
  uniqueModName,
  validateTheme,
  versionAtLeast,
  writeJson,
} from "./lib/workbench.mjs";

function usage() {
  console.log(`Usage: node tools/install.mjs [options]

  --app-home DIR       Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
  --layout-name NAME   Install the layout as NAME (default: workbench)
  --themes-only        Install the light themes without the layout or mods
  --no-themes          Do not install the light themes
  --dry-run            Print the plan, write nothing
  --on-conflict MODE   abort (default) or rename conflicting mods/themes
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
const themesOnly = has("--themes-only");
const noThemes = has("--no-themes");
if (themesOnly && noThemes) throw new Error("--themes-only and --no-themes cannot be combined");
const onConflict = value("--on-conflict", "abort");
if (!["abort", "rename"].includes(onConflict)) throw new Error("--on-conflict must be abort or rename");
const layoutName = value("--layout-name", "workbench");
if (!/^[a-z0-9][a-z0-9._-]*$/i.test(layoutName)) throw new Error("--layout-name must be a simple file name");
const appHome = resolveAppHome(value("--app-home", undefined));

const manifest = loadManifest();
const layout = themesOnly ? null : readJson(path.join(REPO_ROOT, manifest.layout.file));
if (!themesOnly && !layout) throw new Error(`cannot read layout: ${path.join(REPO_ROOT, manifest.layout.file)}`);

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
const state = fs.existsSync(stateFile) ? readJson(stateFile) : null;
if (fs.existsSync(stateFile) && !state) throw new Error(`install state is not valid JSON: ${stateFile}`);
const workbenchInstalled = Boolean(state && (state.layout || Object.keys(state.mods ?? {}).length));
if (workbenchInstalled && !themesOnly) {
  throw new Error(`a workbench install is already recorded for this config: ${stateFile}. Use tools/update.mjs, or uninstall first.`);
}
if (noThemes && !themesOnly && Object.keys(state?.themes ?? {}).length) {
  throw new Error("this config already owns installed themes; use tools/uninstall.mjs for them first, or install without --no-themes");
}

const layoutTarget = themesOnly ? null : path.join(appHome, "layouts", `${layoutName}.json`);
if (layoutTarget && fs.existsSync(layoutTarget)) {
  throw new Error(`layout already exists and will not be overwritten: ${layoutTarget}. Choose --layout-name.`);
}

const taken = new Set(Object.keys(manifest.mods));
const modsDir = path.join(appHome, "mods");
if (fs.existsSync(modsDir)) {
  for (const entry of fs.readdirSync(modsDir, { withFileTypes: true })) {
    taken.add(entry.name);
  }
}
const renameMap = {};
const targets = [];
if (!themesOnly) {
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
}

const keysFile = path.join(appHome, "keys.json");
let keys = {};
let keysAction = "add";
if (!themesOnly && !skipKeys) {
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

// Themes are ordinary files next to the user's own themes. A recorded theme is
// never replaced unless its installed bytes still match what we wrote; an
// unrecorded collision aborts unless --on-conflict rename was requested.
const themeActions = [];
if (!noThemes) {
  const recordedThemes = state?.themes ?? {};
  const takenThemes = new Set([
    ...Object.keys(manifest.themes ?? {}),
    ...Object.values(recordedThemes).map((entry) => entry.installedAs).filter(Boolean),
  ]);
  const themesDir = path.join(appHome, "themes");
  if (fs.existsSync(themesDir)) {
    for (const entry of fs.readdirSync(themesDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".json")) takenThemes.add(entry.name.slice(0, -5));
    }
  }
  for (const theme of themeEntries(manifest)) {
    const errors = validateTheme(readJson(theme.source));
    if (errors.length) throw new Error(`invalid theme ${theme.id}: ${errors.join("; ")}`);
    const recorded = recordedThemes[theme.id];
    let target = recorded?.path ?? themeTarget(appHome, theme.id);
    let installedAs = recorded?.installedAs ?? theme.id;
    if (!fs.existsSync(target)) {
      themeActions.push({ ...theme, action: recorded ? "restore" : "install", target, installedAs });
      continue;
    }
    const current = fileHash(target);
    if (recorded) {
      if (current !== recorded.integrity?.sha256) {
        themeActions.push({ ...theme, action: "keep-edited", target, installedAs });
      } else if (current === fileHash(theme.source)) {
        themeActions.push({ ...theme, action: "unchanged", target, installedAs });
      } else {
        themeActions.push({ ...theme, action: "update-available", target, installedAs });
      }
      continue;
    }
    if (current === fileHash(theme.source)) {
      themeActions.push({ ...theme, action: "adopt", target, installedAs, adopted: true });
      continue;
    }
    if (onConflict === "abort") {
      throw new Error(`theme already exists and will not be overwritten: ${target}. Choose --on-conflict rename.`);
    }
    installedAs = uniqueModName(theme.id, takenThemes);
    target = themeTarget(appHome, installedAs);
    if (fs.existsSync(target)) throw new Error(`theme rename target already exists: ${target}`);
    themeActions.push({ ...theme, action: "install", target, installedAs });
  }
}

const installedMods = targets.map((t) => ({ ...t, source: path.join(REPO_ROOT, "mods", t.name) }));
const plan = [];
plan.push(`Herdr: ${appVersion}`);
plan.push(`Config: ${appHome}`);
if (themesOnly) plan.push("Mode: themes only (no layout, mods or keys)");
else plan.push(`Layout: ${layoutTarget}`);
for (const t of installedMods) plan.push(`Mod: ${t.name} -> ${t.target}${t.renamed ? ` (renamed from ${t.name})` : ""}`);
for (const t of themeActions) {
  const where = `Theme: ${t.id} -> ${t.target}${t.installedAs !== t.id ? ` (renamed from ${t.id})` : ""}`;
  plan.push(`${where} (${t.action})`);
}
if (!themesOnly) {
  plan.push(`Keys: ${skipKeys ? "skipped" : keysAction === "skip-existing-section" ? `layout:${layoutName} already exists; left untouched` : `add layout:${layoutName} to ${keysFile}`}`);
  plan.push(`Branch PR helper: ${noBuild ? "not built" : "build when Go is available"}`);
  plan.push(`herdr-app check: ${noCheck ? "skipped" : "rehearse before writing, then verify the install"}`);
}
console.log(plan.join("\n"));

if (dryRun) {
  console.log("\nDry run: nothing was written.");
  process.exit(0);
}

// Stage every mod, including renames, and check it before touching the live
// config. A failed check leaves the existing configuration untouched.
const staging = themesOnly ? null : makeTemp("herdr-workbench-install-");
const now = new Date().toISOString();
let branchPr = themesOnly ? state?.branchPr ?? null : { ok: false, reason: "not installed" };
try {
  if (!themesOnly) {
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
    writeJson(layoutTarget, rewriteLayout(layout, renameMap));
    if (!skipKeys && keysAction === "add") writeJson(keysFile, keys);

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
  }

  if (themeActions.length) fs.mkdirSync(path.join(appHome, "themes"), { recursive: true });
  for (const t of themeActions) {
    if (["install", "restore"].includes(t.action)) fs.copyFileSync(t.source, t.target);
    if (t.action === "keep-edited") console.warn(`WARN theme ${t.id} was edited after install; kept ${t.target}`);
    if (t.action === "update-available") console.warn(`WARN theme ${t.id} has a newer repository copy; kept ${t.target}. Use tools/update.mjs.`);
  }

  const nextThemes = { ...(state?.themes ?? {}) };
  for (const t of themeActions) {
    if (["install", "restore", "adopt"].includes(t.action)) {
      nextThemes[t.id] = {
        installedAs: t.installedAs,
        path: t.target,
        sourceVersion: t.spec.version,
        integrity: { files: 1, sha256: fileHash(t.target) },
        ...(t.adopted ? { adopted: true } : {}),
      };
    }
  }

  const layoutHash = themesOnly
    ? state?.layoutHash ?? null
    : hashTree(path.dirname(layoutTarget)).perFile[path.basename(layoutTarget)];
  const record = {
    schema: 1,
    workbenchVersion: themesOnly && workbenchInstalled ? state.workbenchVersion ?? VERSION : VERSION,
    herdrVersion: appVersion,
    appHome,
    layout: themesOnly ? state?.layout ?? null : layoutName,
    layoutFile: themesOnly ? state?.layoutFile ?? null : layoutTarget,
    layoutHash,
    keysSection: themesOnly ? state?.keysSection ?? null : skipKeys ? null : `layout:${layoutName}`,
    keysEntry: themesOnly ? state?.keysEntry ?? null : skipKeys || keysAction !== "add" ? null : keys[`layout:${layoutName}`],
    mods: themesOnly ? state?.mods ?? {} : Object.fromEntries(targets.map((t) => [t.name, {
      installedAs: path.basename(t.target),
      path: t.target,
      integrity: hashTree(t.target),
    }])),
    themes: nextThemes,
    themesOptOut: themesOnly ? false : noThemes,
    branchPr,
    installedAt: state?.installedAt ?? now,
    ...(state ? { updatedAt: now } : {}),
  };
  const themeChanged = themeActions.some((t) => ["install", "restore", "adopt"].includes(t.action));
  if (!themesOnly || themeChanged || !state) writeJson(stateFile, record);

  const themeCount = Object.keys(manifest.themes ?? {}).length;
  if (themesOnly) {
    console.log(`\n${themeChanged ? "Installed" : "Kept"} ${themeCount} themes (no layout, mods or current theme changed).`);
  } else {
    console.log(`\nInstalled ${Object.keys(manifest.mods).length} mods, ${noThemes ? "no themes" : `${themeCount} themes`} and layout "${layoutName}".`);
    if (keysAction === "skip-existing-section") console.log(`Existing layout:${layoutName} keys were left untouched.`);
    if (!skipKeys && keysAction === "add") console.log(`Added layout:${layoutName} keys to ${keysFile}. Restart Herdr if they do not appear.`);
  }
  console.log(`State: ${stateFile}`);
  if (!themesOnly) console.log(`Open Herdr and choose the "${layoutName}" layout.`);
  if (themeActions.length) console.log(`Themes are in ${path.join(appHome, "themes")}; Workbench did not switch the current theme.`);
} finally {
  if (staging) removeTree(staging);
}
