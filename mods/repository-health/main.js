// Repository Health: a read-only engineering check for the active terminal's
// repository. It reads local Git data only; it never fetches, commits, resets,
// cleans, prunes, deletes or opens a worktree. See mod.json for the palette entry.
import { View, div } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { agents, checking, exec, layout, nextCommand, panes, spaces, theme } from "herdr";
import { parseBranches, parseStashes, parseStatus, parseUnpushed, parseWorktrees } from "./parse.js";
import { setLanguage, tr } from "./i18n.js";

const REFRESH_MS = 60_000;
const GIT_TIMEOUT = 8_000;
const MAX_CLASSIFY = 24;
const MAX_CONCURRENCY = 4;
const BRANCH_PAGE = 80;
const REMOTE_PAGE = 40;
const RELATION_PAGE = 24;
const SNAPSHOT_KEY = "repository-health.snapshots";
const GIT_PREFIX = ["--no-pager", "--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "diff.autoRefreshIndex=false"];

const lastTerminal = new Map();

function activeContext() {
  const sp = spaces().find((s) => s.active);
  if (!sp) return null;
  const tab = sp.tabs?.find((t) => t.active)?.id;
  const candidates = panes().filter((p) => p.tab === tab && p.cwd);
  const current = candidates.find((p) => p.focused) ?? candidates[0];
  if (current) lastTerminal.set(sp.id, { folder: current.cwd, branch: current.branch });
  const last = lastTerminal.get(sp.id);
  const folder = current?.cwd ?? last?.folder ?? sp.folder;
  return { space: sp, folder, branch: current?.branch ?? last?.branch ?? sp.branch, machine: sp.machine ?? null };
}

function panelShown(node, mod) {
  if (!node || node.hidden) return false;
  if (node.content?.mod === mod) return true;
  const children = node.children ?? [];
  if (node.type !== "stack") return children.some((child) => panelShown(child, mod));
  const active = children.find((child) => child.id === node.active) ?? children[0];
  return active ? panelShown(active, mod) : false;
}

function shownHere() {
  // Do not use window().visible here: on Wayland it can be false while the
  // window is plainly on screen but not focused, which would freeze the panel.
  return panelShown(layout(), "repository-health");
}

async function runGit(args, cwd, timeout = GIT_TIMEOUT) {
  return exec("git", [...GIT_PREFIX, ...args], { cwd, timeout });
}

async function gitText(args, cwd) {
  const r = await runGit(args, cwd);
  if (r.code !== 0) throw new Error((r.stderr || r.stdout || `git ${args[0]} failed`).trim());
  return r.stdout;
}

async function gitExit(args, cwd) {
  return runGit(args, cwd);
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let at = 0;
  async function worker() {
    while (at < items.length) {
      const i = at++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

function normalizePath(path) {
  return String(path ?? "").replace(/\/+$/, "");
}

function pathInside(path, folder) {
  const p = normalizePath(path);
  const f = normalizePath(folder);
  return f === p || f.startsWith(`${p}/`);
}

function agentLabelsFor(path, allWorktrees) {
  const panesNow = panes().filter((p) => p.cwd);
  const agentByPane = new Map(agents().map((a) => [a.pane, a]));
  const longest = [...allWorktrees].map(normalizePath).sort((a, b) => b.length - a.length);
  const labels = [];
  for (const pane of panesNow) {
    const owner = longest.find((candidate) => pathInside(candidate, pane.cwd));
    if (!owner || owner !== normalizePath(path)) continue;
    const agent = agentByPane.get(pane.pane);
    if (agent) labels.push(`${agent.app ?? agent.program?.name ?? "agent"} · ${agent.title || agent.tab_name}`);
  }
  return [...new Set(labels)];
}


async function relationFor(branch, target, root) {
  if (!target || branch === target) return { kind: "target", detail: tr("comparison base", "比较基准") };
  const ancestor = await gitExit(["merge-base", "--is-ancestor", branch, target], root);
  if (ancestor.code === 0) return { kind: "ancestor", detail: tr("merged in Git ancestry", "Git 祖先已合并") };
  if (ancestor.code !== 1) return { kind: "unknown", detail: tr("ancestry query failed", "祖先关系查询失败") };
  const cherry = await gitExit(["cherry", target, branch], root);
  if (cherry.code !== 0) return { kind: "unknown", detail: tr("patch-equivalence query failed", "补丁等价查询失败") };
  const lines = cherry.stdout.split("\n").filter(Boolean);
  const plus = lines.filter((line) => line.startsWith("+")).length;
  const minus = lines.filter((line) => line.startsWith("-")).length;
  if (lines.length > 0 && plus === 0 && minus > 0) {
    return { kind: "patch-equivalent", detail: tr("patch-equivalent (possibly squash/rebase; not proof of safe deletion)", "补丁等价（可能 squash/rebase；不可据此安全删除）") };
  }
  if (plus > 0) return { kind: "unmerged", detail: tr(`${plus} patch(es) not merged`, `未合并（${plus} 个补丁）`) };
  return { kind: "unknown", detail: tr("cannot determine", "无法确认") };
}

function remoteMatchesFor(name, branches) {
  if (!name) return [];
  return branches
    .filter((b) => b.remote)
    .map((b) => b.name)
    .filter((remote) => remote.split("/").slice(1).join("/") === name);
}

function upstreamLabel(row) {
  if (row.upstream) return `${row.upstream}${row.upstreamGone || row.gone ? tr(" (gone)", "（gone）") : ""}`;
  const matches = row.remoteMatches ?? [];
  return matches.length
    ? tr(`no upstream (remote names ${matches.join(", ")})`, `无 upstream（远程同名 ${matches.join(", ")}）`)
    : tr("no upstream", "无 upstream");
}

function aheadBehindLabel(row) {
  if (!row.upstream) return tr("unknown (no upstream)", "未知（无 upstream）");
  if (row.upstreamGone || row.gone) return tr("unknown (upstream gone)", "未知（upstream gone）");
  return `${row.ahead === null ? tr("unknown", "未知") : row.ahead}↑ ${row.behind === null ? tr("unknown", "未知") : row.behind}↓`;
}

function stateChange(before, after) {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const changes = [];
  for (const key of keys) {
    if (JSON.stringify(before?.[key]) !== JSON.stringify(after?.[key])) {
      changes.push(`${key}: ${JSON.stringify(before?.[key])} → ${JSON.stringify(after?.[key])}`);
    }
  }
  return changes.join("; ").slice(0, 220);
}

function capture(data) {
  const files = {};
  for (const f of data.status.files) files[f.path] = `${f.x}${f.y}`;
  const worktrees = {};
  for (const w of data.worktrees) {
    worktrees[w.path] = {
      branch: w.branch,
      head: w.head,
      locked: w.locked,
      prunable: w.prunable,
      detached: w.detached,
      counts: w.counts ?? null,
      ahead: w.ahead ?? null,
      behind: w.behind ?? null,
      upstream: w.upstream ?? null,
      upstreamGone: Boolean(w.upstreamGone),
      remoteMatches: w.remoteMatches ?? [],
    };
  }
  const branches = {};
  for (const b of data.branches.filter((b) => b.local)) {
    branches[b.name] = { head: b.head, upstream: b.upstream, gone: Boolean(b.gone), ahead: b.ahead, behind: b.behind, worktree: b.worktree, remoteMatches: b.remoteMatches ?? [] };
  }
  const stashes = {};
  for (const s of data.stashes) stashes[`${s.ref}|${s.created}|${s.summary}`] = true;
  return {
    at: Date.now(),
    identity: data.identity,
    root: data.root,
    remoteMatches: data.remoteMatches ?? [],
    files,
    worktrees,
    branches,
    stashes,
    unpushed: data.unpushed ? data.unpushed.map((u) => u.hash) : null,
    ahead: data.status.ahead,
  };
}

function compareSnapshots(before, after) {
  const result = { files: { added: [], removed: [], changed: [] }, worktrees: { added: [], removed: [], changed: [] }, branches: { added: [], removed: [], changed: [] }, stashes: { added: [], removed: [] }, unpushed: { added: [], removed: [] } };
  const keys = (obj) => new Set(Object.keys(obj ?? {}));
  for (const [section, a, b] of [
    ["files", before.files, after.files],
    ["branches", before.branches, after.branches],
    ["worktrees", before.worktrees, after.worktrees],
  ]) {
    const ak = keys(a), bk = keys(b);
    for (const k of bk) if (!ak.has(k)) result[section].added.push(k);
    for (const k of ak) if (!bk.has(k)) result[section].removed.push(k);
    for (const k of ak) if (bk.has(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k])) result[section].changed.push(`${k} (${stateChange(a[k], b[k])})`);
  }
  const as = keys(before.stashes), bs = keys(after.stashes);
  for (const k of bs) if (!as.has(k)) result.stashes.added.push(k);
  for (const k of as) if (!bs.has(k)) result.stashes.removed.push(k);
  if (before.unpushed && after.unpushed) {
    const au = new Set(before.unpushed), bu = new Set(after.unpushed);
    for (const h of bu) if (!au.has(h)) result.unpushed.added.push(h);
    for (const h of au) if (!bu.has(h)) result.unpushed.removed.push(h);
  }
  return result;
}

function formatTime(ms) {
  if (!ms) return tr("unknown", "未知");
  try { return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
  catch { return String(ms); }
}

function age(ms) {
  if (!ms) return tr("unknown", "未知");
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return tr(`${s}s ago`, `${s}s 前`);
  if (s < 3600) return tr(`${Math.floor(s / 60)}m ago`, `${Math.floor(s / 60)}m 前`);
  return tr(`${Math.floor(s / 3600)}h ago`, `${Math.floor(s / 3600)}h 前`);
}

function shortHead(head) {
  if (!head) return tr("unknown", "未知");
  if (head === "(initial)") return tr("unborn", "无提交");
  return head.slice(0, 8);
}

export default class RepositoryHealth extends View {
  init(props, cx) {
    setLanguage(props?.language);
    this.closed = false;
    this.seq = 0;
    this.fetching = false;
    this.key = "";
    this.target = null;
    this.data = null;
    this.phase = "idle";
    this.error = null;
    this.lastAt = 0;
    this.duration = null;
    this.wasShown = false;
    this.stashDiff = null;
    this.comparison = null;
    this.message = null;
    this.branchLimit = BRANCH_PAGE;
    this.remoteLimit = REMOTE_PAGE;
    this.classifyLimit = MAX_CLASSIFY;
    this.scroll = ScrollHandle.new();
    try {
      const saved = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) ?? "{}");
      this.snapshots = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch { this.snapshots = {}; }
    // A view can be created while Herdr is checking a layout; timers must still
    // be registered or the panel stays frozen after that check.
    if (!checking()) this.refresh(cx);
    cx.timer.every(REFRESH_MS, (cx) => {
      if (this.closed || !shownHere()) return;
      const context = activeContext();
      if (!context || !this.data || this.key !== `${context.space.id}|${normalizePath(context.folder)}`) this.refresh(cx);
      else if (Date.now() - this.lastAt >= REFRESH_MS - 1000) this.refresh(cx, { quiet: true });
    });
    cx.timer.every(2_000, (cx) => {
      if (this.closed) return;
      const shown = shownHere();
      if (shown) {
        const context = activeContext();
        const key = context ? `${context.space.id}|${normalizePath(context.folder)}` : "";
        if (context && (this.key !== key || (!this.data && !this.fetching && this.phase !== "error"))) this.refresh(cx);
        else if (!this.wasShown && Date.now() - this.lastAt > 5_000) this.refresh(cx);
      }
      this.wasShown = shown;
    });
    cx.spawn(async (cx) => {
      try {
        for (;;) {
          const delivered = await nextCommand();
          if (this.closed) return;
          const command = delivered.includes(".") ? delivered.slice(delivered.lastIndexOf(".") + 1) : delivered;
          if (command === "snapshot") this.saveSnapshot(cx);
          else if (command === "compare") this.compareSnapshot(cx);
          else if (command === "refresh") this.manualRefresh(cx);
          else if (command === "clear") this.clearSnapshot(cx);
        }
      } catch {}
    });
  }

  close() {
    this.closed = true;
    this.seq++;
    this.stashToken = (this.stashToken ?? 0) + 1;
    this.stashDiff = null;
  }

  refresh(cx, { quiet = false, force = false } = {}) {
    if (this.closed || checking()) return;
    const context = activeContext();
    if (!context) {
      this.seq++;
      this.data = null;
      this.phase = "error";
      this.error = tr("No active Space or terminal folder", "没有活动的 Space 或终端目录");
      cx.notify();
      return;
    }
    if (context.machine) {
      this.seq++;
      this.data = null;
      this.phase = "error";
      this.error = tr("This panel checks local repositories only. Open a remote Space on that machine.", "此面板只检查本机仓库；远程 Space 请在该机器的 Herdr 中打开");
      cx.notify();
      return;
    }
    const key = `${context.space.id}|${normalizePath(context.folder)}`;
    if (!force && this.fetching && this.key === key) return;
    if (!force && quiet && this.data && this.key === key && Date.now() - this.lastAt < REFRESH_MS - 2_000) return;
    const token = ++this.seq;
    this.stashToken = (this.stashToken ?? 0) + 1;
    const changed = Boolean(this.key && this.key !== key);
    this.key = key;
    this.fetching = true;
    this.error = null;
    this.stashDiff = null;
    this.comparison = null;
    this.message = null;
    if (changed) this.data = null;
    this.phase = this.data ? "ready" : "loading";
    cx.notify();
    cx.spawn(async (cx) => {
      const started = Date.now();
      try {
        const data = await this.load(context.folder, context.branch, cx, token);
        if (this.closed || token !== this.seq) return;
        this.data = data;
        this.phase = "ready";
        this.lastAt = Date.now();
        this.duration = Date.now() - started;
        this.target = data.target;
        this.error = null;
      } catch (error) {
        if (this.closed || token !== this.seq) return;
        this.data = null;
        this.phase = "error";
        this.error = error?.message ? String(error.message) : String(error);
        this.lastAt = Date.now();
        this.duration = Date.now() - started;
      } finally {
        if (token === this.seq) {
          this.fetching = false;
          if (!this.closed) cx.notify();
        }
      }
    });
  }

  async load(folder, branchHint, cx, token) {
    const setStep = (msg) => {
      if (this.closed || token !== this.seq) return;
      this.loadStep = msg;
      cx.notify();
    };
    setStep(tr("Reading repository root", "读取仓库根目录"));
    const rootOut = await runGit(["rev-parse", "--show-toplevel"], folder);
    if (rootOut.code !== 0) throw new Error((rootOut.stderr || tr("Not a Git repository", "不是 Git 仓库")).trim());
    const root = rootOut.stdout.trim();
    const commonOut = await runGit(["rev-parse", "--path-format=absolute", "--git-common-dir"], root);
    if (commonOut.code !== 0) throw new Error((commonOut.stderr || tr("Cannot read the Git common directory", "无法读取 Git 公共目录")).trim());
    const commonDir = commonOut.stdout.trim();
    const identity = normalizePath(commonDir);
    setStep(tr("Reading status / worktrees / branches / stashes", "读取 status / worktrees / branches / stashes"));

    const [statusRaw, worktreeRaw, branchesRaw, stashRaw] = await Promise.all([
      gitText(["status", "--porcelain=v2", "--branch", "--untracked-files=all", "-z"], root),
      gitText(["worktree", "list", "--porcelain", "-z"], root),
      gitText(["for-each-ref", "--format=%(refname)%00%(objectname:short)%00%(upstream:short)%00%(upstream:track)%00%(worktreepath)%00%(HEAD)%00", "refs/heads", "refs/remotes"], root),
      gitText(["stash", "list", "--format=%gd%x09%ct%x09%cr%x09%gs"], root).catch(() => ""),
    ]);

    const status = parseStatus(statusRaw);
    const worktrees = parseWorktrees(worktreeRaw);
    setStep(tr(`Checking ${worktrees.length} worktree(s)`, `逐个检查 ${worktrees.length} 个 worktree`));
    const branches = parseBranches(branchesRaw);
    const stashes = parseStashes(stashRaw);
    const branchRows = branches.map((b) => b.local
      ? { ...b, remoteMatches: b.upstream ? [] : remoteMatchesFor(b.name, branches) }
      : b);
    const localBranches = branchRows.filter((b) => b.local);
    const targetExists = this.target && localBranches.some((b) => b.name === this.target);
    const target = targetExists
      ? this.target
      : (localBranches.find((b) => b.name === "main")?.name ??
         localBranches.find((b) => b.name === "master")?.name ??
         localBranches.find((b) => b.current)?.name ??
         localBranches[0]?.name ?? null);

    const allPaths = worktrees.map((w) => w.path);
    const worktreeRows = await mapLimit(worktrees, MAX_CONCURRENCY, async (w) => {
      const row = { ...w, counts: null, ahead: null, behind: null, unknown: null, agents: agentLabelsFor(w.path, allPaths) };
      if (w.prunable || w.bare || !w.path) {
        row.unknown = w.prunable
          ? tr("path marked prunable", "路径已标记 prunable")
          : w.bare ? tr("bare repository, no working tree", "bare 仓库，无工作区状态") : tr("path unknown", "路径未知");
        return row;
      }
      try {
        const raw = await gitText(["status", "--porcelain=v2", "--branch", "--untracked-files=all", "-z"], w.path);
        const s = parseStatus(raw);
        row.counts = s.counts;
        row.ahead = s.ahead;
        row.behind = s.behind;
        row.upstream = s.upstream;
        row.upstreamGone = s.upstreamGone;
        row.head = s.head || row.head;
        row.branch = s.branch || row.branch;
        row.remoteMatches = s.upstream ? [] : remoteMatchesFor(row.branch, branches);
      } catch (error) {
        row.unknown = tr(`Cannot read: ${error?.message ? String(error.message) : "unknown error"}`, `无法读取：${error?.message ? String(error.message) : "未知错误"}`);
      }
      return row;
    });

    setStep(tr(`Comparing ${localBranches.length} branch(es)`, `比较 ${localBranches.length} 个分支`));
    const withRelations = await mapLimit(localBranches.slice(0, this.classifyLimit ?? MAX_CLASSIFY), MAX_CONCURRENCY, async (b) => {
      try { return { ...b, relation: await relationFor(b.name, target, root) }; }
      catch (error) { return { ...b, relation: { kind: "unknown", detail: tr(`Query failed: ${error?.message ?? error}`, `查询失败：${error?.message ?? error}`) } }; }
    });
    const relationByName = new Map(withRelations.map((b) => [b.name, b.relation]));
    const branchRowsWithRelations = branchRows.map((b) => ({
      ...b,
      relation: b.local ? (relationByName.get(b.name) ?? { kind: "unknown", detail: tr("unclassified (concurrency limit reached)", "未分类（超过并发上限）") }) : null,
    }));

    setStep(tr("Reading unpushed commits", "读取未推送提交"));
    let unpushed = null;
    if (status.upstream && !status.upstreamGone) {
      const r = await Promise.race([
        runGit(["log", "--format=%H%x09%s", `${status.upstream}..HEAD`], root),
        cx.sleep(3000).then(() => ({ code: -1, stdout: "", stderr: "git log timed out" })),
      ]);
      if (r.code === 0) unpushed = parseUnpushed(r.stdout);
    }

    return {
      identity,
      root,
      commonDir,
      folder,
      branch: status.detached ? null : (status.branch ?? branchHint ?? null),
      head: status.head,
      upstream: status.upstream,
      ahead: status.ahead,
      behind: status.behind,
      upstreamGone: status.upstreamGone,
      status,
      worktrees: worktreeRows,
      branches: branchRowsWithRelations,
      remoteMatches: status.upstream ? [] : remoteMatchesFor(status.branch, branches),
      target,
      stashes,
      unpushed,
      fetchedAt: Date.now(),
      source: "local git",
    };
  }

  setTarget(name, cx) {
    if (!name || name === this.target) return;
    this.target = name;
    this.refresh(cx, { force: true });
  }

  manualRefresh(cx) {
    this.refresh(cx, { force: true });
  }

  saveSnapshot(cx) {
    if (!this.data) return;
    const snap = capture(this.data);
    const id = this.data.identity;
    const prev = this.snapshots[id];
    this.snapshots[id] = snap;
    try {
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(this.snapshots));
    } catch (error) {
      if (prev === undefined) delete this.snapshots[id];
      else this.snapshots[id] = prev;
      this.message = tr(`Cannot save snapshot: ${error?.message ?? error}`, `无法保存快照：${error?.message ?? error}`);
      cx.notify();
      return;
    }
    this.comparison = null;
    this.message = tr(`Saved baseline at ${formatTime(snap.at)}`, `已保存 ${formatTime(snap.at)} 的基线`);
    cx.notify();
  }

  showMoreBranches(cx) {
    this.branchLimit += BRANCH_PAGE;
    cx.notify();
  }

  showMoreRemotes(cx) {
    this.remoteLimit += REMOTE_PAGE;
    cx.notify();
  }

  showMoreRelations(cx) {
    this.classifyLimit += RELATION_PAGE;
    this.refresh(cx, { force: true });
  }

  compareSnapshot(cx) {
    if (!this.data) return;
    const before = this.snapshots[this.data.identity];
    if (!before) { this.message = tr("This repository has no snapshot yet", "此仓库还没有快照"); cx.notify(); return; }
    if (before.identity !== this.data.identity) { this.message = tr("The snapshot belongs to a different repository", "快照绑定的仓库与当前仓库不一致"); this.comparison = null; cx.notify(); return; }
    this.comparison = compareSnapshots(before, capture(this.data));
    this.message = tr(`Comparing baseline from ${formatTime(before.at)}`, `比较 ${formatTime(before.at)} 的基线`);
    cx.notify();
  }

  clearSnapshot(cx) {
    if (!this.data) return;
    const id = this.data.identity;
    const prev = this.snapshots[id];
    delete this.snapshots[id];
    try {
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(this.snapshots));
    } catch (error) {
      if (prev !== undefined) this.snapshots[id] = prev;
      this.message = tr(`Cannot clear snapshot: ${error?.message ?? error}`, `无法清除快照：${error?.message ?? error}`);
      cx.notify();
      return;
    }
    this.comparison = null;
    this.message = tr("Cleared this repository's snapshot", "已清除此仓库的快照");
    cx.notify();
  }

  showStashDiff(stash, cx) {
    this.stashToken = (this.stashToken ?? 0) + 1;
    if (this.stashDiff?.ref === stash.ref) { this.stashDiff = null; cx.notify(); return; }
    const token = this.stashToken;
    const root = this.data?.root;
    this.stashDiff = { ref: stash.ref, text: tr("Reading…", "读取中…") };
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await runGit(["stash", "show", "--no-ext-diff", "--no-textconv", "--unified=3", stash.ref], root);
        if (this.closed || token !== this.stashToken || this.data?.root !== root) return;
        if (r.code !== 0) this.stashDiff = { ref: stash.ref, text: (r.stderr || tr("Cannot read the stash diff", "无法读取 stash diff")).trim() };
        else this.stashDiff = { ref: stash.ref, text: r.stdout.slice(0, 200_000) };
      } catch (error) {
        if (this.closed || token !== this.stashToken || this.data?.root !== root) return;
        this.stashDiff = { ref: stash.ref, text: String(error?.message ?? error) };
      }
      cx.notify();
    });
  }

  render(cx) {
    const t = theme();
    return v_flex()
      .id("repository-health")
      .size_full()
      .min_w(0)
      .min_h(0)
      .overflow_hidden()
      .bg(t.background)
      .text_color(t.foreground)
      .text_size(12.5)
      .rounded(10)
      .border_1()
      .border_color(t.border)
      .child(this.header(t, cx))
      .child(this.body(t, cx));
  }

  header(t, cx) {
    return h_flex().h(42).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
      .child(div().flex_1().min_w(0).truncate().child("Repository Health"))
      .child(this.button(tr("Refresh", "刷新"), t, () => this.manualRefresh(cx), "repo-health-refresh"))
      .child(div().w(7).h(7).flex_none().rounded(99).bg(this.phase === "ready" ? t.done : this.phase === "error" ? t.blocked : t.working));
  }

  body(t, cx) {
    if (this.phase === "error") {
      return v_flex().flex_1().p(14).gap(8)
        .child(div().text_color(t.blocked).child(tr("Cannot read repository state", "无法读取仓库状态")))
        .child(div().text_color(t.muted).child(this.error ?? tr("Unknown error", "未知错误")))
        .child(this.button(tr("Retry", "重试"), t, () => this.manualRefresh(cx), "repo-health-retry"));
    }
    if (!this.data) {
      return v_flex().flex_1().p(14).gap(6)
        .child(div().text_color(t.muted).child(tr("Reading local Git data…", "正在读取本地 Git 数据…")))
        .child(div().text_color(t.dim).text_size(11).child(this.loadStep ?? tr("Initializing", "初始化")))
        .child(div().text_color(t.dim).text_size(11).child(contextText()));
    }
    const d = this.data;
    const body = v_flex().id("repo-health-scroll").flex_1().min_h(0).min_w(0).overflow_y_scrollbar().track_scroll(this.scroll).p(12).gap(12);
    body.child(this.overview(t, d));
    body.child(this.worktreesSection(t, d, cx));
    body.child(this.branchesSection(t, d, cx));
    body.child(this.stashesSection(t, d, cx));
    body.child(this.snapshotSection(t, d, cx));
    return body;
  }

  overview(t, d) {
    const c = d.status.counts;
    const up = upstreamLabel(d);
    const ab = aheadBehindLabel(d);
    return v_flex().gap(6).p(8).rounded(8).bg(t.surface).border_1().border_color(t.border)
      .child(h_flex().gap(6).items_center().child(this.badge(d.branch ?? "detached", t.accent)).child(div().text_color(t.dim).text_size(11).child(shortHead(d.head))).child(div().flex_1()).child(div().text_color(t.muted).text_size(11).child(ab)))
      .child(div().min_w(0).truncate().tooltip(d.root).text_color(t.muted).child(d.root))
      .child(h_flex().gap(10).child(this.metric(tr("Staged", "暂存"), c.staged, t.working)).child(this.metric(tr("Unstaged", "未暂存"), c.unstaged, t.blocked)).child(this.metric(tr("Untracked", "未跟踪"), c.untracked, t.muted)).child(this.metric(tr("Conflicts", "冲突"), c.conflict, c.conflict ? t.blocked : t.dim)))
      .child(h_flex().gap(10).child(div().text_color(t.dim).text_size(11).child(`Upstream ${up}`)).child(div().text_color(t.dim).text_size(11).child(`Stash ${d.stashes.length}`)).child(div().text_color(t.dim).text_size(11).child(`Worktrees ${d.worktrees.length}`)))
      .child(div().text_color(t.dim).text_size(10.5).child(tr(`Local Git · refreshed ${formatTime(d.fetchedAt)} · ${this.duration ?? "?"} ms · remote-tracking refs may be stale`, `本地 Git · 刷新 ${formatTime(d.fetchedAt)} · ${this.duration ?? "?"} ms · remote-tracking refs 可能过期`)));
  }

  metric(label, value, color) {
    return h_flex().gap(3).items_center().child(div().text_color(color).text_size(11).child(String(value))).child(div().text_color(theme().dim).text_size(10.5).child(label));
  }

  sectionTitle(title, count, t) {
    return h_flex().h(22).flex_none().items_center().gap(6).child(div().text_color(t.foreground).text_size(12).child(title)).when(count !== undefined, (el) => el.child(this.badge(String(count), t.muted)));
  }

  worktreesSection(t, d, cx) {
    const list = v_flex().gap(6);
    for (const w of d.worktrees) {
      const flags = [w.locked ? "locked" : null, w.detached ? "detached" : null, w.prunable ? "prunable" : null, w.bare ? "bare" : null].filter(Boolean);
      const counts = w.counts;
      const state = w.unknown ? w.unknown : counts
        ? tr(`staged ${counts.staged} · unstaged ${counts.unstaged} · untracked ${counts.untracked}${counts.conflict ? ` · conflicts ${counts.conflict}` : ""}`, `暂存 ${counts.staged} · 未暂存 ${counts.unstaged} · 未跟踪 ${counts.untracked}${counts.conflict ? ` · 冲突 ${counts.conflict}` : ""}`)
        : tr("unknown", "未知");
      const ab = w.unknown ? tr("unknown", "未知") : aheadBehindLabel(w);
      list.child(v_flex().gap(2).p(7).rounded(6).bg(w.path === d.root ? t.raised : t.surface).border_1().border_color(t.border)
        .child(h_flex().gap(5).items_center().child(div().flex_1().min_w(0).truncate().child(w.branch ?? (w.detached ? "detached HEAD" : "unknown")))
          .child(this.badge(w.path === d.root ? tr("current", "当前") : "worktree", w.path === d.root ? t.done : t.muted)))
        .child(div().min_w(0).truncate().tooltip(w.path).text_color(t.muted).text_size(10.5).child(w.path))
        .when(flags.length > 0, (el) => el.child(div().text_color(t.blocked).text_size(10).child(flags.join(" · "))))
        .child(div().text_color(t.dim).text_size(10.5).child(state))
        .child(h_flex().gap(8).child(div().text_color(t.dim).text_size(10.5).child(shortHead(w.head))).child(div().text_color(t.dim).text_size(10.5).child(ab)))
        .when(Boolean(w.lockedReason), (el) => el.child(div().text_color(t.dim).text_size(10.5).child(tr(`Locked: ${w.lockedReason}`, `锁定原因：${w.lockedReason}`))))
        .when(Boolean(w.prunableReason), (el) => el.child(div().text_color(t.dim).text_size(10.5).child(tr(`Prunable: ${w.prunableReason}`, `可清理：${w.prunableReason}`))))
        .child(div().text_color(t.dim).text_size(10.5).child(w.agents.length ? `Agent: ${w.agents.join(" · ")}` : tr("Agent: unknown (no reliable cwd link)", "Agent: 未知（无可靠 cwd 关联）"))));
    }
    if (!d.worktrees.length) list.child(div().text_color(t.muted).child(tr("No worktree records", "没有 worktree 记录")));
    return v_flex().gap(6).child(this.sectionTitle("Worktrees", d.worktrees.length, t)).child(div().text_color(t.dim).text_size(10.5).child(tr("Source: git worktree list --porcelain -z; inaccessible paths are not shown as clean", "数据源 git worktree list --porcelain -z；不可访问的路径不会显示为 clean"))).child(list);
  }

  branchesSection(t, d, cx) {
    const locals = d.branches.filter((b) => b.local);
    const remotes = d.branches.filter((b) => b.remote);
    const branchLimit = this.branchLimit ?? BRANCH_PAGE;
    const remoteLimit = this.remoteLimit ?? REMOTE_PAGE;
    const classifyLimit = this.classifyLimit ?? MAX_CLASSIFY;
    const list = v_flex().gap(3);
    for (const b of locals.slice(0, branchLimit)) {
      const rel = b.relation;
      const color = rel?.kind === "target" ? t.accent : rel?.kind === "ancestor" ? t.done : rel?.kind === "unmerged" ? t.working : rel?.kind === "patch-equivalent" ? t.blocked : t.dim;
      const short = rel?.kind === "target" ? tr("base", "基准") : rel?.kind === "ancestor" ? tr("ancestor", "祖先") : rel?.kind === "unmerged" ? tr("unmerged", "未合并") : rel?.kind === "patch-equivalent" ? tr("patch", "补丁") : tr("unknown", "未知");
      const upstream = upstreamLabel(b);
      list.child(v_flex().id(`repo-health-branch-${b.name}`).gap(1).px(4).py(3).rounded(4).cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.setTarget(b.name, cx))
        .child(h_flex().gap(5).items_center()
          .child(div().w(8).flex_none().text_color(b.current ? t.done : t.dim).child(b.current ? "●" : ""))
          .child(div().flex_1().min_w(0).truncate().text_color(b.name === d.target ? t.foreground : t.muted).child(b.name))
          .when(Boolean(b.worktree), (el) => el.child(this.badge("WT", t.muted)))
          .child(this.badge(short, color)))
        .child(h_flex().gap(6).items_center()
          .child(div().flex_1().min_w(0).truncate().text_color(t.dim).text_size(10.5).child(upstream))
          .child(div().text_size(10.5).text_color(t.dim).child(aheadBehindLabel(b)))));
    }
    if (locals.length > branchLimit) {
      list.child(this.button(tr(`Show more local branches (${locals.length - branchLimit} left)`, `显示更多本地分支（还有 ${locals.length - branchLimit}）`), t, () => this.showMoreBranches(cx), "repo-health-more-branches"));
    }
    if (locals.length > classifyLimit) {
      list.child(h_flex().gap(6).items_center()
        .child(div().flex_1().text_color(t.dim).text_size(10.5).child(tr(`Merge state is computed for the first ${classifyLimit} local branches`, `合并状态仅计算前 ${classifyLimit} 个本地分支`)))
        .child(this.button(tr("Compute more", "计算更多"), t, () => this.showMoreRelations(cx), "repo-health-more-relations")));
    }
    const remoteList = v_flex().gap(2);
    for (const b of remotes.slice(0, remoteLimit)) {
      remoteList.child(h_flex().h(20).gap(6).items_center().child(div().flex_1().min_w(0).truncate().text_color(t.muted).text_size(10.5).child(b.name)).child(div().text_color(t.dim).text_size(10).child(shortHead(b.head))));
    }
    if (remotes.length > remoteLimit) {
      remoteList.child(this.button(tr(`Show more remote branches (${remotes.length - remoteLimit} left)`, `显示更多远程分支（还有 ${remotes.length - remoteLimit}）`), t, () => this.showMoreRemotes(cx), "repo-health-more-remotes"));
    }
    return v_flex().gap(6)
      .child(this.sectionTitle("Branches", locals.length, t))
      .child(h_flex().gap(5).child(div().text_color(t.dim).text_size(10.5).child(tr("Comparison base", "比较基准"))) .child(this.badge(d.target ?? tr("no local branch", "无本地分支"), t.accent)).child(div().text_color(t.dim).text_size(10.5).child(tr("Click a local branch to switch", "点击本地分支切换"))))
      .child(list)
      .when(remotes.length > 0, (el) => el.child(div().text_color(t.dim).text_size(10.5).child(tr("Remote-tracking refs (local cache; may be stale)", "远程跟踪引用（本地缓存，可能过期）"))).child(remoteList))
      .child(div().text_color(t.dim).text_size(10).child(tr("No upstream ≠ unpushed; unpushed is computed only when an upstream is comparable. Merged in Git ancestry ≠ PR merged; squash/rebase shows patch equivalence only and is not proof of safe deletion. See Branch PR for PR state.", "无 upstream ≠ 未推送；未推送只在可比较 upstream 时计算。Git 祖先已合并 ≠ PR 已合并；squash/rebase 仅显示补丁等价，不能据此判定可安全删除。PR 状态由 Branch PR 查看。")));
  }

  stashesSection(t, d, cx) {
    const list = v_flex().gap(3);
    for (const s of d.stashes) {
      const open = this.stashDiff?.ref === s.ref;
      list.child(v_flex().gap(4).p(6).rounded(6).bg(t.surface).border_1().border_color(t.border)
        .child(h_flex().gap(6).items_center().child(div().text_color(t.foreground).text_size(11).child(s.ref)).child(div().flex_1().min_w(0).truncate().text_color(t.muted).text_size(10.5).child(s.summary)).child(this.button(open ? tr("Collapse", "收起") : "Diff", t, () => this.showStashDiff(s, cx), `repo-health-stash-${s.ref.replace(/[^a-zA-Z0-9]/g, "-")}`)))
        .child(div().text_color(t.dim).text_size(10).child(`${s.relative ?? formatTime(s.created * 1000)}${s.branch ? tr(` · original branch ${s.branch}`, ` · 原分支 ${s.branch}`) : ""}`))
        .when(open, (el) => el.child(div().when(true, (x) => x.p(6).rounded(4).bg(t.background).text_size(10).text_color(t.muted).child(this.stashDiff?.text ?? tr("Reading…", "读取中…"))))));
    }
    return v_flex().gap(6).child(this.sectionTitle("Stashes", d.stashes.length, t)).child(div().text_color(t.dim).text_size(10.5).child(tr("Repository-level data; not counted per worktree", "仓库级数据，不按 Worktree 重复统计"))).when(d.stashes.length === 0, (el) => el.child(div().text_color(t.muted).text_size(11).child(tr("No stashes", "没有 stash")))).when(d.stashes.length > 0, (el) => el.child(list));
  }

  snapshotSection(t, d, cx) {
    const snap = this.snapshots[d.identity];
    const rows = v_flex().gap(4);
    if (snap) rows.child(div().text_color(t.muted).text_size(10.5).child(tr(`Baseline ${formatTime(snap.at)} · ${snap.root}`, `基线 ${formatTime(snap.at)} · ${snap.root}`)));
    if (this.comparison) {
      const c = this.comparison;
      const line = (label, x) => `${label}: +${x.added.length} / -${x.removed.length} / ~${x.changed?.length ?? 0}`;
      rows.child(div().text_color(t.dim).text_size(10.5).child(line(tr("files", "文件"), c.files)));
      rows.child(div().text_color(t.dim).text_size(10.5).child(line("Worktrees", c.worktrees)));
      rows.child(div().text_color(t.dim).text_size(10.5).child(line("Branches", c.branches)));
      rows.child(div().text_color(t.dim).text_size(10.5).child(line("Stashes", { added: c.stashes.added, removed: c.stashes.removed, changed: [] })));
      if (d.unpushed && snap.unpushed) rows.child(div().text_color(t.dim).text_size(10.5).child(line(tr("unpushed commits", "未推送提交"), { ...c.unpushed, changed: [] })));
      const details = [];
      for (const [label, x] of [[tr("files", "文件"), c.files], ["Worktree", c.worktrees], [tr("branches", "分支"), c.branches]]) {
        for (const item of x.added.slice(0, 5)) details.push(`+ ${label} ${item}`);
        for (const item of x.removed.slice(0, 5)) details.push(`- ${label} ${item}`);
        for (const item of (x.changed ?? []).slice(0, 5)) details.push(`~ ${label} ${item}`);
      }
      if (details.length) rows.child(div().text_color(t.muted).text_size(10).child(details.join("\n")));
    }
    return v_flex().gap(6).p(8).rounded(8).bg(t.surface).border_1().border_color(t.border)
      .child(this.sectionTitle(tr("Cleanup acceptance snapshot", "清理验收快照"), undefined, t))
      .child(div().text_color(t.dim).text_size(10.5).child(tr("Records evidence only; performs no cleanup. Snapshots are bound to the Git common directory.", "只记录证据，不执行清理；快照绑定 Git 公共目录。")))
      .when(Boolean(this.message), (el) => el.child(div().text_color(t.muted).text_size(10.5).child(this.message)))
      .child(h_flex().gap(6).child(this.button(tr("Save snapshot", "保存快照"), t, () => this.saveSnapshot(cx), "repo-health-save")).child(this.button(tr("Compare", "比较"), t, () => this.compareSnapshot(cx), "repo-health-compare")).child(this.button(tr("Clear", "清除"), t, () => this.clearSnapshot(cx), "repo-health-clear")))
      .child(rows);
  }

  badge(text, color) {
    return div().flex_none().px(5).py(1).rounded(4).border_1().border_color(color).text_color(color).text_size(10).child(String(text));
  }

  button(label, t, onClick, id) {
    return h_flex().id(id).h(22).px(6).flex_none().items_center().rounded(4).border_1().border_color(t.border).text_color(t.muted).text_size(10.5).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => { cx.stop_propagation(); onClick(); }).child(label);
  }
}

function contextText() {
  const c = activeContext();
  if (!c) return tr("No active Space", "没有活动 Space");
  return `${c.space.name} · ${c.folder}`;
}
