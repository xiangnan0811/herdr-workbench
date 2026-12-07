#!/usr/bin/env node
// Build and run the image-preview Herdr build beside the official app.
//
// The trial instance has its own HERDR_APP_HOME, so it does not open, replace,
// or raise the official Herdr window. It uses the same herdr-core by default,
// so agents keep running when either window closes.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { REPO_ROOT, readJson } from "./lib/workbench.mjs";

const HOME = os.homedir();
const args = process.argv.slice(2);
const VALUE_FLAGS = new Set(["--native", "--app-home", "--prefix", "--bin"]);
function findCommand(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (VALUE_FLAGS.has(arg)) {
      i += 1;
      continue;
    }
    if (!arg.startsWith("--")) return arg;
  }
  return "status";
}
const command = findCommand(args);
const has = (flag) => args.includes(flag);
const value = (flag, fallback) => {
  const index = args.indexOf(flag);
  if (index < 0) return fallback;
  if (!args[index + 1] || args[index + 1].startsWith("--")) throw new Error(`${flag} needs a value`);
  return args[index + 1];
};

const native = path.resolve(value("--native", process.env.HERDR_IMAGE_NATIVE ?? path.join(REPO_ROOT, "..", "herdr-app-image-native")));
const appHome = path.resolve(value("--app-home", process.env.HERDR_IMAGE_APP_HOME ?? path.join(HOME, ".config", "herdr-app-image-preview")));
const prefix = path.resolve(value("--prefix", process.env.HERDR_IMAGE_PREFIX ?? path.join(HOME, ".local", "share", "herdr-app-image-preview")));
const binDir = path.resolve(value("--bin", process.env.HERDR_IMAGE_BIN ?? path.join(HOME, ".local", "bin")));
const binary = path.join(prefix, "herdr-app");
const launcher = path.join(binDir, "herdr-app-image-preview");
const configRoot = process.env.XDG_CONFIG_HOME
  ? path.resolve(process.env.XDG_CONFIG_HOME)
  : path.join(HOME, ".config");
const officialHome = path.join(configRoot, "herdr-app");
const lock = readJson(path.join(REPO_ROOT, "maintenance", "upstream-lock.json"));
const baseline = lock?.nativePatch?.commit;
if (!baseline) throw new Error("maintenance/upstream-lock.json is missing nativePatch.commit");
const patch = path.join(REPO_ROOT, lock?.nativePatch?.patch ?? path.join("maintenance", "patches", "upstream", "image-preview.patch"));

function fail(message) {
  console.error(`herdr-image-preview: ${message}`);
  process.exit(1);
}

function run(program, argv, options = {}) {
  const result = spawnSync(program, argv, { encoding: "utf8", ...options });
  if (result.error) fail(`${program}: ${result.error.message}`);
  if (result.status !== 0) fail(`${program} ${argv.join(" ")} failed:\n${result.stdout ?? ""}${result.stderr ?? ""}`);
  return result;
}

function realPathFor(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    // The leaf may not exist yet; resolve a symlinked parent so an official
    // home that is about to be created still compares by its real location.
    try {
      return path.join(fs.realpathSync(path.dirname(p)), path.basename(p));
    } catch {
      return path.resolve(p);
    }
  }
}

function samePath(a, b) {
  return realPathFor(a) === realPathFor(b);
}

function assertTrialHome() {
  if (samePath(appHome, officialHome)) {
    fail(`refusing to use the official ${officialHome} home; pass a separate --app-home`);
  }
}

function zig() {
  const candidates = [
    process.env.ZIG,
    path.join(HOME, ".cache", "herdr-workbench-tools", "zig-0.16.0", "zig"),
    "/tmp/zig-x86_64-linux-0.16.0/zig",
    "/usr/bin/zig",
    "/usr/local/bin/zig",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    const result = spawnSync(candidate, ["version"], { encoding: "utf8" });
    if (result.status === 0 && /^0\.16\./.test(result.stdout.trim())) return candidate;
  }
  fail("Zig 0.16.x is required (ghostty-sys). Set ZIG to a 0.16 binary; see docs/LOCAL-TRIAL.md");
}

