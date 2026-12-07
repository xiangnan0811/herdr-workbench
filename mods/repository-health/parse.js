// Pure parsers for Repository Health. No Herdr or filesystem access here.
// All Git data comes from `git` porcelain/NUL output; these functions only turn
// that text into rows the view can draw.

export function splitRecords(raw, separator = "\0") {
  return String(raw ?? "")
    .split(separator)
    .filter((part) => part.length > 0);
}

// `git worktree list --porcelain -z` separates records with a double NUL.
// A field such as `locked reason with spaces` is one NUL-delimited field.
export function parseWorktrees(raw) {
  const records = [];
  for (const record of String(raw ?? "").split("\0\0")) {
    if (!record.trim()) continue;
    const fields = record.split("\0").filter(Boolean);
    const item = {
      path: "",
      head: null,
      branch: null,
      detached: false,
      bare: false,
      locked: false,
      lockedReason: null,
      prunable: false,
      prunableReason: null,
    };
    for (const field of fields) {
      if (field.startsWith("worktree ")) item.path = field.slice(9);
      else if (field.startsWith("HEAD ")) item.head = field.slice(5);
      else if (field.startsWith("branch ")) item.branch = field.slice(7).replace(/^refs\/heads\//, "");
      else if (field === "detached") item.detached = true;
      else if (field === "bare") item.bare = true;
      else if (field === "locked") item.locked = true;
      else if (field.startsWith("locked ")) {
        item.locked = true;
        item.lockedReason = field.slice(7);
      } else if (field === "prunable") item.prunable = true;
      else if (field.startsWith("prunable ")) {
        item.prunable = true;
        item.prunableReason = field.slice(9);
      }
    }
    if (item.path) records.push(item);
  }
  return records;
}

function pathAfter(token, prefixLength) {
  return token.length > prefixLength ? token.slice(prefixLength) : "";
}

// `git status --porcelain=v2 --branch -z --untracked-files=all`.
// A record can be one NUL token (`1 ...`) or two (`2 ...` plus original path).
export function parseStatus(raw) {
  const result = {
    branch: null,
    detached: false,
    head: null,
    upstream: null,
    ahead: null,
    behind: null,
    upstreamGone: false,
    counts: { staged: 0, unstaged: 0, untracked: 0, conflict: 0 },
    files: [],
  };
  const tokens = String(raw ?? "").split("\0");
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;
    if (token.startsWith("# branch.oid ")) result.head = token.slice(13).trim();
    else if (token.startsWith("# branch.head ")) {
      const head = token.slice(14).trim();
      result.detached = head === "(detached)";
      result.branch = result.detached ? null : head;
    } else if (token.startsWith("# branch.upstream ")) result.upstream = token.slice(18).trim();
    else if (token.startsWith("# branch.ab ")) {
      const m = /\+(\d+)\s+-(\d+)/.exec(token);
      if (m) {
        result.ahead = Number(m[1]);
        result.behind = Number(m[2]);
      }
    } else if (token.startsWith("# branch.upstream")) {
      // Older Git may spell a missing upstream header differently.
      result.upstream = token.slice(18).trim() || null;
    } else if (token.startsWith("1 ")) {
      const parts = token.split(" ");
      const xy = parts[1] ?? "..";
      const path = parts.slice(8).join(" ");
      const entry = { x: xy[0] ?? ".", y: xy[1] ?? ".", path, origPath: null, kind: "tracked" };
      addChange(result, entry);
    } else if (token.startsWith("2 ")) {
      const parts = token.split(" ");
      const xy = parts[1] ?? "..";
      const path = parts.slice(9).join(" ");
      const origPath = tokens[i + 1] && !tokens[i + 1].startsWith("1 ") && !tokens[i + 1].startsWith("2 ") && !tokens[i + 1].startsWith("u ") && !tokens[i + 1].startsWith("? ") ? tokens[++i] : null;
      const entry = { x: xy[0] ?? ".", y: xy[1] ?? ".", path, origPath, kind: "renamed" };
      addChange(result, entry);
    } else if (token.startsWith("u ")) {
      const parts = token.split(" ");
      const xy = parts[1] ?? "..";
      const path = parts.slice(10).join(" ");
      addChange(result, { x: xy[0] ?? ".", y: xy[1] ?? ".", path, origPath: null, kind: "conflict" });
    } else if (token.startsWith("? ")) {
      const path = pathAfter(token, 2);
      result.counts.untracked++;
      result.files.push({ x: "?", y: "?", path, origPath: null, kind: "untracked" });
    }
  }
  if (result.upstream && result.ahead === null) result.upstreamGone = true;
  return result;
}

function addChange(result, entry) {
  const conflict = entry.kind === "conflict" || (entry.x === "U" || entry.y === "U" || (entry.x === "A" && entry.y === "A") || (entry.x === "D" && entry.y === "D"));
  if (conflict) {
    result.counts.conflict++;
    entry.kind = "conflict";
    result.files.push(entry);
    return;
  }
  if (entry.x !== "." && entry.x !== " ") result.counts.staged++;
  if (entry.y !== "." && entry.y !== " ") result.counts.unstaged++;
  result.files.push(entry);
}

export function parseTrack(track) {
  const text = String(track ?? "");
  if (/\[gone\]/.test(text)) return { gone: true, ahead: null, behind: null };
  const ahead = /ahead (\d+)/.exec(text);
  const behind = /behind (\d+)/.exec(text);
  return {
    gone: false,
    ahead: ahead ? Number(ahead[1]) : 0,
    behind: behind ? Number(behind[1]) : 0,
  };
}

// One ref per line, fields separated by NUL. Ref names cannot contain newlines.
export function parseBranches(raw) {
  const rows = [];
  for (const line of String(raw ?? "").split("\n")) {
    if (!line) continue;
    const fields = line.split("\0");
    const ref = fields[0];
    if (!ref) continue;
    const local = ref.startsWith("refs/heads/");
    const remote = ref.startsWith("refs/remotes/");
    if (!local && !remote) continue;
    const name = ref.replace(/^refs\/heads\//, "").replace(/^refs\/remotes\//, "");
    if (remote && name.endsWith("/HEAD")) continue;
    const upstream = fields[2] || null;
    const track = parseTrack(fields[3]);
    rows.push({
      ref,
      name,
      local,
      remote,
      head: fields[1] || null,
      upstream,
      track: fields[3] || "",
      ahead: upstream ? track.ahead : null,
      behind: upstream ? track.behind : null,
      gone: track.gone,
      worktree: fields[4] || null,
      current: fields[5] === "*",
    });
  }
  return rows;
}

export function parseStashes(raw) {
  const rows = [];
  for (const line of String(raw ?? "").split("\n")) {
    if (!line) continue;
    const fields = line.split("\t");
    const ref = fields[0];
    if (!ref) continue;
    const summary = fields.slice(3).join("\t");
    const branch = /^(?:WIP on|On) ([^:]+):/.exec(summary)?.[1] ?? null;
    rows.push({
      ref,
      created: fields[1] ? Number(fields[1]) : null,
      relative: fields[2] || null,
      summary,
      branch,
    });
  }
  return rows;
}

export function parseUnpushed(raw) {
  return String(raw ?? "")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const tab = line.indexOf("\t");
      if (tab < 0) return { hash: line, subject: "" };
      return { hash: line.slice(0, tab), subject: line.slice(tab + 1) };
    });
}

export function countLabel(n) {
  return Number.isFinite(n) ? String(n) : "?";
}
