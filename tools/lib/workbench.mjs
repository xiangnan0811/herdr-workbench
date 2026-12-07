import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const MANIFEST_PATH = path.join(REPO_ROOT, "maintenance", "mods-manifest.json");
export const GENERATED_FILES = new Set(["gpui-kit.d.ts", "jsconfig.json", "herdr-pr", "herdr-pr.exe"]);
export const VERSION = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8")).version;

export function readJson(file, fallback = undefined) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function fileHash(file) {
  return sha256(fs.readFileSync(file));
}

export function entryExists(target) {
  try {
    fs.lstatSync(target);
    return true;
  } catch {
    return false;
  }
}

export function isRegularFile(target) {
  try {
    return fs.lstatSync(target).isFile();
  } catch {
    return false;
  }
}

export function isRealDirectory(target) {
  try {
    return fs.lstatSync(target).isDirectory();
  } catch {
    return false;
  }
}

export function copyEntry(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const st = fs.lstatSync(src);
  if (st.isSymbolicLink()) {
    fs.symlinkSync(fs.readlinkSync(src), dest);
  } else {
    fs.cpSync(src, dest, { recursive: true, verbatimSymlinks: true });
  }
}

export function walkFiles(dir, rel = "") {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, nextRel));
    else if (entry.isFile()) out.push(nextRel);
  }
  return out;
}

/** Hash a mod tree the same way maintenance/check-mods.mjs does. */
export function hashTree(dir) {
  const files = walkFiles(dir)
    .sort()
    .filter((rel) => !GENERATED_FILES.has(path.basename(rel)) && !rel.startsWith(".cache/") && !rel.includes("/.cache/"));
  const digest = crypto.createHash("sha256");
  const perFile = {};
  for (const rel of files) {
    const hash = fileHash(path.join(dir, rel));
    perFile[rel] = hash;
    digest.update(`${hash}  ./${rel}\n`);
  }
  return { files: files.length, sha256: digest.digest("hex"), perFile };
}

export function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const rel of walkFiles(src)) {
    const target = path.join(dest, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(src, rel), target);
  }
}