function build() {
  assertTrialHome();
  if (!fs.existsSync(path.join(native, "Cargo.toml"))) fail(`not a Herdr source tree: ${native}`);
  const head = run("git", ["-C", native, "rev-parse", "HEAD"]).stdout.trim();
  const contains = spawnSync("git", ["-C", native, "merge-base", "--is-ancestor", baseline, head]);
  if (contains.status !== 0) fail(`${native} is not based on the pinned Herdr ${baseline}; check its branch`);
  console.log(`checking native source and patch in ${native}`);
  run(process.execPath, [path.join(REPO_ROOT, "maintenance", "check-native-patch.mjs"), "--source", native], {
    cwd: REPO_ROOT,
    stdio: "inherit",
  });
  const zigPath = zig();
  console.log(`building ${native} (${head.slice(0, 12)}) with Zig ${zigPath}`);
  run("cargo", ["build", "--release", "--bin", "herdr-app"], {
    cwd: native,
    env: { ...process.env, ZIG: zigPath },
    stdio: "inherit",
  });
  const built = path.join(native, "target", "release", "herdr-app");
  if (!fs.existsSync(built)) fail(`build produced no binary at ${built}`);
  fs.mkdirSync(prefix, { recursive: true });
  const temp = `${binary}.new-${process.pid}`;
  fs.copyFileSync(built, temp);
  fs.chmodSync(temp, 0o755);
  fs.renameSync(temp, binary);
  console.log(`installed ${binary}`);
}

function copyIfMissing(source, destination) {
  if (!fs.existsSync(source) || fs.existsSync(destination)) return false;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true, errorOnExist: false, force: false });
  return true;
}

