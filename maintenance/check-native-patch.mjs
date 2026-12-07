#!/usr/bin/env node
// Keep the opt-in Herdr native patch pinned to its upstream baseline.
//
// Static mode (default) checks the patch itself. --source checks a local
// source tree with the patch applied. --fetch checks a fresh depth-1 clone,
// which is the only mode that proves the patch applies to the public baseline
// without trusting a local checkout or absolute path.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT, readJson } from "../tools/lib/workbench.mjs";

const args = process.argv.slice(2);
const lock = readJson(path.join(REPO_ROOT, "maintenance", "upstream-lock.json"));
const pin = lock.nativePatch;
if (!pin) {
  console.error("upstream-lock.json has no nativePatch pin");
  process.exit(1);
}
const patchFile = path.resolve(REPO_ROOT, pin.patch);
const source = value("--source");
const baseline = value("--baseline");
const fetch = args.includes("--fetch");
const json = args.includes("--json");

function value(flag) {
  const index = args.indexOf(flag);
  if (index < 0) return undefined;
  const next = args[index + 1];
  if (!next || next.startsWith("--")) {
    console.error(`${flag} needs a value`);
    process.exit(1);
  }
  return path.resolve(next);
}

function run(program, argv, options = {}) {
  const result = spawnSync(program, argv, { encoding: "utf8", ...options });
  if (result.error) throw new Error(`${program}: ${result.error.message}`);
  return result;
}

function git(cwd, argv) {
  const result = run("git", ["-C", cwd, ...argv]);
  if (result.status !== 0) {
    throw new Error(`git ${argv.join(" ")} failed:\n${result.stderr?.trim() || result.stdout?.trim()}`);
  }
  return result.stdout;
}

function staticCheck() {
  if (!fs.existsSync(patchFile)) throw new Error(`patch not found: ${patchFile}`);
  const patch = fs.readFileSync(patchFile, "utf8");
  const listed = [...patch.matchAll(/^diff --git a\/(.+?) b\/(.+)$/gm)].map((match) => match[2]);
  const expected = new Set(pin.files);
  const actual = new Set(listed);
  const missing = [...expected].filter((file) => !actual.has(file));
  const extra = [...actual].filter((file) => !expected.has(file));
  if (missing.length) throw new Error(`patch is missing tracked files: ${missing.join(", ")}`);
  if (extra.length) throw new Error(`patch has files not in the pin: ${extra.join(", ")}`);
  if (actual.size !== listed.length) throw new Error("patch lists a file more than once");
  for (const file of pin.files) {
    if (!new RegExp(`^diff --git a/${escape(file)} b/${escape(file)}$`, "m").test(patch)) {
      throw new Error(`patch has no diff header for ${file}`);
    }
  }
  if (!/^new file mode \d+$/m.test(patch.split("diff --git a/src/image_preview.rs")[1] ?? "")) {
    throw new Error("src/image_preview.rs is not a new file in the patch");
  }
  for (const bad of ["/home/", "/Users/", "C:/Users/", "C:\\\\Users\\\\"]) {
    if (patch.includes(bad)) throw new Error(`patch contains a local absolute path (${bad})`);
  }
  if (/^[+\-].*[A-Za-z]:[\\/]/m.test(patch)) {
    throw new Error("patch contains a Windows absolute path");
  }
  return { files: pin.files.length, bytes: patch.length, lines: patch.split("\n").length - 1 };
}

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sourceCheck(dir) {
  const head = git(dir, ["rev-parse", "HEAD"]).trim();
  const ancestor = run("git", ["-C", dir, "merge-base", "--is-ancestor", pin.commit, head]);
  if (ancestor.status !== 0) throw new Error(`${dir} is not based on ${pin.commit}`);
  const status = git(dir, ["status", "--porcelain"]).trim();
  if (status) throw new Error(`${dir} has uncommitted changes:\n${status}`);
  for (const file of pin.files) {
    const result = run("git", ["-C", dir, "ls-files", "--error-unmatch", "--", file]);
    if (result.status !== 0) throw new Error(`source tree does not track ${file}`);
  }
  const applied = git(dir, ["diff", "--binary", pin.commit, "HEAD"]);
  const recorded = fs.readFileSync(patchFile, "utf8");
  if (applied !== recorded) {
    const first = applied.split("\n").findIndex((line, index) => line !== recorded.split("\n")[index]);
    throw new Error(`patch drifted from ${dir} at diff line ${first + 1}; regenerate it from the committed source`);
  }
  return { head, files: pin.files.length };
}

function baselineCheck(dir) {
  const head = git(dir, ["rev-parse", "HEAD"]).trim();
  if (head !== pin.commit) throw new Error(`${dir} is at ${head}, not the pinned ${pin.commit}`);
  const status = git(dir, ["status", "--porcelain"]).trim();
  if (status) throw new Error(`${dir} is not clean:\n${status}`);
  const check = run("git", ["-C", dir, "apply", "--check", patchFile]);
  if (check.status !== 0) throw new Error(`patch does not apply to ${dir}:\n${check.stderr?.trim()}`);
  return { head };
}

function fetchCheck() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "herdr-patch-check-"));
  try {
    git(temp, ["init", "--quiet"]);
    const fetched = run("git", ["-C", temp, "fetch", "--quiet", "--depth=1", pin.repo, pin.commit]);
    if (fetched.status !== 0) throw new Error(`could not fetch ${pin.commit}:\n${fetched.stderr?.trim()}`);
    git(temp, ["checkout", "--quiet", "--detach", "FETCH_HEAD"]);
    const applied = baselineCheck(temp);
    return { ...applied, fetched: pin.commit };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

try {
  const report = { pin: pin.commit, patch: pin.patch, static: staticCheck() };
  if (source) report.source = sourceCheck(source);
  if (baseline) report.baseline = baselineCheck(baseline);
  if (fetch) report.fetch = fetchCheck();
  if (json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`patch ${report.static.files} files, ${report.static.lines} lines, pinned to ${pin.commit.slice(0, 12)}`);
    if (report.source) console.log(`source ${report.source.head.slice(0, 12)}: clean and exactly matches the patch`);
    if (report.baseline) console.log(`baseline ${report.baseline.head.slice(0, 12)}: patch applies cleanly`);
    if (report.fetch) console.log(`fresh clone ${report.fetch.fetched.slice(0, 12)}: patch applies cleanly`);
  }
} catch (error) {
  console.error(`native patch check: ${error.message}`);
  process.exit(1);
}
