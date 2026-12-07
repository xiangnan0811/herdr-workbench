# herdr-workbench v0.4.0 — release notes

**Current release:** [xiangnan0811/herdr-workbench](https://github.com/xiangnan0811/herdr-workbench).

## What changed

Version 0.4.0 adds Image Preview as the twelfth Workbench mod. It keeps the
v0.2.0 layout, the v0.3.0 light themes, and the non-destructive installer.

### Highlights

- **Direct terminal-image double-click.** Double-click a Kitty image already
  rendered in a terminal, with no modifier and no file path. The hit test uses
  the terminal's retained image placement, follows scrollback, partially visible
  images, pane/window resize and DPI, and opens the topmost image when they
  overlap.
- **One preview overlay for every entry point.** Mouse-wheel zoom around the
  pointer, drag to pan, Fit, 1:1, double-click Fit/1:1, Esc/× close, resolution
  and zoom readout, transparent PNG rendering, theme colors, and focus/scroll
  restoration on close.
- **Image paths remain a useful fallback.** Better Files shows `Preview` for a
  local image, and `Ctrl+click` on a recognized PNG/JPEG/WebP/GIF/BMP path uses
  the same overlay.
- **Opt-in native API.** The repository includes a minimal Herdr 0.1.20 patch
  with `terminal_image_viewer`, a terminal double-click event,
  `terminalImageFile`, and `imageFile`. Stock 0.1.20 still installs and starts;
  direct double-click is unavailable there and is not claimed.
- **Bounded, private cache.** Terminal encodes use a 256 MiB shared in-flight
  budget, a 16 MiB per-image cap, a 128 MiB per-run target, and 8 worker slots.
  Each app run uses its own locked `data/image-preview/run-<salt>/` folder, so one
  live instance never sweeps another instance's copies; crash leftovers are
  reclaimed safely and a normal quit removes its own run copies.
- **Isolated local trial.** `tools/local-trial.mjs` builds and runs a separately
  named patched Herdr binary with its own app home while reusing the existing
  core and agent sessions. It never replaces the official binary.
- **Reproducible native patch checks.** `maintenance/check-native-patch.mjs`
  pins the upstream baseline, verifies every changed/new file is present, checks
  a local source tree against the patch, and apply-checks a fresh clone in CI.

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

- 54/54 Node tests pass, including image-preview fit/zoom/pan/actual-size math.
- `npm run ci` passes: mod/layout/license checks, working-tree and Git-history
  privacy scans, and a fresh-clone apply-check of the pinned native patch.
- `node maintenance/check-mods.mjs --rehearse` passes against Herdr 0.1.20.
- The native suite passes **717 tests, 2 ignored**, including image hit testing,
  cache ownership, source cropping, and mouse-event regression.
- Isolated GUI evidence covers direct double-click without a path, two distinct
  images, scrollback/partial images, Fit/1:1, wheel zoom, drag pan, Esc/close,
  Files preview, and Ctrl+click image paths.

### Known limitations

- Direct terminal-image double-click is only available on a Herdr build with the
  native Image Preview API; stock 0.1.20 degrades safely.
- A08 (multiple Spaces/tabs/panes) and real-desktop DPI/text-selection/fuzz
  checks remain manual acceptance items; they are not claimed as GUI-verified.
- Images that were already downscaled before transmission are shown at the
  terminal's retained resolution, not an unavailable original.
- The upstream patch is published as a draft/companion patch, not as an accepted
  Herdr upstream change; no upstream PR was submitted by this release.
