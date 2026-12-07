# Compatibility

## Validation matrix

Version 0.4.1 builds on the v0.4.0 native baseline and was verified on
2026-12-07. Historical v0.3.0/v0.4.0 checks carried forward are explicitly
labeled below; only directly exercised items are claimed as **Validated**.

| Item | Value | Status |
| --- | --- | --- |
| Herdr App | 0.1.20 | Validated (v0.4.1): live checks, staged CLI lifecycle, `check-mods --rehearse`, isolated Xvfb GUI (`errors: []`) |
| Herdr App + Image Preview native patch | 0.1.20 base `4db83ff`, patch head `b04e223`, separate worktree | Validated: release build, `cargo check`, and full 717-passed native suite (2 ignored) on v0.4.0 baseline; `v0.4.1` verified `check-native-patch --fetch` plus interactive Xvfb GUI at app `zoom: 1.25` (`Health`, EN/`zh-CN` `image-preview`, Kitty double-click overlay) |
| Image Preview on stock 0.1.20 | no native image API | Validated (v0.4.1): safe start, layout/tabs/config load, and `image-preview` chrome without `errors`; direct terminal-image double-click unavailable by design |
| OS | Linux x86_64 | Validated |
| Display | X11 / Xvfb (`:98` v0.2 preview capture; `:97` v0.4.1 interactive GUI + `xdotool` double-click at app `zoom: 1.25`) | Validated on isolated Xvfb; other display setups below |
| Node.js | 24.18.0 | Validated (`npm test` 66/66, `npm run ci`, lifecycle tools; `package.json` & CI require `>=20`) |
| Go | 1.27.4 | Validated (v0.4.1 CLI install builds `herdr-pr`; missing-Go fallback tested) |
| `gh` | 2.106.1 | Present; no-`gh` PATH launch tested (`v0.4.0` baseline); live remote PR data **not** exercised |
| OMP | 19.4.5 | Present; live OMP session double-click preview validated on `v0.4.0` baseline |
| Light themes | `wb-daylight`, `wb-linen`, `wb-mist` | Validated on `v0.3.0` / `v0.4.0` baseline (palette, Settings list, GUI/CLI switch, per-layout light/dark, hot reload, Linen restart, Paper/Graphite regression) and `v0.4.1` manifest/theme unit tests |
| Wayland | GNOME, 4K @ 150% OS scale | Validated for one isolated window on `v0.4.0` baseline; other scales/compositors not validated |
| Font | Maple Mono NF CN | Installed; nonexistent configured families fell back in an isolated launch |
| macOS | any | **Not validated** |
| Windows / WSL | any | **Not validated** |
| Herdr other than 0.1.20 | any | **Not validated** |

“Validated” means the command or behavior was actually exercised. It does not
mean the whole product, every dependency combination, or every platform has been
audited.

## What was actually run

- `npm test`: **66 tests passed** (Gallery native install/collision flow,
  install/uninstall/update staging, `.cache/` & `lstat` symlink protection,
  `better-changes` pin probe & mutation gate, missing Go, missing-`gh` panel
  state, English/Chinese fallback, rewriting, key merge, hashing, generated-file
  exclusion, title/Health parsers including detached HEAD & unborn commits,
  theme structure/contrast/lifecycle, and image preview fit/zoom/pan).
- `npm run ci` (v0.4.1): tests, 12 mods, 3 light themes, layout references,
  key section, manifest, license/notices, working-tree and Git-history privacy
  scans (fail closed), and fresh-clone native patch apply-check (`4db83ff`).
- `node maintenance/check-mods.mjs --rehearse` (v0.4.1): real `herdr-app 0.1.20`
  check on all 12 mods against isolated staged trees; all passed.
- Isolated real-Herdr CLI lifecycle (v0.4.1, temporary `HERDR_APP_HOME` + real
  `herdr-app 0.1.20` + Go): fresh install building `branch-pr/bin/herdr-pr`,
  simulated `v0.3.0 -> pre-bump v0.4.0` upgrade with `mods/better-files/.cache/`
  present and `--no-build` adding `image-preview`, preserving `herdr-pr`, and
  converging to `unchanged`; 8-mod collision-rename `herdr-app check`; and clean
  uninstall preserving user mods.