function copyConfig() {
  for (const name of ["settings.json", "keys.json", "programs.json"]) {
    const copied = copyIfMissing(path.join(officialHome, name), path.join(appHome, name));
    console.log(`${copied ? "copied" : "kept  "} ${name}`);
  }
  const themes = path.join(officialHome, "themes");
  if (fs.existsSync(themes)) {
    for (const entry of fs.readdirSync(themes, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const copied = copyIfMissing(path.join(themes, entry.name), path.join(appHome, "themes", entry.name));
      console.log(`${copied ? "copied" : "kept  "} themes/${entry.name}`);
    }
  }
}

// A fresh trial home otherwise opens Herdr's `main` layout, which does not
// carry the Workbench panels. Set `workbench` only when the person has not
// chosen a layout yet; an existing choice wins.
function ensureLayoutChoice() {
  const shared = path.join(appHome, "shared.json");
  let data = {};
  if (fs.existsSync(shared)) {
    try {
      data = JSON.parse(fs.readFileSync(shared, "utf8"));
    } catch {
      return;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return;
    if (typeof data.layout === "string" && data.layout) return;
  }
  data.layout = "workbench";
  fs.mkdirSync(appHome, { recursive: true });
  const temp = `${shared}.new-${process.pid}`;
  fs.writeFileSync(temp, `${JSON.stringify(data)}\n`, { mode: 0o600 });
  fs.renameSync(temp, shared);
  console.log("layout     workbench (first trial launch)");
}

const shQuote = (text) => `'${String(text).replace(/'/g, `'\\''`)}'`;

function writeLauncher() {
  fs.mkdirSync(binDir, { recursive: true });
  const pathPrefix = `${prefix}:${path.join(HOME, ".local", "bin")}`;
  const script = `#!/bin/sh
# Generated by herdr-workbench tools/local-trial.mjs.
export HERDR_APP_HOME=${shQuote(appHome)}
export HERDR_APP_ID='herdr-app-image-preview'
export PATH=${shQuote(pathPrefix)}:"\${PATH}"
exec ${shQuote(binary)} "$@"
`;
  fs.writeFileSync(launcher, script, { mode: 0o755 });
  console.log(`installed ${launcher}`);
}

function install() {
  assertTrialHome();
  if (!fs.existsSync(binary)) fail(`no patched binary at ${binary}; run build first`);
  fs.mkdirSync(appHome, { recursive: true });
  if (has("--copy-config")) copyConfig();
  const env = { ...process.env, HERDR_APP_HOME: appHome, PATH: `${path.dirname(binary)}:${process.env.PATH ?? ""}` };
  run(process.execPath, [path.join(REPO_ROOT, "tools", "install.mjs"), "--app-home", appHome, "--create-home"], {
    cwd: REPO_ROOT,
    env,
    stdio: "inherit",
  });
  ensureLayoutChoice();
  writeLauncher();
  console.log(`\nLaunch with: ${launcher}`);
}

function update() {
  assertTrialHome();
  const env = { ...process.env, HERDR_APP_HOME: appHome, PATH: `${path.dirname(binary)}:${process.env.PATH ?? ""}` };
  run(process.execPath, [path.join(REPO_ROOT, "tools", "update.mjs"), "--app-home", appHome, "--apply"], {
    cwd: REPO_ROOT,
    env,
    stdio: "inherit",
  });
  writeLauncher();
}

function uninstall() {
  assertTrialHome();
  const env = { ...process.env, HERDR_APP_HOME: appHome, PATH: `${path.dirname(binary)}:${process.env.PATH ?? ""}` };
  run(process.execPath, [path.join(REPO_ROOT, "tools", "uninstall.mjs"), "--app-home", appHome], {
    cwd: REPO_ROOT,
    env,
    stdio: "inherit",
  });
}

function launch() {
  assertTrialHome();
  if (!fs.existsSync(launcher)) fail(`no launcher at ${launcher}; run install first`);
  ensureLayoutChoice();
  const log = path.join(prefix, "launch.log");
  fs.mkdirSync(prefix, { recursive: true });
  const fd = fs.openSync(log, "a");
  const child = spawn(launcher, [], {
    detached: true,
    stdio: ["ignore", fd, fd],
    env: { ...process.env, HERDR_APP_HOME: appHome, HERDR_APP_ID: "herdr-app-image-preview" },
  });
  child.unref();
  fs.closeSync(fd);
  console.log(`started ${launcher} (pid ${child.pid}); log ${log}`);
}

function status() {
  console.log(`native:    ${native}`);
  console.log(`patch:     ${patch}`);
  console.log(`binary:    ${binary}${fs.existsSync(binary) ? "" : " (missing)"}`);
  console.log(`app home:  ${appHome}${fs.existsSync(appHome) ? "" : " (missing)"}`);
  console.log(`launcher:  ${launcher}${fs.existsSync(launcher) ? "" : " (missing)"}`);
  console.log(`official:  ${officialHome}`);
  if (fs.existsSync(binary)) {
    const version = spawnSync(binary, ["--version"], { encoding: "utf8" });
    console.log(`version:   ${version.stdout?.trim() || version.stderr?.trim() || "unknown"}`);
  }
  const socket = path.join(appHome, "herdr-app.sock");
  console.log(`instance:  ${fs.existsSync(socket) ? "socket present (may be stale)" : "not running"}`);
  if (fs.existsSync(patch)) {
    const lines = fs.readFileSync(patch, "utf8").split("\n").length;
    console.log(`patch lines: ${lines}`);
  }
}

switch (command) {
  case "build":
    build();
    break;
  case "install":
    install();
    break;
  case "update":
    update();
    break;
  case "launch":
    launch();
    break;
  case "uninstall":
    uninstall();
    break;
  case "status":
    status();
    break;
  default:
    fail(`unknown command ${command}; use build, install, update, launch, uninstall, or status`);
}
