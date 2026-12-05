# Repository Health: standalone capability

`mods/repository-health` is an original, read-only engineering check for the
active terminal's repository. It is included in the workbench but is designed so
it can later ship as an independent Gallery Mod without maintaining a second
copy of its source.

## Self-containment

- Imports only `gpui-kit`, `gpui-base`, and `herdr`.
- Imports no other workbench mod.
- Uses its own localStorage key: `repository-health.snapshots`.
- Has no helper binary, no network access, and no build step.
- `mod.json` exposes palette commands and `place: "none"`; a layout decides where
  to show the panel.

The five files are `main.js`, `parse.js`, `i18n.js`, `mod.json`, and
`SOURCE.md`. The pure parsers in `parse.js` and the string catalog in `i18n.js`
have no Herdr or filesystem access and can be unit-tested independently.

## What it reads

It runs local Git queries with `--no-optional-locks` and a short timeout:

- `git rev-parse` for the repository root and common directory;
- `git status --porcelain=v2` for the active and each worktree;
- `git worktree list --porcelain -z`;
- `git for-each-ref` for local and remote-tracking branches;
- `git stash list` and `git stash show` on demand;
- `git merge-base --is-ancestor` and `git cherry` for branch relations;
- `git log <upstream>..HEAD` for unpushed commits when an upstream exists.

It never fetches, pulls, commits, resets, cleans, prunes, deletes, or creates a
worktree. It does not call `gh`; PR state belongs to Branch PR.

## What it shows

- Worktrees with branch, HEAD, dirty counts, upstream/ahead/behind, flags, and
  associated agent labels when a reliable cwd mapping exists.
- Local branches with upstream, ahead/behind, worktree marker, and a relation to
  the comparison target (`target`, `ancestor`, `unmerged`, `patch-equivalent`,
  or `unknown`).
- Remote-tracking refs, explicitly labeled as a local cache that may be stale.
- Stashes and their diffs on demand.
- A snapshot/comparison feature for cleanup acceptance: save a baseline, compare
  later, and see added/removed/changed files, worktrees, branches, stashes, and
  unpushed commits. Snapshots are evidence only; they do not delete anything.

The UI copy defaults to **English** in this public package. A layout can pass
`props.language` as `zh-CN` or `zh` to show Simplified Chinese; unknown values
fall back to English. There is no i18n framework and no additional dependency.
The personal reference layout may keep Chinese copy locally; the public layout
does not force it.

```json
{ "mod": "repository-health", "props": { "language": "zh-CN" } }
```

## Standalone install

Copy the directory into a Herdr config home and run the check:

```sh
mkdir -p "$HERDR_APP_HOME/mods"   # or ~/.config/herdr-app/mods
cp -R mods/repository-health "$HERDR_APP_HOME/mods/"
HERDR_APP_HOME="$HERDR_APP_HOME" herdr-app check
```

To show it, add a panel whose content is `{"mod": "repository-health"}` to a
layout, or use the workbench layout. The palette commands
`repository-health.snapshot`, `.compare`, and `.refresh` work once the mod is
loaded.

## Future Gallery Mod

A standalone repository can contain this directory as its root, with its own
`mod.json`, `LICENSE`, `NOTICE`, README, tests, and a small preview. The
workbench can then depend on that published mod instead of carrying a second
source copy.

Migration rules:

1. Move, do not copy, `main.js`, `parse.js`, `i18n.js`, and `mod.json`.
2. Keep the localStorage key stable so existing snapshots survive.
3. Move the parser and language tests with the code.
4. Update `maintenance/mods-manifest.json`, `upstream-lock.json`, and the layout
   only after the standalone package passes `herdr-app check`.
5. Do not keep the workbench copy as a vendored duplicate.

## Limitations

- Local Git only; remote Spaces show an explicit unsupported message.
- Remote-tracking refs may be stale; the panel says so.
- “Git ancestor” is not the same as “PR merged”.
- `patch-equivalent` is evidence, **not** permission to delete a branch.
- Branch classification is capped (24 by default, then “calculate more”).
- Snapshot comparison is per repository identity (Git common dir), not per
  worktree.
