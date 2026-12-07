import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { REPO_ROOT, makeTemp, removeTree } from "../tools/lib/workbench.mjs";

const state = {
  spaces: [],
  panes: [],
  worktreesByRoot: {},
  toplevelByCwd: {},
  stageCalls: [],
  commitCalls: [],
  blockToplevel: null,
};
globalThis.__hwbBetterChangesTest = state;

const tempGitDir = makeTemp("hwb-bc-git-");
after(() => removeTree(tempGitDir));
fs.writeFileSync(path.join(tempGitDir, "package.json"), '{"type":"module"}\n');

for (const file of ["model.js", "reads.js"]) {
  fs.copyFileSync(path.join(REPO_ROOT, "mods", "better-changes", "git", file), path.join(tempGitDir, file));
}
const repoSource = fs
  .readFileSync(path.join(REPO_ROOT, "mods", "better-changes", "git", "repository.js"), "utf8")
  .replace('from "herdr";', 'from "./herdr.mjs";');
fs.writeFileSync(path.join(tempGitDir, "repository.js"), repoSource);

fs.writeFileSync(
  path.join(tempGitDir, "herdr.mjs"),
  `
const s = () => globalThis.__hwbBetterChangesTest;
export const spaces = () => s().spaces;
export const panes = () => s().panes;
export const focused = () => null;
export const checking = () => false;
export const shared = () => ({});
export const setShared = () => {};
export const watchFolder = () => {
  const p = new Promise(() => {});
  p.cancel = () => {};
  return p;
};
export async function exec(_bin, args, opts) {
  const cwd = opts?.cwd ?? "";
  if (args.includes("add") || args.includes("reset")) {
    s().stageCalls.push({ cwd, args });
    return { code: 0, stdout: "", stderr: "" };
  }
  if (args.includes("commit")) {
    s().commitCalls.push({ cwd, args });
    return { code: 0, stdout: "", stderr: "" };
  }
  if (args.includes("rev-parse") && args.includes("--show-toplevel")) {
    if (s().blockToplevel) await s().blockToplevel;
    if (cwd in s().toplevelByCwd) {
      const top = s().toplevelByCwd[cwd];
      return top ? { code: 0, stdout: top + "\\n", stderr: "" } : { code: 128, stdout: "", stderr: "not a git repo" };
    }
    return { code: 0, stdout: cwd + "\\n", stderr: "" };
  }
  if (args.includes("worktree") && args.includes("list")) {
    const rows = s().worktreesByRoot[cwd] ?? [];
    const stdout = rows
      .map((w) => \`worktree \${w.path}\\0HEAD abc123\\0branch refs/heads/\${w.branch ?? "main"}\\0\\0\`)
      .join("");
    return { code: 0, stdout, stderr: "" };
  }
  if (args.includes("status") || args.includes("diff")) {
    return { code: 0, stdout: "", stderr: "" };
  }
  if (args.includes("--abbrev-ref")) {
    return { code: 0, stdout: "main\\n", stderr: "" };
  }
  return { code: 1, stdout: "", stderr: "" };
}
`,
);

const { gitMethods } = await import(pathToFileURL(path.join(tempGitDir, "repository.js")).href);

function createHarness() {
  const pending = [];
  const cx = {
    notify() {},
    spawn(fn) {
      const p = Promise.resolve().then(() => fn(cx));
      pending.push(p);
      return p;
    },
  };
  const view = Object.assign(
    {
      mode: "sidebar",
      tab: "changes",
      settings: { limits: { files: 100 } },
      repoChoices: new Map(),
      lastActive: new Map(),
      worktrees: [],
      pinCheck: null,
      pinCheckToken: 0,
      context: null,
      loading: false,
      busy: false,
      root: null,
      on: null,
      hasHead: true,
      stagedCount: 1,
      conflicts: false,
      message: "test commit",
      input: { set_value() {} },
      commitMode: "commit",
      files: [],
      rows: [],
      closed: new Set(),
      diffToken: 0,
    },
    gitMethods,
    {
      watch() {},
      stopWatching() {},
      resetCommits() {},
      syncSelection() {},
      loadCommits() {},
    },
  );
  async function followAndSettle() {
    view.guardRepoChoice(cx);
    if (view.contextKey() !== view.context) view.refresh(cx);
    while (pending.length) {
      const batch = pending.splice(0, pending.length);
      await Promise.all(batch);
    }
  }
  return { view, cx, followAndSettle, pending };
}