export function deepMerge(base, override) {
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

export function stageMod(src, dest, renameMap = {}, existingManifest = null) {
  copyTree(src, dest);
  if (Object.keys(renameMap).length) {
    for (const rel of walkFiles(dest)) {
      const file = path.join(dest, rel);
      const buffer = fs.readFileSync(file);
      if (buffer.includes(0)) continue;
      const text = buffer.toString("utf8");
      const next = rewriteModNames(text, renameMap);
      if (next !== text) fs.writeFileSync(file, next, "utf8");
    }
  }
  if (existingManifest?.settings) {
    const manifestFile = path.join(dest, "mod.json");
    const newManifest = readJson(manifestFile);
    if (newManifest) {
      newManifest.settings = deepMerge(newManifest.settings ?? {}, existingManifest.settings);
      writeJson(manifestFile, newManifest);
    }
  }
}

export function removeTree(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

export function isTextFile(file) {
  const buffer = fs.readFileSync(file);
  const sample = buffer.subarray(0, Math.min(buffer.length, 8000));
  return !sample.includes(0);
}

export function makeTemp(prefix) {
  const preferred = os.tmpdir();
  const base = fs.existsSync(preferred) ? preferred : "/tmp";
  return fs.mkdtempSync(path.join(base, prefix));
}

export function resolveAppHome(explicit) {
  return path.resolve(explicit || process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app"));
}

export function stateDir() {
  const base = process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state");
  return path.join(base, "herdr-workbench");
}

export function statePath(appHome) {
  return path.join(stateDir(), `install-${sha256(path.resolve(appHome)).slice(0, 12)}.json`);
}

export function loadManifest() {
  const manifest = readJson(MANIFEST_PATH);
  if (!manifest?.mods) throw new Error(`missing or invalid manifest: ${MANIFEST_PATH}`);
  return manifest;
}

export function modNames(manifest = loadManifest()) {
  return Object.keys(manifest.mods);
}

// Herdr 0.1.20 rejects a theme file with an unrecognised top-level field, so
// `name`/`title` cannot be used for display names: the file stem is the label.
export const THEME_COLOR_KEYS = [
  "chrome", "canvas", "surface", "popover", "raised", "hover", "selected",
  "border", "input", "muted", "dim", "accent", "solid", "working",
  "blocked", "done", "idle", "unknown", "accent_foreground", "solid_foreground",
];
const THEME_HEX = /^#[0-9a-f]{6}$/i;

/** Structural checks shared by the installer and maintenance/check-mods.mjs. */
export function validateTheme(theme) {
  const errors = [];
  const allowed = new Set(["background", "foreground", "selection", "cursor", "ansi", "colors"]);
  if (!theme || typeof theme !== "object" || Array.isArray(theme)) return ["theme must be a JSON object"];
  for (const key of Object.keys(theme)) {
    if (!allowed.has(key)) errors.push(`unknown top-level field: ${key}`);
  }
  for (const key of ["background", "foreground", "selection"]) {
    if (!THEME_HEX.test(theme[key] ?? "")) errors.push(`${key} must be #rrggbb`);
  }
  if (theme.cursor !== undefined && !THEME_HEX.test(theme.cursor)) errors.push("cursor must be #rrggbb");
  if (!Array.isArray(theme.ansi) || theme.ansi.length !== 16) errors.push("ansi must contain 16 colors");
  else theme.ansi.forEach((color, i) => { if (!THEME_HEX.test(color ?? "")) errors.push(`ansi[${i}] must be #rrggbb`); });
  if (theme.colors !== undefined) {
    if (!theme.colors || typeof theme.colors !== "object" || Array.isArray(theme.colors)) errors.push("colors must be an object");
    else for (const [key, color] of Object.entries(theme.colors)) {
      if (!THEME_COLOR_KEYS.includes(key)) errors.push(`unknown colors.${key}`);
      if (!THEME_HEX.test(color ?? "")) errors.push(`colors.${key} must be #rrggbb`);
    }
  }
  return errors;
}

/** `[id, spec]` for every theme in the manifest, with its source file. */
export function themeEntries(manifest = loadManifest()) {
  return Object.entries(manifest.themes ?? {}).map(([id, spec]) => ({
    id, spec, source: path.join(REPO_ROOT, spec.file), file: `${id}.json`,
  }));
}

export function themeTarget(appHome, id) {
  return path.join(appHome, "themes", `${id}.json`);
}

export function relativeLuminance(hex) {
  const digits = String(hex ?? "").replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(digits)) return null;
  const lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(digits.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function commandAvailable(command) {
  const result = spawnSync(command, ["--version"], { encoding: "utf8", timeout: 10000 });
  return !result.error && result.status === 0;
}

export function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: "utf8", timeout: 120000, ...options });
}

export function parseVersion(text) {
  const match = String(text ?? "").match(/(\d+)\.(\d+)\.(\d+)/);
  return match ? match.slice(1).map(Number) : null;
}

export function versionAtLeast(actual, minimum) {
  const a = parseVersion(actual);
  const b = parseVersion(minimum);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
}

export function installedMods(manifest = loadManifest()) {
  return Object.entries(manifest.mods).map(([name, spec]) => ({ name, spec }));
}

export function layoutFiles(manifest = loadManifest()) {
  return Object.keys(manifest.mods).map((name) => path.join(REPO_ROOT, "mods", name));
}

/** Replace a mod's folder/command/shared-key name in a text file. */
export function rewriteModNames(text, renameMap) {
  let out = text;
  const entries = Object.entries(renameMap).sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of entries) {
    if (!from || !to || from === to) continue;
    const esc = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(?<![A-Za-z0-9_-])mods/${esc}(?=/|\`|"|')`, "g"), `mods/${to}`);
    out = out.replace(new RegExp(`(?<![A-Za-z0-9_-])mods\\\\/${esc}\\\\/`, "g"), `mods\\/${to}\\/`);
    out = out.split(`"${from}/`).join(`"${to}/`);
    out = out.split(`'${from}/`).join(`'${to}/`);
    out = out.replace(new RegExp(`mod\\.open:${esc}(?=["'\\s]|$)`, "g"), `mod.open:${to}`);
    out = out.split(`"${from}"`).join(`"${to}"`);
    out = out.split(`'${from}'`).join(`'${to}'`);
    out = out.split(`${from}.`).join(`${to}.`);
  }
  return out;
}