- Isolated `Xvfb :97` GUI checks (v0.4.1):
  - Stock `herdr-app 0.1.20`: `errors: []`, Spaces, Files, Changes, Health, PR,
    single-tab Git Graph guard, `better-config` (`Better Alerts 1.2.0`), and
    `image-preview` English chrome.
  - Patched `image-preview` build at Herdr app `zoom: 1.25`: unobstructed
    `Repository Health` (`main`, 2 worktrees, 2 branches, 1 stash), sidebar
    space disambiguation, `image-preview` English default and `props.language:
    "zh-CN"` rendering of fixture `a.png` + localized empty states, and inline
    Kitty terminal image emission followed by `xdotool` double-click opening the
    `"image-preview"` overlay (`errors: []`).
  Pointer-around-cursor wheel-zoom and horizontal-wheel (`delta.y === 0`) guards
  in `mods/image-preview/main.js` rely on source inspection plus unit math in
  v0.4.1; full wheel-zoom/drag-pan GUI interaction traces come from the v0.4.0
  baseline below.
- Install/uninstall test: temporary app home with an existing mod, existing
  layout, and global keys; all preserved.
- Missing-Go install: PATH containing only a fake `herdr-app`; installation
  warns and succeeds, Branch PR helper is skipped.
- Native Gallery collision path: tested by `tests/gallery-install.test.mjs`
  without the project installer.
- All ten upstream patches applied to their pinned trees; the resulting files
  match `mods/` exactly (excluding generated files, `SOURCE.md`, and the optional
  helper binary). Input/avatar changes add local diffs to `better-files`,
  `t3-inbox`, `better-sidebar`, and `branch-pr`; their provenance notes and patch
  files were updated.
- Manual isolated preview: separate core, `HERDR_APP_HOME`, Xvfb display, and a
  synthetic Git repository. The live config was not modified.
- Isolated theme GUI: three themes copied into a fresh app home, all three
  appeared in Settings → Look → Light, GUI and `app.theme` switching worked,
  light/dark choices were independent, Linen survived a restart, a theme edit
  hot-reloaded and was restored, and Paper/Graphite rendered without a regression.
  Inputs, avatars, Files, PR/CI, Health, Graph, agents, ANSI/TrueColor, CJK text,
  selection, cursor, and diff colors were inspected in real `herdr-app shot`
  screenshots. Xvfb was used for the controlled comparisons; a final isolated
  window on physical Wayland at 4K/150% also rendered the approved palette.
- Native fallback probe (isolated Herdr 0.1.20): deleting the selected light
  theme at runtime fell back to the layout's selected dark theme while Appearance
  remained Light; the stale theme ID survived restart. Reinstalling the file
  restored the light look by hot reload. Selection state was never rewritten.
  `uninstall` now warns and documentation says to switch themes first.
- Isolated no-optional-dependency launch: PATH without `gh` or OMP, installer
  `--no-build`, and settings naming nonexistent UI/terminal fonts. The workbench
  opened, Files/PR/Health rendered, and `herdr-app status` reported no errors;
  font loading logged fallback warnings only.

- Image Preview GUI (`v0.4.0` native baseline, patched Herdr 0.1.20, isolated `HERDR_APP_HOME`): synthetic Kitty `a=T` images with no path; plain double-click on A and B opened the matching image; wheel zoom around the pointer, drag pan, Fit/1:1, Esc and close all rendered; a text double-click selected `path` (confirmed by copying it with Ctrl+Shift+C); a real mouse-capturing program received the SGR press/release events; damaged and 17 MiB files produced clear Chinese error overlays; 20 rapid open/close cycles raised RSS by ~128 KiB and left a 48 KiB cache. The `v0.4.0` release was exercised at 100% and an earlier patch build (4aade, same layout and hit-test code) also opened the correct A image at simulated 150% OS scale (`GPUI_X11_SCALE_FACTOR=1.5`, separate Xvfb). Earlier runs also covered scrolled history, a partially visible image, pane/window resize, text dragging, Ctrl+click file mode, and the stock 0.1.20 safe start. No real project screenshots were used.

## What was not run

