#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  GENERATED_FILES,
  MANIFEST_PATH,
  REPO_ROOT,
  VERSION,
  checkMods,
  copyTree,
  fileHash,
  hashTree,
  loadManifest,
  makeTemp,
  readJson,
  relativeLuminance,
  removeTree,
  run,
  validateTheme,
  walkFiles,
} from "../tools/lib/workbench.mjs";

const args = process.argv.slice(2);
const json = args.includes("--json");
const updates = args.includes("--updates");
const rehearse = args.includes("--rehearse");
const failures = [];
const warnings = [];
const report = { version: VERSION, mods: [], themes: [], layout: null, updates: null, rehearsal: null };

function fail(message) {
  failures.push(message);
  if (!json) console.error(`FAIL ${message}`);
}
function warn(message) {
  warnings.push(message);
  if (!json) console.warn(`WARN ${message}`);
}
function ok(message) {
  if (!json) console.log(`ok   ${message}`);
}

const manifest = loadManifest();
if (manifest.workbench?.version !== VERSION) {
  fail(`package.json version ${VERSION} does not match manifest ${manifest.workbench?.version}`);
}
if (Object.keys(manifest.mods).length !== 12) fail(`expected 12 mods, found ${Object.keys(manifest.mods).length}`);

for (const [name, spec] of Object.entries(manifest.mods)) {
  const dir = path.join(REPO_ROOT, "mods", name);
  const entry = { name, ok: true, errors: [] };
  let fileCount = 0;
  if (!fs.existsSync(dir)) {
    entry.ok = false;
    entry.errors.push("mod directory missing");
  } else {
    const actual = hashTree(dir);
    fileCount = actual.files;
    if (actual.files !== spec.integrity?.files || actual.sha256 !== spec.integrity?.sha256) {
      entry.ok = false;
      entry.errors.push(`integrity mismatch (manifest ${spec.integrity?.files} files/${spec.integrity?.sha256}, actual ${actual.files}/${actual.sha256})`);
    }
    const tracked = spawnSync("git", ["-C", REPO_ROOT, "ls-files", "-z", "--", `mods/${name}`], { encoding: "utf8" });
    const checkPaths = tracked.status === 0
      ? tracked.stdout.split("\0").filter(Boolean).map((p) => p.slice(`mods/${name}/`.length))
      : walkFiles(dir);
    for (const rel of checkPaths) {
      if (GENERATED_FILES.has(path.basename(rel)) || rel.startsWith(".cache/") || rel.includes("/.cache/")) {
        entry.errors.push(`generated/cache file must not be committed: ${rel}`);
      }
    }
    if (!fs.existsSync(path.join(dir, "SOURCE.md"))) entry.errors.push("SOURCE.md missing");
    if (!spec.license) entry.errors.push("license missing from manifest");
    if (!spec.copyright) entry.errors.push("copyright missing from manifest");
    if (spec.patch && !fs.existsSync(path.join(REPO_ROOT, spec.patch))) entry.errors.push(`patch missing: ${spec.patch}`);
  }
  if (entry.errors.length) entry.ok = false;
  if (!entry.ok) fail(`${name}: ${entry.errors.join("; ")}`);
  else ok(`${name}: ${fileCount} files, integrity matches`);
  report.mods.push(entry);
}

// Light themes are plain Herdr theme files. Reject unknown fields: Herdr
// 0.1.20 silently drops a theme whose JSON has an extra name/title key.
const themeSpecs = Object.entries(manifest.themes ?? {});
if (themeSpecs.length !== 3) fail(`expected 3 themes, found ${themeSpecs.length}`);
for (const [id, spec] of themeSpecs) {
  const entry = { id, ok: true, errors: [] };
  const file = path.join(REPO_ROOT, spec.file ?? "");
  if (!file.endsWith(`${id}.json`)) entry.errors.push(`file must be themes/${id}.json`);
  if (!fs.existsSync(file)) entry.errors.push("theme file missing");
  else {
    const theme = readJson(file);
    entry.errors.push(...validateTheme(theme));
    if (theme && relativeLuminance(theme.background) !== null && relativeLuminance(theme.background) < 0.5)
      entry.errors.push("background is not a light color");
    const actual = { files: 1, sha256: fileHash(file) };
    if (actual.sha256 !== spec.integrity?.sha256) entry.errors.push(`integrity mismatch (manifest ${spec.integrity?.sha256}, actual ${actual.sha256})`);
    entry.sha256 = actual.sha256;
  }
  if (spec.appearance !== "light") entry.errors.push("appearance must be light");
  if (!spec.license) entry.errors.push("license missing from manifest");
  if (entry.errors.length) {
    entry.ok = false;
    fail(`theme:${id}: ${entry.errors.join("; ")}`);
  } else ok(`theme:${id}: valid light theme, integrity matches`);
  report.themes.push(entry);
}

