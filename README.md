# herdr-workbench

A multi-agent engineering workbench for [Herdr](https://herdr.dev): manage
parallel agents, then open Files, Changes, PR, Health, and the Git graph without
losing the terminal. Built from a working Herdr App 0.1.20 layout, with
non-destructive install, update, and removal tooling.

![herdr-workbench layout](preview.png)

> **Status:** v0.4.1 hardens lifecycle tooling and workbench mods on top of
> v0.4.0 Image Preview (double-click a terminal's Kitty image, or open an image
> path from Files or Ctrl+click). See the
> [GitHub release](https://github.com/xiangnan0811/herdr-workbench/releases/tag/v0.4.1)
> and [Release status](#release-status).

## Why use it

- **Parallel agents in one place.** Spaces and an agent inbox sit beside the
  terminal, so working, blocked, done, and idle agents remain visible while you
  move between repositories.
- **One-key engineering panels.** `Ctrl+Alt+1`–`4` open Files, Changes, PR, and
  Health; `Ctrl+Alt+5` opens Git Graph; `Ctrl+Alt+0` hides the review stack.
- **Pictures where the work is.** Double-click a terminal's Kitty image (no
  path required) to zoom, pan, and inspect it; Files and `Ctrl+click` on an
  image path open the same overlay. Direct terminal double-click needs a Herdr
  build with the Image Preview native API; stock 0.1.20 starts safely but the
  gesture is unavailable; opening Files' `Preview` reports that the native image
  API is missing, and Ctrl+click stays with Herdr's normal link handling.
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

One `layouts/workbench.json`, twelve mods, three optional light themes, six
layout shortcuts, a small settings example, upstream pins, patches, tests, CI,
and install/update/uninstall tools.

| Area | Capability | Mod |
| --- | --- | --- |
| Agents | Inbox with statuses, projects, worktrees, filters, pins, snooze | `t3-inbox` |
| Workspaces | Spaces with same-name disambiguation and folder/branch labels | `better-sidebar` |
| Tabs | Engineering tab bar and palette: Files, Changes, PR, Health, Graph, Hide | `workbench-tabs` |
| Files | Repository tree, viewer, open/reveal actions | `better-files` |
| Images | Terminal image and image-path preview with zoom, pan, Fit/1:1 | `image-preview` |
| Changes | Worktree selector, pin/follow, history, split diff, stage/commit | `better-changes` |
| PR / CI | PRs, checks, conversations, files, worktrees | `branch-pr` |
| Graph | Commit graph, refs, repository picker, fetch action | `git-graph` |
| Health | Read-only worktrees, branches, stashes, unpushed commits, snapshots | `repository-health` |
| Search | Palette search across files, branches, PRs, issues | `better-search` |
| Config | Herdr and mod settings editor | `better-config` |
| Alerts | Bounded desktop notification queue | `better-alerts` |

The native `sheet-side` and `sheet-pane` mods ship with Herdr and are not copied.

### Light themes

The optional themes are plain Herdr theme files. They change Herdr chrome and the
Workbench panels; terminals and agent TUIs still draw their own colors.

| Herdr name | ID | Background | Chrome | Surface | Selected | Intended use |
| --- | --- | --- | --- | --- | --- | --- |
| Wb Daylight | `wb-daylight` | `#F7F9FC` | `#E6EBF3` | `#F0F4F9` | `#D8E7FA` | Neutral, slightly cool daylight |
| Wb Linen | `wb-linen` | `#FAF8F4` | `#EAE6DF` | `#F2EEE7` | `#E8DDC7` | Warm paper without a yellow cast |
| Wb Mist | `wb-mist` | `#F5F8F8` | `#E3EBE9` | `#ECF2F0` | `#D4E7E3` | Cool, low-chroma light gray |

Herdr derives the label from the filename stem, so the stable lowercase IDs appear
as `Wb Daylight`, `Wb Linen`, and `Wb Mist`. There is no separate display-name
field in Herdr 0.1.20; adding one makes the theme invalid.

Exact upstream commits, local changes, licenses, and integrity hashes are in
[`maintenance/mods-manifest.json`](maintenance/mods-manifest.json); provenance is
in each mod's `SOURCE.md`.

## Layout and shortcuts

The layout is a 320 px fixed-width sidebar, a 46 px Engineering tab bar, the active
terminal, and a hidden 368 px right stack. The floating notifications block does
not take a pane. The layout uses no title bar; `pane_gaps` defaults to `off`
(`config/settings.example.json` sets `4` for 4 px pane gaps).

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
2. Copies the twelve folders under `mods/` to the config's `mods/`.
3. Merges the `layout:workbench` section from `keys.json` into the existing
   `keys.json`.
4. Runs `herdr-app check` on each mod and switches the layout.

It does not copy `RECIPE.md` or `preview.png` into the config. The Gallery recipe
covers layout, mods, and keys only; the three light themes are installed by the
project installer. For a native Gallery install, copy `themes/wb-*.json` into the
config's `themes/` folder yourself. If the layout name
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
--themes-only        Install the light themes without layout or mods
--no-themes          Do not install the light themes
--no-build           Do not build the optional Branch PR helper
--create-home        Create the config folder if missing
```

The default install writes layout, mods, and themes. Theme installation is
recorded separately and never changes `settings.json`, the current layout, or the
selected light/dark theme. `--no-themes` is remembered: a later `update --apply`
will not add the collection, while `install --themes-only` adds it without
touching the layout or mods. A full install with `--no-themes` is refused when the
config already owns installed themes; uninstall those themes first.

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

## Light theme install and switching

Install the themes with the rest of the workbench, or beside an existing setup:

```sh
node tools/install.mjs --themes-only --create-home
node tools/install.mjs --themes-only          # kept unchanged on repeat
```

Open **Settings → Look → Theme**, choose **Light**, and pick `Wb Daylight`,
`Wb Linen`, or `Wb Mist`. Each layout keeps its own light and dark choice; the
light themes do not switch the layout or replace a user theme. From a shell:

```sh
herdr-app do app.theme --name wb-linen   # changes the current layout's light half
```

Theme files are watched by Herdr and reload without restarting the app. The
selection is stored per layout and survives an app restart.

**Remove a selected theme only after switching away from it.** Herdr 0.1.20 does
not reliably fall back to Paper when the selected light theme file disappears: it
can keep the stale ID and render the layout's dark theme even though Appearance
is Light, including after restart. Reinstalling the file restores the look by hot
reload. The uninstaller warns when a theme is currently selected and never
rewrites the user's light/dark choice; switch to Paper or another light theme
first.

To customize a theme, copy it to a new filename under `themes/` and edit the
copy; do not edit the installed `wb-*` file if you want updates to apply. The
installer and updater never overwrite a recorded theme edited after install.
`node tools/update.mjs --apply` adds or updates themes, and `--force` is required
to replace an edited one. Uninstall removes recorded themes and keeps edited ones
unless `--force` is used; removed and replaced files are backed up under
`$XDG_STATE_HOME/herdr-workbench`.

Terminal applications such as OMP, pi, Codex, and Claude Code keep their own
palette. A light Herdr theme changes the chrome and Workbench surfaces around
them, not their ANSI colors or backgrounds. OMP and pi are configured with dark
themes here; Claude Code uses `auto`; Codex has a separate light desktop chrome
theme. Use each application's light setting when its own dark surface clashes
with a light Workbench.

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
node tools/update.mjs --apply               # backup, update mods/layout/themes, verify
node tools/uninstall.mjs --dry-run
node tools/uninstall.mjs
```

`update` refuses to overwrite mods or themes edited after install unless
`--force` is used. `uninstall` removes only recorded files (including themes),
keeps a backup under
`$XDG_STATE_HOME/herdr-workbench` by default, and restores only the key section
the installer added. See [`docs/ROLLBACK.md`](docs/ROLLBACK.md) for manual
recovery and conflict handling.

## Verification and compatibility

**Declared support for v0.4.1:** Linux x86_64 with Herdr App 0.1.20. macOS,
Windows/WSL, other Wayland compositors, and display scales other than 100%/150%
are **unverified** and are not release blockers for this release, but must not
be described as supported.

Actual local evidence:

- `npm test`: 66/66 tests passing (Gallery flow, install/update/uninstall
  staging, `.cache/` & `lstat` symlink guards, `better-changes` pin probe,
  missing Go, language fallback, linking, hashes, parsers, theme
  structure/contrast/lifecycle, image preview math, privacy-adjacent checks).
- `npm run check`: all 12 mods, layout, keys, integrity, licenses, and notices.
- `node maintenance/check-mods.mjs --rehearse`: real `herdr-app 0.1.20` check on
  all 12 mods.
- Isolated install/uninstall in a temporary Herdr home, including an existing
  mod, existing layout, and global keys.
- Isolated launch with `gh` and OMP absent, no helper build, and nonexistent
  configured fonts: workbench opened; Files/PR/Health rendered; status reported
  no errors (font fallback warnings only).
- A missing-Go install path, exercised with a PATH that contains only a fake
  `herdr-app`.
- Native Gallery collision flow, exercised without the project installer.
- Manual preview in isolated Xvfb with a synthetic repository.
- Light themes in an isolated Herdr home and Xvfb GUI: Settings listed all three,
  GUI and CLI switching worked, light/dark choices were independent, Linen
  survived a restart, theme files hot-reloaded, and Paper/Graphite rendered as
  expected. Screenshots are kept outside the release tree.
- Final palette in an isolated Wayland window on a physical 4K display at 150%
  scale (`3840×2109` capture); all three themes rendered with the approved values.
- Native fallback probe: deleting the selected light theme at runtime fell back to
  the selected dark theme while Appearance stayed Light and the stale ID survived
  restart; reinstalling the file restored it. Uninstall now warns.

Not yet exercised end-to-end: Go removed from PATH during a GUI launch, live
GitHub PR/CI data, macOS, Windows/WSL, and display scales other than 100%/150%.
The compatibility table distinguishes what was actually run.

GitHub Actions is configured for tests, integrity, licenses, and working-tree +
history privacy scans in `.github/workflows/ci.yml`.

## Repository map

```text
layouts/workbench.json          the Gallery layout
mods/                           twelve mods, source only
keys.json                       six layout-scoped shortcuts
config/settings.example.json    minimal settings example
config/keys.reference.json      personal reference keys (not installed globally)
config/settings.reference.json  personal reference settings
themes/                         optional light themes (`wb-daylight`, `wb-linen`, `wb-mist`)
maintenance/
  mods-manifest.json            mods, licenses, pins, local changes, integrity
  upstream-lock.json            exact upstream commits / baselines
  check-mods.mjs                consistency and optional rehearsal check
  check-native-patch.mjs        native patch static, local-source, and clone checks
  refresh-integrity.mjs         recompute hashes after an intentional edit
  patches/                      live maintenance patches
  patches/upstream/             per-mod diffs from the pinned upstream
  workbench-tabs/               baseline and full diff
third_party/                    upstream license and notice texts
tools/                          install, update, uninstall, privacy scan, local trial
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

v0.4.1 is the current public release at
[`xiangnan0811/herdr-workbench`](https://github.com/xiangnan0811/herdr-workbench)
and is listed in the official Herdr Gallery (`herdr-layout` topic).
It keeps the v0.2.0 layout and mods, the three optional light themes from
v0.3.0, and the v0.4.0 Image Preview mod (defaulting to English; custom overlay
callers can pass `props.language: "zh-CN"`), while hardening lifecycle tooling,
zoom coordinate handling, and upstream mod edge cases. Direct terminal-image
double-click needs the opt-in native API patch in
[`docs/IMAGE-PREVIEW.md`](docs/IMAGE-PREVIEW.md); stock 0.1.20 starts safely but
the gesture is unavailable. For the separately named patched build that can be
used beside the official app, see [`docs/LOCAL-TRIAL.md`](docs/LOCAL-TRIAL.md).

Preserve the `v0.1.0`, `v0.2.0`, `v0.3.0`, `v0.4.0`, and `v0.4.1` tags and
history. Future changes should ship as a new version rather than moving a
published tag.

## Documentation

- [RECIPE.md](RECIPE.md) — Gallery rebuild brief
- [CHANGELOG.md](CHANGELOG.md)
- [RELEASE_NOTES.md](RELEASE_NOTES.md)
- [docs/IMAGE-PREVIEW.md](docs/IMAGE-PREVIEW.md)
- [docs/UPSTREAM-IMAGE-PREVIEW.md](docs/UPSTREAM-IMAGE-PREVIEW.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)
- [docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- [docs/ROLLBACK.md](docs/ROLLBACK.md)
- [docs/PRIVACY.md](docs/PRIVACY.md)
- [docs/REPOSITORY-HEALTH.md](docs/REPOSITORY-HEALTH.md)
- [docs/LOCAL-TRIAL.md](docs/LOCAL-TRIAL.md)
- [docs/RELEASE.md](docs/RELEASE.md)