function resetState() {
  state.worktreesByRoot = {
    "/repoA": [
      { path: "/repoA", branch: "main" },
      { path: "/repoA/.worktrees/feat", branch: "feat" },
    ],
    "/repoA/.worktrees/feat": [
      { path: "/repoA", branch: "main" },
      { path: "/repoA/.worktrees/feat", branch: "feat" },
    ],
    "/repoB": [{ path: "/repoB", branch: "main" }],
  };
  state.toplevelByCwd = {
    "/repoA": "/repoA",
    "/repoA/src": "/repoA",
    "/repoA/.worktrees/feat": "/repoA/.worktrees/feat",
    "/repoA/.worktrees/new": "/repoA/.worktrees/new",
    "/repoA/vendor/sub": "/repoA/vendor/sub",
    "/repoB": "/repoB",
  };
  state.stageCalls = [];
  state.commitCalls = [];
  state.blockToplevel = null;
  state.spaces = [
    { id: "spA", active: true, folder: "/repoA", tabs: [{ id: "tA1", active: true }] },
    { id: "spB", active: false, folder: "/repoB", tabs: [{ id: "tB1", active: true }] },
  ];
  state.panes = [
    { tab: "tA1", pane: "pA1", focused: true, cwd: "/repoA" },
    { tab: "tB1", pane: "pB1", focused: true, cwd: "/repoB" },
  ];
}

test("cross-Space return into nested registered worktree drops parent pin and reloads worktree", async () => {
  resetState();
  const { view, cx, followAndSettle } = createHarness();
  await followAndSettle();
  assert.equal(view.root, "/repoA");

  view.chooseRepo({ path: "/repoA" }, cx);
  await followAndSettle();
  assert.equal(view.currentRepoChoice()?.path, "/repoA");

  state.spaces[0].active = false;
  state.spaces[1].active = true;
  await followAndSettle();
  assert.equal(view.root, "/repoB");

  state.panes[0].cwd = "/repoA/.worktrees/feat";
  state.spaces[0].active = true;
  state.spaces[1].active = false;
  await followAndSettle();

  assert.equal(view.currentRepoChoice(), null);
  assert.equal(view.root, "/repoA/.worktrees/feat");
});

test("gates Stage/Commit while pending and drops pin for newly created nested worktree or submodule", async () => {
  resetState();
  const { view, cx, followAndSettle } = createHarness();
  await followAndSettle();
  view.chooseRepo({ path: "/repoA" }, cx);
  await followAndSettle();
  view.message = "test commit";
  view.stagedCount = 1;
  assert.equal(view.canCommit(), true);

  // Pause rev-parse resolution so we observe the pending mutation gate.
  let releaseProbe;
  state.blockToplevel = new Promise((resolve) => {
    releaseProbe = resolve;
  });

  // Move into a brand-new worktree not present in cached `view.worktrees`.
  state.panes[0].cwd = "/repoA/.worktrees/new";
  view.guardRepoChoice(cx);
  assert.equal(view.isPinCheckPending(), true);
  assert.equal(view.canCommit(), false);

  view.indexAction("stage", null, cx);
  view.commit(cx);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(state.stageCalls.length, 0);
  assert.equal(state.commitCalls.length, 0);

  releaseProbe();
  state.blockToplevel = null;
  await followAndSettle();
  assert.equal(view.currentRepoChoice(), null);
  assert.equal(view.root, "/repoA/.worktrees/new");

  // Re-pin parent and enter a nested Git submodule; probe must also drop the pin.
  state.panes[0].cwd = "/repoA";
  await followAndSettle();
  view.chooseRepo({ path: "/repoA" }, cx);
  await followAndSettle();
  state.panes[0].cwd = "/repoA/vendor/sub";
  await followAndSettle();
  assert.equal(view.currentRepoChoice(), null);
  assert.equal(view.root, "/repoA/vendor/sub");
});

test("cross-Space return into plain subdirectory of pinned checkout keeps the pin", async () => {
  resetState();
  const { view, cx, followAndSettle } = createHarness();
  await followAndSettle();
  view.chooseRepo({ path: "/repoA" }, cx);
  await followAndSettle();

  state.spaces[0].active = false;
  state.spaces[1].active = true;
  await followAndSettle();

  state.panes[0].cwd = "/repoA/src";
  state.spaces[0].active = true;
  state.spaces[1].active = false;
  await followAndSettle();

  assert.equal(view.currentRepoChoice()?.path, "/repoA");
  assert.equal(view.root, "/repoA");
});
