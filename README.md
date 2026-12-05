# herdr-workbench

A multi-agent engineering workbench for [Herdr](https://herdr.dev): agent inbox,
repository tabs, file browser, diff review, pull requests, CI, Git graph,
worktrees, repository health, and cleanup verification in one layout.

![herdr-workbench layout](preview.png)

> **Status:** v0.1.0, local baseline. This repository has not been published to
> a remote, and no Gallery topic has been added. See
> [Release status](#release-status).

## What this is

`herdr-workbench` captures a working Herdr App 0.1.20 setup as a reusable layout
package: one `layouts/workbench.json`, eleven mods, six layout shortcuts, a small
settings example, upstream pins, patches, tests, and install/update/uninstall
tools.

It is deliberately a **recording of an existing workflow**, not a redesign. The
screen is split into three working areas:

- **Left:** spaces or workspaces, plus the T3 Inbox agent queue.
- **Center:** the active terminal and the Engineering tab bar.
- **Right:** a switchable review stack: Files, Changes, PR, Health.

The Git graph is available from the tab bar and the command palette, and alerts
appear as a popup without taking a pane.

## Included capabilities

| Area | What it provides | Mod |
| --- | --- | --- |
| Workspaces | Space switcher with same-name disambiguation, folder/branch suffixes, home-path shortening | `better-sidebar` |
| Agent inbox | T3 agent status, projects, worktrees, spaces, filters, pins, snooze | `t3-inbox` |
| Tabs | Engineering tab bar and palette: Files, Changes, PR, Health, Graph, Hide | `sheet-tabs-omp` |
| Files | Repository file tree and file viewer | `better-files` |
| Diff review | Worktree selector, pin/follow, history, split diff | `better-changes` |
| PR and CI | Branch/PR context, checks, conversations, files, worktrees | `branch-pr` (optional `gh`) |
| Git graph | Commit graph, refs, actions, repository picker | `git-graph` |
| Health | Read-only local Git status: worktrees, branches, stashes, snapshots, cleanup comparison | `repository-health` |
| Search | Command-palette search entry | `better-search` |
| Config | Herdr settings editor | `better-config` |
| Alerts | Bounded desktop notification queue | `better-alerts` |

## Layout and shortcuts

`layouts/workbench.json` is a 320 px sidebar, a 46 px tab bar, the active
terminal, and a hidden 368 px right stack. `better-alerts` is a floating popup.
It refers to the native `sheet-side` and `sheet-pane` mods that ship with Herdr.

The included `keys.snippet.json` defines a layout-scoped section only:

| Shortcut | Command |
| --- | --- |
| `Ctrl+Alt+1` | Files |
| `Ctrl+Alt+2` | Changes |
| `Ctrl+Alt+3` | PR |
| `Ctrl+Alt+4` | Health |
| `Ctrl+Alt+5` | Git graph |
| `Ctrl+Alt+0` | Hide panel |

The live reference also maps `Cmd+Alt+P` to Search and `Cmd+Alt+,` to Config
globally. Those are shown in `config/keys.reference.json` but are **not** added
by the installer. The installer adds only `layout:<name>` and leaves every
existing binding alone.

## Optional software and graceful degradation

| Dependency | Used for | Without it |
| --- | --- | --- |
| OMP (oh-my-pi) | OMP tab titles and the OMP-oriented palette entries | Tabs keep their normal Herdr names; the palette entries are inert; every panel still works |
| `gh` | Branch PR data and checks | Branch PR reports that `gh` is unavailable; Files, Changes, Health, Graph, and the terminal continue to work |
| Go 1.22+ | Building the optional Branch PR helper | Installer skips the helper; the rest of the layout installs and runs |
| Maple Mono NF CN | The reference font, including CJK glyphs | Herdr falls back to the configured/system monospace font; no function depends on it |

OMP is **not** required to install or use the workbench. The OMP title parser is
an independent implementation in `mods/sheet-tabs-omp/title.js`; no code is
copied from the unlicensed `herdr-omp-auto-tabs` project.

## Install

Requirements: Herdr App 0.1.20, Node.js 20 or newer, and `git`. Linux is
validated; macOS is intended but not yet tested. The installer does not download
code; it copies the files in this repository.

```sh
cd herdr-workbench
npm test
npm run check
node maintenance/check-mods.mjs --rehearse   # needs herdr-app

node tools/install.mjs --dry-run
node tools/install.mjs --layout-name workbench
```

The install is **non-destructive by default**:

- An existing layout with the same name is not overwritten; the install aborts.
- An existing mod with the same folder name is not overwritten. Use
  `--on-conflict rename` to install a namespaced copy and rewrite the layout.
- Existing `keys.json`, `mods/`, layouts, and settings are left alone.
- The installer adds a new `layout:<name>` key section only if that section does
  not already exist. Use `--skip-keys` to leave keys untouched.
- The Branch PR helper is built from the vendored Apache-2.0 source when Go is
  present. Use `--no-build` to skip it.
- `herdr-app check` runs on the staged files before anything is written.

Useful options:

```text
--app-home DIR       Herdr config folder (default: $HERDR_APP_HOME or ~/.config/herdr-app)
--layout-name NAME   Install as NAME (default: workbench)
--dry-run            Print the plan, write nothing
--on-conflict MODE   abort (default) or rename
--skip-keys          Do not add the layout key section
--no-check           Skip herdr-app check (not recommended)
--no-build           Do not build the Branch PR helper
--create-home        Create the config folder if missing
```

To try it without touching your live setup, point both Herdr and the installer
at a temporary home:

```sh
tmp=$(mktemp -d)
HERDR_APP_HOME="$tmp" herdr-app --version
node tools/install.mjs --app-home "$tmp" --create-home --layout-name workbench-test
HERDR_APP_HOME="$tmp" herdr-app check
```

Open Herdr, choose the `workbench` layout, and run `herdr-app check` once more.
Restart Herdr if new key bindings do not appear immediately.

## Update and uninstall

```sh
node maintenance/check-mods.mjs --updates   # optional network check of upstream HEAD
node tools/update.mjs                       # dry-run by default
node tools/update.mjs --apply               # backup, update only matching files, verify
node tools/uninstall.mjs --dry-run
node tools/uninstall.mjs
```

`update` refuses to overwrite mods that were edited after install unless you pass
`--force`. `uninstall` removes only files recorded as installed, keeps a backup
under the state folder by default, and restores the key section to its previous
state. `--no-backup` skips the backup; `--force` removes edited files too.

State and backups live under
`$XDG_STATE_HOME/herdr-workbench` (or `~/.local/state/herdr-workbench`), next to,
not inside, the Herdr config.

## Repository layout

```text
layouts/workbench.json          Gallery-ready layout
mods/                           eleven mods, source only
keys.snippet.json               six layout-scoped shortcuts
config/settings.example.json    minimal settings example
config/keys.reference.json      live reference keys (not installed globally)
config/settings.reference.json  live reference settings
maintenance/
  mods-manifest.json            mods, licenses, pins, local changes, integrity
  upstream-lock.json            exact upstream commits / baselines
  check-mods.mjs                consistency and optional rehearsal check
  refresh-integrity.mjs         recompute hashes after an intentional edit
  patches/                      live maintenance patches
  patches/upstream/             per-mod diffs from the pinned upstream
  sheet-tabs-omp/               baseline and full diff
third_party/                    upstream license and notice texts
tools/                          install, update, uninstall, privacy scan
tests/                          Node tests
docs/                           compatibility, maintenance, rollback, privacy
```

## Privacy

The repository contains no credentials, tokens, agent session logs, caches,
runtime state, private project data, or machine-specific home paths. The
preview uses a demo repository and a temporary Herdr home. Agent and project
names visible in the screenshot are synthetic examples.

Run the guard before publishing or after adding files:

```sh
npm run privacy
node tools/privacy-scan.mjs --history
```

The scanner is a guard, not proof. It skips binary files and does not OCR
screenshots, so review `preview.png` and any new image by hand. See
[docs/PRIVACY.md](docs/PRIVACY.md).

## Compatibility

Validated on Linux x86_64 with Herdr App 0.1.20, Node 24.18.0, Go 1.27.4,
`gh` 2.106.1, and OMP 19.4.4. The install/uninstall test used a fake
`herdr-app` binary; the mod rehearsal used the real 0.1.20 binary. macOS,
Windows/WSL, other Herdr versions, and runtime behavior without OMP/`gh`/the
font are **not yet validated**.

See [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md) for the exact matrix and
known constraints.

## Repository Health as a future standalone Mod

`mods/repository-health` is self-contained: it imports only `gpui-kit`,
`gpui-base`, and `herdr`, has no imports from other workbench mods, and stores
snapshots under `repository-health.snapshots`. It can be installed on its own
and can later move to its own Gallery Mod repository without keeping a second
copy of the source. See
[docs/REPOSITORY-HEALTH.md](docs/REPOSITORY-HEALTH.md).

## Licenses

The workbench's original code and documentation are Apache-2.0. Third-party mods
keep their own licenses and copyrights; the root `LICENSE` does not replace
them. Read [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) before redistributing.
The unlicensed OMP auto-tabs project is a behavioral reference only; no code
from it is included.

## Release status

Local v0.1.0 only. There is no remote, no push, and no Gallery topic yet.
Known blockers before a public release:

- Gallery submission rules and the current review process have not been checked.
- macOS, Windows/WSL, and Herdr versions other than 0.1.20 are untested.
- Graceful degradation is implemented, but the no-OMP/no-`gh`/no-font paths have
  not been run end-to-end on a clean machine.
- The upstream `t3-inbox` Apache-2.0 text has no named copyright owner; retain
  the file as-is and confirm with upstream if a release notice is required.
- The Branch PR helper build is optional and must be verified on the release
  platform.

Minimum steps to publish, after explicit approval:

1. Re-check the Gallery requirements and this repository's license/notice set.
2. Add the public remote, push the initial commit and `v0.1.0` tag.
3. Run `npm test`, `npm run check`, `node maintenance/check-mods.mjs --rehearse`,
   and `npm run privacy` in a clean checkout.
4. Test a fresh install on a clean machine with and without OMP/`gh`/the font.
5. Add the Gallery topic only after the layout, `RECIPE.md`, and `preview.png`
   pass the Gallery's own validation.

## Documentation

- [RECIPE.md](RECIPE.md) — Gallery-oriented install and verification recipe
- [CHANGELOG.md](CHANGELOG.md)
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)
- [docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- [docs/ROLLBACK.md](docs/ROLLBACK.md)
- [docs/PRIVACY.md](docs/PRIVACY.md)
- [docs/REPOSITORY-HEALTH.md](docs/REPOSITORY-HEALTH.md)
