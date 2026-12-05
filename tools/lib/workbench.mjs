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
  const files = walkFiles(dir).sort().filter((rel) => !GENERATED_FILES.has(path.basename(rel)));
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
    out = out.split(`mods/${from}/`).join(`mods/${to}/`);
    out = out.split(`mods/${from}\``).join(`mods/${to}\``);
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
      out[section][key] = renameMap[owner] ? `${renameMap[owner]}${text.slice(dot)}` : text;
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
  const results = [];
  for (const dir of modDirs) {
    const result = run("herdr-app", ["check", dir], { timeout: 45000 });
    results.push({ dir, ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim() });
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