// The layout must not reference unknown mods, and every mod must be installed
// by the workbench even when it only contributes a palette command.
const layoutFile = path.join(REPO_ROOT, manifest.layout.file);
const layout = readJson(layoutFile);
if (!layout || typeof layout !== "object" || Array.isArray(layout)) {
  fail(`layout is missing or invalid JSON: ${manifest.layout.file}`);
}
const layoutMods = new Set();
const visit = (value) => {
  if (Array.isArray(value)) return value.forEach(visit);
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (key === "mod" && typeof child === "string") layoutMods.add(child);
      else if (key === "terminal_image_viewer" && typeof child === "string") layoutMods.add(child);
      else if (key === "link_handlers" && Array.isArray(child)) {
        for (const entry of child) if (typeof entry === "string") layoutMods.add(entry);
      } else visit(child);
    }
  }
};
visit(layout);
const nativeMods = new Set(["sheet-side", "sheet-pane"]);
for (const name of layoutMods) {
  if (!manifest.mods[name] && !nativeMods.has(name)) fail(`layout references unknown mod: ${name}`);
}
for (const name of Object.keys(manifest.mods)) {
  if (!fs.existsSync(path.join(REPO_ROOT, "mods", name, "mod.json"))) fail(`${name}: mod.json missing`);
}
report.layout = { file: manifest.layout.file, referencedMods: [...layoutMods].sort() };
ok(`layout: ${layoutMods.size} referenced mods, all known (native sheet-side/sheet-pane allowed)`);

const keys = readJson(path.join(REPO_ROOT, manifest.layout.keys));
if (!keys || typeof keys !== "object" || Array.isArray(keys)) {
  fail(`keys file is missing or invalid JSON: ${manifest.layout.keys}`);
}
for (const [section, bindings] of Object.entries(keys ?? {})) {
  if (!section.startsWith("layout:")) continue;
  for (const [key, command] of Object.entries(bindings)) {
    const owner = String(command).split(".")[0];
    if (!manifest.mods[owner]) fail(`keys ${section} ${key} points at unknown mod ${owner}`);
  }
}
ok(`keys: ${Object.keys(keys ?? {}).length} layout section(s) checked`);

const recipePath = path.join(REPO_ROOT, "RECIPE.md");
if (!fs.existsSync(recipePath)) {
  fail("RECIPE.md is missing");
} else {
  const recipe = fs.readFileSync(recipePath, "utf8");
  const missingFromRecipe = Object.keys(manifest.mods).filter((name) => !recipe.includes(`\`${name}\``));
  if (missingFromRecipe.length) {
    fail(`RECIPE.md is missing mod(s): ${missingFromRecipe.join(", ")}`);
  } else {
    ok(`RECIPE.md references all ${Object.keys(manifest.mods).length} mods`);
  }
}

for (const file of [
  "LICENSE",
  "NOTICE",
  "THIRD_PARTY_NOTICES.md",
  "third_party/munza-herdr-mods/LICENSE",
  "third_party/munza-herdr-mods/NOTICE",
  "third_party/munza-herdr-mods/LICENSE-lucide.txt",
  "third_party/JinJieBeWater-herdr-t3-inbox/LICENSE",
  "third_party/rabeeh-ta-herdr-git-graph/LICENSE",
  "third_party/rabeeh-ta-herdr-git-graph/LICENSE-lucide.txt",
  "third_party/herdr/LICENSE",
]) {
  if (!fs.existsSync(path.join(REPO_ROOT, file))) fail(`required notice/license missing: ${file}`);
}
if (!failures.length) ok("license and notice files present");

if (updates) {
  report.updates = {};
  const lock = readJson(path.join(REPO_ROOT, "maintenance", "upstream-lock.json"));
  for (const [repo, spec] of Object.entries(lock.repos ?? {})) {
    if (!spec.commit) continue;
    const result = spawnSync("git", ["ls-remote", `https://github.com/${repo}.git`, "HEAD"], { encoding: "utf8", timeout: 30000 });
    if (result.error || result.status !== 0) {
      report.updates[repo] = { available: false, reason: (result.error?.message || result.stderr || "network error").trim() };
      warn(`${repo}: update check unavailable`);
      continue;
    }
    const head = result.stdout.trim().split(/\s+/)[0];
    const current = spec.commit;
    report.updates[repo] = { head, pinned: current, upToDate: head === current };
    if (head === current) ok(`${repo}: pinned commit is HEAD`);
    else warn(`${repo}: HEAD ${head.slice(0, 12)} differs from pinned ${current.slice(0, 12)}`);
  }
}

if (rehearse) {
  if (spawnSync("herdr-app", ["--version"], { encoding: "utf8" }).status !== 0) {
    fail("herdr-app not found; cannot run --rehearse");
  } else {
    const temp = makeTemp("herdr-workbench-check-");
    try {
      const dirs = [];
      for (const name of Object.keys(manifest.mods)) {
        const dest = path.join(temp, "mods", name);
        copyTree(path.join(REPO_ROOT, "mods", name), dest);
        dirs.push(dest);
      }
      const results = checkMods(dirs, temp);
      report.rehearsal = results.map((r) => ({ mod: path.basename(r.dir), ok: r.ok }));
      for (const result of results) {
        if (!result.ok) fail(`herdr-app check failed for ${path.basename(result.dir)}\n${result.output}`);
        else ok(`herdr-app check: ${path.basename(result.dir)}`);
      }
    } finally {
      removeTree(temp);
    }
  }
}

if (json) console.log(JSON.stringify({ ok: failures.length === 0, failures, warnings, ...report }, null, 2));
else console.log(failures.length ? `\n${failures.length} failure(s)` : "\nall checks passed");
process.exit(failures.length ? 1 : 0);