export function rewriteLayout(layout, renameMap) {
  const walk = (value) => {
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, child] of Object.entries(value)) {
        if (key === "mod" && typeof child === "string" && renameMap[child]) out[key] = renameMap[child];
        else if (key === "id" && typeof child === "string" && renameMap[child]) out[key] = renameMap[child];
        else if (key === "terminal_image_viewer" && typeof child === "string" && renameMap[child]) out[key] = renameMap[child];
        else if (key === "link_handlers" && Array.isArray(child))
          out[key] = child.map((entry) => (typeof entry === "string" && renameMap[entry] ? renameMap[entry] : walk(entry)));
        else out[key] = walk(child);
      }
      return out;
    }
    if (typeof value === "string") return rewriteModNames(value, renameMap);
    return value;
  };
  return walk(layout);
}

export function rewriteKeyCommands(keys, renameMap) {
  const out = {};
  for (const [section, bindings] of Object.entries(keys ?? {})) {
    out[section] = {};
    for (const [key, command] of Object.entries(bindings ?? {})) {
      const text = String(command);
      const dot = text.indexOf(".");
      const owner = dot < 0 ? text : text.slice(0, dot);
      out[section][key] = renameMap[owner] ? (dot < 0 ? renameMap[owner] : `${renameMap[owner]}${text.slice(dot)}`) : text;
    }
  }
  return out;
}

export function uniqueModName(base, taken) {
  let candidate = `${base}-workbench`;
  let n = 2;
  while (taken.has(candidate)) {
    candidate = `${base}-workbench-${n}`;
    n += 1;
  }
  taken.add(candidate);
  return candidate;
}

export function mergeKeys(keys, layoutName, snippet) {
  if (keys[`layout:${layoutName}`]) return { keys, added: false };
  const section = snippet[`layout:${layoutName}`] ?? snippet["layout:workbench"] ?? Object.values(snippet)[0];
  if (!section) throw new Error("the keys snippet has no layout section");
  return { keys: { ...keys, [`layout:${layoutName}`]: section }, added: true };
}

export function checkMods(modDirs, appHome) {
  const env = appHome ? { ...process.env, HERDR_APP_HOME: appHome } : process.env;
  const results = [];
  for (const dir of modDirs) {
    const result = run("herdr-app", ["check", dir], { timeout: 45000, env });
    const output = [result.error?.message, result.stdout, result.stderr].filter(Boolean).join("\n").trim();
    results.push({ dir, ok: !result.error && result.status === 0, output });
  }
  return results;
}

export function buildBranchPr(dest) {
  const helper = path.join(REPO_ROOT, "third_party", "munza-herdr-mods", "branch-pr-helper");
  if (!fs.existsSync(path.join(helper, "go.mod"))) return { ok: false, reason: "helper source missing" };
  const bin = path.join(dest, "bin");
  fs.mkdirSync(bin, { recursive: true });
  const name = process.platform === "win32" ? "herdr-pr.exe" : "herdr-pr";
  const result = run("go", ["build", "-o", path.join(bin, name), "."], { cwd: helper, timeout: 180000 });
  if (result.error) return { ok: false, reason: result.error.message };
  if (result.status !== 0) return { ok: false, reason: (result.stderr || result.stdout || `go build exited ${result.status}`).trim() };
  return { ok: true, path: path.join(bin, name) };
}

export function printPlan(lines) {
  for (const line of lines) console.log(line);
}
