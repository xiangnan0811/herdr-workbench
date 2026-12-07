import test from "node:test";
import assert from "node:assert/strict";
import {
  parseBranches,
  parseStashes,
  parseStatus,
  parseUnpushed,
  parseWorktrees,
} from "../mods/repository-health/parse.js";

test("parses porcelain v2 status, untracked, and conflicts", () => {
  const raw = [
    "# branch.oid abc123",
    "# branch.head main",
    "# branch.upstream origin/main",
    "# branch.ab +2 -1",
    "1 .M N... 100644 100644 100644 h1 h2 src/a.js",
    "? notes.md",
    "u UU N... 100644 100644 100644 100644 h1 h2 h3 conflict.txt",
    "",
  ].join("\0");
  const status = parseStatus(raw);
  assert.equal(status.branch, "main");
  assert.equal(status.upstream, "origin/main");
  assert.equal(status.ahead, 2);
  assert.equal(status.behind, 1);
  assert.deepEqual(status.counts, { staged: 0, unstaged: 1, untracked: 1, conflict: 1 });
  assert.deepEqual(status.files.map((f) => f.path), ["src/a.js", "notes.md", "conflict.txt"]);
});

test("parses renamed status records and their original path", () => {
  const raw = "2 R. N... 100644 100644 100644 h1 h2 R100 new name.js\0old name.js\0";
  const status = parseStatus(raw);
  assert.equal(status.counts.staged, 1);
  assert.equal(status.files[0].path, "new name.js");
  assert.equal(status.files[0].origPath, "old name.js");
});

test("parses worktrees split by a double NUL", () => {
  const raw = "worktree /repo\0HEAD abc\0branch refs/heads/main\0\0worktree /repo/wt\0HEAD def\0detached\0locked reason here\0\0";
  const rows = parseWorktrees(raw);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].branch, "main");
  assert.equal(rows[1].detached, true);
  assert.equal(rows[1].locked, true);
  assert.equal(rows[1].lockedReason, "reason here");
});

test("parses branches, stashes, and unpushed commits", () => {
  const branches = parseBranches([
    "refs/heads/main\0abc\0origin/main\0[ahead 2, behind 1]\0\0*",
    "refs/remotes/origin/main\0def\0\0\0\0",
  ].join("\n"));
  assert.equal(branches[0].local, true);
  assert.equal(branches[0].ahead, 2);
  assert.equal(branches[0].current, true);
  assert.equal(branches[1].remote, true);

  const stashes = parseStashes("stash@{0}\t1700000000\t2 hours ago\tWIP on main: fix parser\n");
  assert.equal(stashes[0].branch, "main");
  assert.equal(stashes[0].created, 1700000000);

  const unpushed = parseUnpushed("abc123\tsubject\n");
  assert.deepEqual(unpushed[0], { hash: "abc123", subject: "subject" });
});

test("parseStatus treats detached HEAD as null branch and keeps initial oid", () => {
  const status = parseStatus("# branch.oid (initial)\0# branch.head (detached)\0");
  assert.equal(status.head, "(initial)");
  assert.equal(status.detached, true);
  assert.equal(status.branch, null);
});
