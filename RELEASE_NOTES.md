# herdr-workbench v0.2.0 — release notes

**First public release:** [xiangnan0811/herdr-workbench](https://github.com/xiangnan0811/herdr-workbench).

## First public release

`herdr-workbench` is a multi-agent engineering workbench for Herdr. It keeps
Spaces, agent status, and a terminal together, then opens Files, Changes, PR,
Health, and Git Graph with one shortcut. It was extracted from a working Herdr
App 0.1.20 configuration; the layout is not a redesign.

### Highlights

- **Parallel agents:** Spaces and a status inbox for working, blocked, done, and
  idle agents, with project/worktree context, filters, pins, and snooze.
- **One-key panels:** `Ctrl+Alt+1`–`4` for Files, Changes, PR, Health;
  `Ctrl+Alt+5` for Git Graph; `Ctrl+Alt+0` to hide the review stack.
- **Git visibility:** all worktrees, local and remote-tracking branches, stashes,
  upstreams, ahead/behind counts, and unpushed commits.
- **Read-only cleanup acceptance:** save a Repository Health baseline, compare it
  after an agent finishes, and review the delta. Nothing is deleted.
- **Optional integration:** OMP can rename tabs when present; the layout,
  terminal, and every panel work without OMP, `gh`, Go, or the recommended font.
- **Non-destructive install:** existing layouts, mods, and key sections are kept;
  collisions can be installed under namespaced copies.

### Included

One layout, eleven mods, six layout-scoped shortcuts, upstream pins, patches,
tests, CI, install/update/uninstall tools, and English/Chinese documentation.

### Compatibility

**Validated:** Linux x86_64, Herdr App 0.1.20, Node.js 20+ for tests/tools.

**Unverified:** macOS, Windows/WSL, Wayland, and other Herdr versions. Live PR/CI
data was not exercised. The documented degradation paths are not supported
claims for those platforms. See `docs/COMPATIBILITY.md`.

### Verification

- 25/25 Node tests pass.
- All 11 mods pass the real `herdr-app 0.1.20` check.
- All eight upstream patches apply to their pinned trees and reproduce `mods/`.
- Layout, keys, integrity, license, and notice checks pass.
- Working-tree and Git-history privacy scans pass.
- Isolated install/uninstall, missing-Go, and native Gallery collision flows pass.
- An isolated launch without `gh` or OMP, without a helper build, and with
  nonexistent configured fonts opened the workbench and reported no UI errors.

### Security

Mods can run local commands (`git`, `gh`, notification/open commands) and read
files in repositories you open. There is no telemetry. Git Graph checks GitHub
releases at most once per day; Branch PR uses the machine's existing `gh` login.
Read `docs/SECURITY.md` before installing on a shared machine.

### Installing

Follow `RECIPE.md` through the Herdr Gallery/Agent flow, or use the optional
`tools/install.mjs` as described in `README.md`. The native flow copies the
layout and mod folders, merges only the workbench key section, checks every mod,
and leaves existing user files in place.

### Licensing

Original work is Apache-2.0. Third-party mods retain their licenses and
copyrights; see `THIRD_PARTY_NOTICES.md`. The unlicensed OMP Auto Tabs project is
a behavioral reference only; no code from it is included.

### Known issues

- No live PR/CI data was exercised.
- Go was not removed from PATH during the GUI launch; the helper was skipped and
  missing-Go installation behavior is tested separately.
- The OS-level no-font case, macOS, Windows/WSL, Wayland, and other Herdr
  versions were not exercised.
- The t3-inbox upstream license names no copyright holder.
- The `herdr-layout` Gallery listing may take up to an hour and is not a code
  review or an endorsement.
