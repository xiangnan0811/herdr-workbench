#!/usr/bin/env node
// Scan the working tree (and optionally Git history) for data that should not
// ship in a public repository. This is a guard, not a guarantee: review every
// hit and inspect screenshots by hand.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT } from "./lib/workbench.mjs";

const args = process.argv.slice(2);
const json = args.includes("--json");
const history = args.includes("--history");
const denyArg = args.find((arg) => arg.startsWith("--deny="));
const extraDeny = denyArg ? denyArg.slice("--deny=".length).split(",").map((s) => s.trim()).filter(Boolean) : [];
const skipDirs = new Set([".git", ".tmp", "node_modules", "dist", "build", "coverage", ".cache"]);

const rules = [
  { name: "absolute home path", re: /\/home\/(?!<name>|user|users|test|example|you|me|runner|alice|bob)[A-Za-z0-9._-]+/g },
  { name: "absolute macOS home path", re: /\/Users\/(?!<name>|user|users|test|example|you|me|runner|alice|bob)[A-Za-z0-9._-]+/g },
  { name: "absolute Windows home path", re: /[A-Za-z]:\\Users\\(?!<name>|user|users|test|example|you|me|runner)[A-Za-z0-9._-]+/g },
  { name: "GitHub token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g },
  { name: "API key", re: /\b(?:sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35})\b/g },
  { name: "Slack token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { name: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: "email address", re: /\b(?!git@github\.com\b)[A-Za-z0-9._%+-]+@(?!example\.(?:com|org|net|invalid)\b|users\.noreply\.github\.com\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
];
for (const term of extraDeny) {
  rules.push({ name: `denylisted term: ${term}`, re: new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g") });
}

const findings = [];
function scanText(text, label) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.includes("privacy-allow")) continue;
    for (const rule of rules) {
      rule.re.lastIndex = 0;
      for (const match of line.matchAll(rule.re)) {
        findings.push({ file: label, line: i + 1, rule: rule.name, match: match[0].slice(0, 16) + (match[0].length > 16 ? "…" : "") });
      }
    }
  }
}

function walk(dir, rel = "") {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name)) continue;
      walk(path.join(dir, entry.name), rel ? `${rel}/${entry.name}` : entry.name);
    } else if (entry.isFile()) {
      const full = path.join(dir, entry.name);
      const label = rel ? `${rel}/${entry.name}` : entry.name;
      if (/\.(png|jpe?g|gif|webp|ico|icns|woff2?|ttf|otf|zip|gz|tgz|pdf|bin|exe)$/i.test(entry.name)) continue;
      const buffer = fs.readFileSync(full);
      if (buffer.includes(0)) continue;
      scanText(buffer.toString("utf8"), label);
    }
  }
}
walk(REPO_ROOT);

let scanError = null;
if (history) {
  const log = spawnSync("git", ["-C", REPO_ROOT, "log", "-p", "--all", "--no-color"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (log.error || log.status !== 0) {
    scanError = (log.error?.message || log.stderr || `git log exited ${log.status}`).trim();
  } else {
    scanText(log.stdout, "<git history>");
  }
}

const unique = [...new Map(findings.map((f) => [`${f.file}:${f.line}:${f.rule}:${f.match}`, f])).values()];
const ok = unique.length === 0 && !scanError;
if (json) console.log(JSON.stringify({ ok, ...(scanError ? { error: scanError } : {}), findings: unique }, null, 2));
else {
  for (const f of unique) console.error(`FAIL ${f.file}:${f.line} ${f.rule}: ${f.match}`);
  if (scanError) console.error(`FAIL git history scan failed: ${scanError}`);
  if (scanError && !unique.length) {
    // Error already reported above.
  } else {
    console.log(unique.length ? `\n${unique.length} potential privacy finding(s)` : "privacy scan: no findings");
  }
}
process.exit(ok ? 0 : 1);
