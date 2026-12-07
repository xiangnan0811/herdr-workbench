# herdr-workbench v0.4.1 — release notes

**Current release:** [xiangnan0811/herdr-workbench](https://github.com/xiangnan0811/herdr-workbench).

## What changed

Version 0.4.1 is a maintenance and hardening release on top of v0.4.0
(which added Image Preview as the twelfth mod alongside the v0.2.0 layout and
v0.3.0 light themes).

### Highlights

- **Lifecycle installer, updater, and uninstaller hardening.** Installs and
  upgrades now stage transformed mod trees before merging or running
  `herdr-app check`, forward `HERDR_APP_HOME` reliably, exclude runtime `.cache/`
  directories from integrity hashing, reconcile newly added manifest mods and
  missing installed directories on update, guard symlinked and dangling-symlink
  paths via `lstat` across install/update/uninstall without unbacked deletion,
  preserve `branch-pr/bin/herdr-pr` on `--no-build` or rebuild failure, and clean
  up created folders on rollback.
- **Image Preview English default & DPI/zoom alignment.** `image-preview` now
  defaults UI labels and hints to English while supporting
  `props.language: "zh-CN"`, divides pointer and stage coordinates by
  `settings().zoom` for zoomed UIs (verified at 125%), and ignores horizontal
  wheel events where `delta.y === 0`.
- **Mod & parser correctness across the workbench.**
  - `better-changes`: fixed worktree containment path direction, probed
    `git rev-parse --show-toplevel` on `terminal.cwd` before accepting a
    changed signature under a pinned checkout (gating `Stage`/`Commit` while
    pending), and filtered bare worktrees.
  - `better-alerts`: added `timeout` and `max` to `mod.schema.json` and removed
    an inaccurate palette entry claim in `SOURCE.md`.
  - `branch-pr`: reset async probe state across Space switches, guarded nullish
    space state, and verified active folder match on resolution.
  - `repository-health`: fixed detached HEAD / unborn branch parsing, added
    request-token/close guards, `--no-textconv`, and `localStorage` protection.
  - `workbench-tabs`: prevented duplicate per-Space Git Graph tabs and guarded
    panel timer callbacks on closed views.
- **Maintenance, patch, and Gallery sync.** Regenerated upstream patches
  (`better-alerts`, `better-alerts` manifest/docs, `better-changes`,
  `better-files`, `branch-pr`, `workbench-tabs`), hardened `check-mods`,
  `privacy-scan --history` (fail closed), and `local-trial.mjs`, and synced
  notices, recipes, and compatibility documentation.

### Compatibility

**Validated:** Linux x86_64, Herdr App 0.1.20, Node.js 24 for tests/tools, and
an isolated X11/Xvfb GUI. The native patch is based on upstream
`4db83ff8e282aa4fb2fbfb35b7b3b9b302dd525e`; the patch head is recorded in the
repository.

**Stock Herdr 0.1.20:** the Workbench installs and starts, Files keeps `Preview`
and explains the missing native image API when opened, and `Ctrl+click` stays
with Herdr's normal link handling. Direct terminal double-click requires the
opt-in patch.

**Not validated:** macOS, Windows/WSL, other Wayland compositors and display
scales, live GitHub PR/CI data, and the manual A08/real-desktop DPI/text/fuzz
checks listed in `docs/COMPATIBILITY.md`. GIF playback, copy, save-as, and other
P2 features are not included.

### Installing

Install the Workbench with the usual non-destructive installer:

```sh
node tools/install.mjs --app-home ~/.config/herdr-app
```

The native image API is **not** installed by that command. To build a separate
patched app and launcher beside the official app, follow
`docs/LOCAL-TRIAL.md`:

```sh
node tools/local-trial.mjs build
node tools/local-trial.mjs install
herdr-app-image-preview
```

Use `status`, `update`, `launch`, `uninstall`, and `rollback` for the local
trial lifecycle documented there. The official binary and desktop entry are not
replaced.

### Verification

- 66/66 Node tests pass (including installer/updater/uninstaller lifecycle,
  `.cache/` & `lstat` symlink protection, `better-changes` pin probe &
  Stage/Commit gate, `repository-health` detached/unborn parsing, Gallery
  checks, themes, and image-preview fit/zoom/pan math).
- `npm run ci` passes: mod/layout/license checks, working-tree and Git-history
  privacy scans, and a fresh-clone apply-check of the pinned native patch.
- `node maintenance/check-mods.mjs --rehearse` passes against Herdr 0.1.20.
- Isolated real-Herdr CLI lifecycle check passed against Herdr 0.1.20 and Go:
  fresh install (building `herdr-pr`), `v0.3.0 -> pre-bump v0.4.0` upgrade with
  `mods/better-files/.cache/` present and `--no-build`, follow-up `unchanged`
  convergence, 8-mod conflict-rename `herdr-app check`, and clean uninstall.
- Isolated `Xvfb` GUI checks passed with `errors: []`:
  - Stock Herdr 0.1.20: Spaces, Files, Changes, Health, PR, single-tab Git Graph
    guard, `better-config` (`Better Alerts 1.2.0`), and `image-preview` chrome.
  - Patched `image-preview` Herdr build at app `zoom: 1.25`: unobstructed
    `Repository Health`, English default and `zh-CN` (`props.language`)
    rendering of fixture `a.png`, empty-state EN/zh-CN fallbacks, and live
    Kitty terminal inline rendering + `xdotool` double-click opening the
    `image-preview` overlay.
- Carried forward from the v0.4.0 native/OS baseline (`docs/COMPATIBILITY.md`):
  717-test native suite (2 ignored), wheel-zoom/drag-pan GUI interaction traces,
  OS 150% `GPUI_X11_SCALE_FACTOR`, OMP session double-click, and isolated GNOME
  Wayland 4K/150% window check. Pointer-zoom `settings().zoom` adjustment is
  verified by formula alignment and Node math tests.
- Not exercised in this release pass: live GitHub remote/PR network calls,
  live audio playback, macOS, Windows/WSL, and real-desktop Wayland scales.

### Known limitations

- Direct terminal-image double-click is only available on a Herdr build with the
  native Image Preview API; stock 0.1.20 degrades safely.
- A08 (multiple Spaces/tabs/panes) and real-desktop DPI/text-selection/fuzz
  checks remain manual acceptance items; they are not claimed as GUI-verified.
- Images that were already downscaled before transmission are shown at the
  terminal's retained resolution, not an unavailable original.
- The upstream patch is published as a draft/companion patch, not as an accepted
  Herdr upstream change; no upstream PR was submitted by this release.
