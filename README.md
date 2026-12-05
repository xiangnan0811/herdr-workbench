# herdr-workbench

A multi-agent engineering workbench for [Herdr](https://herdr.dev): manage
parallel agents, then open Files, Changes, PR, Health, and the Git graph without
losing the terminal. Built from a working Herdr App 0.1.20 layout, with
non-destructive install, update, and removal tooling.

![herdr-workbench layout](preview.png)

> **Status:** v0.2.0 public-release candidate, local only. No remote, push,
> Gallery topic, or Release has been created. See [Release status](#release-status).

## Why use it

- **Parallel agents in one place.** Spaces and an agent inbox sit beside the
  terminal, so working, blocked, done, and idle agents remain visible while you
  move between repositories.
- **One-key engineering panels.** `Ctrl+Alt+1`–`4` open Files, Changes, PR, and
  Health; `Ctrl+Alt+5` opens Git Graph; `Ctrl+Alt+0` hides the review stack.
- **Full Git workspace inspection.** See every worktree, local and remote-tracking
  branch, stash, upstream, ahead/behind count, and unpushed commit before you
  clean up.
- **Read-only cleanup acceptance.** Save a Repository Health baseline, compare it
  after an agent finishes, and review added/removed/changed files, worktrees,
  branches, stashes, and unpushed commits. Nothing is deleted.
- **Optional OMP integration.** OMP session titles can rename tabs. Every
  non-OMP terminal and panel works without OMP.
- **Non-destructive installation.** Existing layouts, mods, and key sections are
  preserved; collisions can be installed under namespaced copies.
- **No new UI design.** This packages the workflow that was already in daily use.

## What is included

One `layouts/workbench.json`, eleven mods, six layout shortcuts, a small settings
example, upstream pins, patches, tests, CI, and install/update/uninstall tools.

| Area | Capability | Mod |
| --- | --- | --- |
| Agents | Inbox with statuses, projects, worktrees, filters, pins, snooze | `t3-inbox` |
| Workspaces | Spaces with same-name disambiguation and folder/branch labels | `better-sidebar` |
| Tabs | Engineering tab bar and palette: Files, Changes, PR, Health, Graph, Hide | `workbench-tabs` |
| Files | Repository tree, viewer, open/reveal actions | `better-files` |
| Changes | Worktree selector, pin/follow, history, split diff, stage/commit | `better-changes` |
| PR / CI | PRs, checks, conversations, files, worktrees | `branch-pr` |
| Graph | Commit graph, refs, repository picker, fetch action | `git-graph` |
| Health | Read-only worktrees, branches, stashes, unpushed commits, snapshots | `repository-health` |
| Search | Palette search across files, branches, PRs, issues | `better-search` |
| Config | Herdr and mod settings editor | `better-config` |
| Alerts | Bounded desktop notification queue | `better-alerts` |

The native `sheet-side` and `sheet-pane` mods ship with Herdr and are not copied.
Exact upstream commits, local changes, licenses, and integrity hashes are in
[`maintenance/mods-manifest.json`](maintenance/mods-manifest.json); provenance is
in each mod's `SOURCE.md`.

## Layout and shortcuts

The layout is a 320 px sidebar, a 46 px Engineering tab bar, the active terminal,
and a hidden 368 px right stack. The floating notifications block does not take a
pane. The layout uses no title bar and 4 px pane gaps.

`keys.json` contains only a layout-scoped section:

| Shortcut | Action |
| --- | --- |
| `Ctrl+Alt+1` | Show Files |
| `Ctrl+Alt+2` | Show Changes |
| `Ctrl+Alt+3` | Show PR |
| `Ctrl+Alt+4` | Show Health |
| `Ctrl+Alt+5` | Open Git Graph |
| `Ctrl+Alt+0` | Hide the right stack |

The optional global Search/Config bindings are recorded in
[`config/keys.reference.json`](config/keys.reference.json) but are not installed.
The installer never adds global bindings and never replaces an existing
`layout:<name>` section.

## Install

Requirements: Herdr App 0.1.20, `git`, and (for the optional project installer)
Node.js 20+. The layout itself needs no npm install, build step, or download.

### Native Gallery / Agent path

The Gallery agent reads [`RECIPE.md`](RECIPE.md) and the files, then:

1. Copies `layouts/workbench.json` to the Herdr config's `layouts/`.
2. Copies the eleven folders under `mods/` to the config's `mods/`.
3. Merges the `layout:workbench` section from `keys.json` into the existing
   `keys.json`.
4. Runs `herdr-app check` on each mod and switches the layout.

It does not copy `RECIPE.md` or `preview.png` into the config. If the layout name
or a mod folder already exists, rename the new copy and rewrite the layout,
asset paths, commands, and key prefixes. Do not overwrite user files. The
[`tests/gallery-install.test.mjs`](tests/gallery-install.test.mjs) test exercises
this collision path without the project installer.

### Optional project installer

```sh
npm test
npm run check
node maintenance/check-mods.mjs --rehearse   # needs herdr-app
node tools/install.mjs --dry-run
node tools/install.mjs --layout-name workbench
```

The installer is a convenience wrapper, not a requirement. It copies files from
the checkout, stages and `herdr-app check`s every mod before writing, and records
what it wrote. On an existing mod folder it aborts by default; use
`--on-conflict rename` to install namespaced copies and rewrite the layout.

Useful options:

```text
--app-home DIR       Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
--layout-name NAME   Install as NAME (default: workbench)
--dry-run            Print the plan, write nothing
--on-conflict MODE   abort (default) or rename
--skip-keys          Do not add the layout key section
--no-check           Skip herdr-app check (not recommended)
--no-build           Do not build the optional Branch PR helper
--create-home        Create the config folder if missing
```

Try it without touching the live setup:

```sh
tmp=$(mktemp -d)
node tools/install.mjs --app-home "$tmp" --create-home --layout-name workbench-test --no-build
HERDR_APP_HOME="$tmp" herdr-app check
node tools/uninstall.mjs --app-home "$tmp" --dry-run
```

The Branch PR helper is built from vendored Apache-2.0 Go source. If Go is
missing, installation continues with a warning and Branch PR reports that the
helper is unavailable. Nothing else fails.

## Optional dependencies

| Dependency | Used for | Missing behavior |
| --- | --- | --- |
| OMP | OMP tab-title synchronization | Tabs keep Herdr/program names; all panels work |
| `gh` | Branch PR data/checks and some search providers | Branch PR shows an unavailable state; other panels work |
| Go 1.22+ | Building the optional Branch PR helper | Installer warns and skips the helper; layout still installs |
| Maple Mono NF CN | Recommended monospace font | Herdr falls back to the configured/system font; no font is bundled or installed |

## Repository Health language

Repository Health defaults to **English** in this public package. A user who
prefers Simplified Chinese can add a pane prop to the Health panel in
`layouts/workbench.json`:

```json
{ "mod": "repository-health", "props": { "language": "zh-CN" } }
```

The `zh` alias is accepted; an unknown value falls back to English. There is no
i18n framework or extra dependency. The personal reference layout may keep its
original Chinese copy locally; it is not forced by the public layout.

## Security and privacy

The layout opens no network connection by itself, but its mods can run `git`,
`gh`, notification commands, file open/edit commands, and local file reads/writes
in repositories you open. Git Graph checks GitHub releases at most once a day;
Branch PR uses the existing `gh` login. There is no telemetry.

Read [`docs/SECURITY.md`](docs/SECURITY.md) before installing on a shared machine.

The repository excludes credentials, agent session logs, runtime state, caches,
and real project data. The preview uses a synthetic demo repository and a
temporary Herdr home.

```sh
npm run privacy
npm run privacy:history
```

The scanner is a guard, not proof: it skips binary files and does not OCR
screenshots. Review [`preview.png`](preview.png) and any new image by hand.

## Update, rollback, and removal

```sh
node maintenance/check-mods.mjs --updates   # optional network check of upstream HEAD
node tools/update.mjs                       # dry-run by default
node tools/update.mjs --apply               # backup, update only matching files, verify
node tools/uninstall.mjs --dry-run
node tools/uninstall.mjs
```

`update` refuses to overwrite files edited after install unless `--force` is
used. `uninstall` removes only recorded files, keeps a backup under
`$XDG_STATE_HOME/herdr-workbench` by default, and restores only the key section
the installer added. See [`docs/ROLLBACK.md`](docs/ROLLBACK.md) for manual
recovery and conflict handling.

## Verification and compatibility

**Declared support for v0.2:** Linux x86_64 with Herdr App 0.1.20. macOS,
Windows/WSL, Wayland, and other Herdr versions are **unverified** and are not
release blockers for the first public version, but must not be described as
supported.

Actual local evidence:

- `npm test`: 25/25 tests passing (Gallery flow, install/uninstall, missing Go,
  language fallback, linking, hashes, parsers, privacy-adjacent checks).
- `npm run check`: all 11 mods, layout, keys, integrity, licenses, and notices.
- `node maintenance/check-mods.mjs --rehearse`: real `herdr-app 0.1.20` check on
  all 11 mods.
- Isolated install/uninstall in a temporary Herdr home, including an existing
  mod, existing layout, and global keys.
- Isolated launch with `gh` and OMP absent, no helper build, and nonexistent
  configured fonts: workbench opened; Files/PR/Health rendered; status reported
  no errors (font fallback warnings only).
- A missing-Go install path, exercised with a PATH that contains only a fake
  `herdr-app`.
- Native Gallery collision flow, exercised without the project installer.
- Manual preview in isolated Xvfb with a synthetic repository.

Not yet exercised end-to-end: Go removed from PATH during a GUI launch, live PR
 data, macOS, Windows/WSL. The compatibility table distinguishes what was
actually run.

GitHub Actions is configured for tests, integrity, licenses, and working-tree +
history privacy scans. It has not run because no remote exists yet.

## Repository map

```text
layouts/workbench.json          the Gallery layout
mods/                           eleven mods, source only
keys.json                       six layout-scoped shortcuts
config/settings.example.json    minimal settings example
config/keys.reference.json      personal reference keys (not installed globally)
config/settings.reference.json  personal reference settings
maintenance/
  mods-manifest.json            mods, licenses, pins, local changes, integrity
  upstream-lock.json            exact upstream commits / baselines
  check-mods.mjs                consistency and optional rehearsal check
  refresh-integrity.mjs         recompute hashes after an intentional edit
  patches/                      live maintenance patches
  patches/upstream/             per-mod diffs from the pinned upstream
  workbench-tabs/               baseline and full diff
third_party/                    upstream license and notice texts
tools/                          install, update, uninstall, privacy scan
tests/                          Node tests, including Gallery native flow
docs/                           security, compatibility, maintenance, rollback, privacy
.github/workflows/ci.yml        Linux CI
```

## Licensing

Original code and documentation are Apache-2.0. Third-party mods keep their own
licenses and copyrights; the root `LICENSE` does not replace them. Read
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). The unlicensed OMP Auto Tabs
project is a behavioral reference only; no code from it is included.

## Release status

The repository is a local v0.2.0 candidate. There is no remote, no push, no
`herdr-layout` topic, and no Release. Preserve the v0.1.0 tag and history.

Before publishing:

1. Get explicit authorization to create the remote and push.
2. Run `npm run ci` on a clean checkout and confirm the GitHub Actions run.
3. Confirm the tested-platform statement: Linux x86_64, Herdr App 0.1.20 only.
4. Review `RECIPE.md`, `preview.png`, licenses, and the privacy scan once more.
5. Push `main`, the preserved `v0.1.0` tag, and the v0.2.0 tag; then add the
   `herdr-layout` topic and publish the release notes.

See [`docs/RELEASE.md`](docs/RELEASE.md) for exact commands and the go/no-go
checklist.

## Documentation

- [RECIPE.md](RECIPE.md) — Gallery rebuild brief
- [CHANGELOG.md](CHANGELOG.md)
- [RELEASE_NOTES.md](RELEASE_NOTES.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)
- [docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- [docs/ROLLBACK.md](docs/ROLLBACK.md)
- [docs/PRIVACY.md](docs/PRIVACY.md)
- [docs/REPOSITORY-HEALTH.md](docs/REPOSITORY-HEALTH.md)
- [docs/RELEASE.md](docs/RELEASE.md)