- Go removed from PATH during the GUI launch (the helper was intentionally not
  built; its absence is covered by the installer and build tests).
- A machine where the OS has no fallback font at all (the launch used nonexistent
  configured families and observed fallback warnings).
- Live PR/check data against GitHub. The PR/CI screenshots used a synthetic
  helper and fake `gh` responses; the search field was rendered but the fake did
  not apply the query filter.
- macOS, Windows/WSL, and display scales other than 100%/150%; other Wayland
  compositors and multi-monitor/HiDPI combinations.
- Image Preview multi-pane cross-talk (A08) and a broad corrupt/oversized fuzz
  matrix (A18) beyond the tested damaged/oversized cases; GIF animation is not
  implemented (first frame only). A terminal preview replaces the previous
  terminal preview, and file/link previews replace the previous file preview,
  so there is no side-by-side preview comparison.
- Native multi-instance cache locking uses `flock` under `#[cfg(unix)]`
  (Linux and Unix targets such as macOS, though macOS itself is unvalidated);
  on `#[cfg(not(unix))]` targets (e.g., Windows), `try_lock` returns `Ok(false)`
  and refuses the cache lease instead of sweeping another run's copies, leaving
  run directories behind until cleaned manually.
- Stock Herdr 0.1.20 direct terminal-image double-click, because the event and
  Mod API do not exist there; only safe degradation was exercised. File-mode
  preview also needs the native `imageFile` host call, so it is unavailable on
  stock builds.
- The final dialog-key and per-run file-copy changes were exercised in the GUI
  with a file preview and cache inspection. Terminal direct double-click was
  exercised on the preceding native build (6326), whose terminal path is
  unchanged by the dialog-key fix.
- Full OMP/Codex/Claude Code TUI palettes. Their local configs were inspected
  read-only and a real pi screen was reused from phase 1; OMP and pi are set to
  dark themes, Claude Code is `auto`, and Codex has a separate light desktop
  chrome theme.
- A Herdr version other than 0.1.20.
- The GitHub Actions workflow result is reported by the repository, not this
  local compatibility table.

## Constraints

- Herdr mods are trusted local JavaScript. They can execute commands and read
  files; install only from sources you trust. See `docs/SECURITY.md`.
- The layout requires Herdr's native `sheet-side` and `sheet-pane` mods. It does
  not bundle them.
- `workbench-tabs` is a copy of the Herdr 0.1.20 `sheet-tabs` mod with local
  changes. A future Herdr release may change the native mod API; re-run the
  checks and inspect the diff before upgrading.
- `branch-pr` calls `git` and, when available, `gh`. The helper is built from
  source; a missing Go toolchain leaves only Branch PR without the helper.
- `repository-health` is read-only by design: it runs `git` queries and writes
  only its own localStorage snapshots. It never fetches, commits, resets, cleans,
  prunes, or deletes.
- The preview is a screenshot, not a pixel-perfect guarantee across themes,
  fonts, window sizes, or display scaling. The Workbench tab preview thumbnail is
  a fixed dark image (`F4`), so it does not show the active light theme.
- Full installs are not transactional (`LOW`): an interrupted copy can leave a
  partial file set. Re-run the install or update; do not hand-edit install state.
- Removing a selected theme is not a reliable native fallback in Herdr 0.1.20;
  switch to Paper or another theme first. The uninstaller prints a warning but
  does not rewrite selection.

## Platform notes

### Linux

This is the only validated platform. `notify-send` is used by `better-alerts`
when available; the mod degrades when it is not.

### macOS

Expected to install with the same file layout, but the helper build, shell
commands, notification path, and key names (`Cmd` vs `Ctrl`) have not been
verified. Treat this as unsupported until a maintainer runs the full checklist
on macOS.

### Windows / WSL

The tooling is Node-based, but path handling, shell commands, and Herdr's own
platform support are unverified. Do not claim support without a clean test.

## Version policy

- `maintenance/mods-manifest.json` declares the minimum and tested Herdr version.
- `maintenance/upstream-lock.json` pins every third-party commit or baseline.
- Do not silently move a pin. Update the source, regenerate the patch and
  integrity, run the tests and rehearsal, and record the change in
  `CHANGELOG.md`.
