# Changelog

All notable changes to this project are documented here.
The format follows Keep a Changelog; versions use Semantic Versioning.

## [0.4.1] - 2026-12-07

Lifecycle hardening, upstream-mod correctness fixes, UI zoom/i18n alignment,
and Gallery/maintenance validation updates.

### Fixed

- `tools/lib/workbench.mjs`, `tools/install.mjs`, `tools/update.mjs`, and
  `tools/uninstall.mjs`: stage transformed mod trees before install/update merges
  and `herdr-app check` verification (`HERDR_APP_HOME` forwarded and surfaced on
  errors), align `rewriteModNames`/`rewriteKeyCommands` boundaries, exclude
  runtime `.cache/` directories from integrity hashing, check
  `herdr-app --version` exit status in preflight, reconcile newly added manifest
  mods (such as `image-preview`) and missing installed folders during upgrades,
  check symlinked and dangling-symlink targets via `lstat` across install,
  update, and uninstall so externally linked dotfiles and broken links are
  never overwritten or deleted without backup, preserve `branch-pr/bin/herdr-pr` on
  `--no-build`/rebuild failure, clean up newly created folders on rollback, hash
  `layoutTarget`/`keys.json` via `fileHash`, and rename conflicting mods under
  `installedAs` cleanly.
- `mods/better-changes`: fix `pathInside(choice.path, terminal.cwd)` argument
  order, verify `git rev-parse --show-toplevel` on `terminal.cwd` before
  accepting a changed terminal signature inside a pinned checkout (covering
  nested worktrees, newly created worktrees, submodules, and cross-Space
  returns) while gating `Stage`/`Commit` until resolution, and filter bare
  worktrees in the selector; regenerated
  `maintenance/patches/upstream/better-changes.patch`.
- `mods/better-alerts`: declare `timeout` and `max` in `mod.schema.json` and
  remove inaccurate command-palette claim in `SOURCE.md`; updated manifest and
  `maintenance/patches/upstream/better-alerts.patch`.
- `mods/better-files`: regenerate `maintenance/patches/upstream/better-files.patch`
  from pinned upstream commit `35425e69d48` so `files/model.js` and
  `views/viewer.js` are covered.
- `mods/branch-pr`: reset `gitBranchToken`/`gitBranchProbe` on Space switch,
  guard nullish `sp` accesses, and verify active Space/folder match on async git
  branch probe completion; updated `maintenance/patches/upstream/branch-pr.patch`.
- `mods/image-preview`: extract `i18n.js` defaulting UI labels/hints to English
  with optional `props.language: "zh-CN"`, scale pointer and stage coordinates
  by `settings().zoom`, and ignore `delta.y === 0` horizontal wheel events.
- `mods/repository-health`: track `detached` in `parseStatus` so detached HEAD
  keeps `branch: null`, report `(initial)` as `unborn`, wrap `localStorage` and
  `nextCommand` execution safely, pass `--no-textconv`, guard async
  `load`/`refresh`/`showStashDiff` against superseded requests and closed
  views, and handle full-width `prunable：` colons.
- `mods/workbench-tabs`: guard `savePanel` and `showPanel` timers against closed
  views, check `existingGitGraphTab` before per-Space `openingGraphs`, and pass
  `space: space.id` when opening Git Graph; regenerated
  `maintenance/patches/upstream/workbench-tabs.patch`, `baseline.txt`, and
  `full.diff`.
- `maintenance/check-mods.mjs`, `tools/privacy-scan.mjs`,
  `tools/local-trial.mjs`, and documentation: fail closed on `git log` errors in
  `--history`, detect tracked `.cache/` or generated build artifacts, validate
  layout/keys JSON and `RECIPE.md` mod coverage, isolate `--rehearse` under
  `temp/mods/<name>`, read native baseline from `upstream-lock.json` with
  shell-quoted launcher scripts and `shared.json` object guards, and sync
  notices, recipes, reference configs, and compatibility docs.

## [0.4.0] - 2026-12-07

Image Preview, with a minimal Herdr native API patch for direct terminal-image
double-click.

### Added

- `image-preview` mod: zoom around the pointer, drag to pan, Fit, 1:1,
  double-click Fit/1:1 toggle, Esc/× close, resolution and zoom readout, theme
  colors, and transparent PNG rendering.
- Direct double-click on a terminal's Kitty image, with no path and no modifier,
  using the terminal's retained upload. The hit test follows scrollback,
  partially visible images, pane/window resize, and DPI; the topmost placement
  wins in an overlap.
- Files panel `Preview` action for local images, and `Ctrl+click` on detected
  PNG/JPEG/WebP/GIF/BMP paths through `link.js`. Both use the same overlay.
- Herdr 0.1.20 upstream patch
  (`maintenance/patches/upstream/image-preview.patch`): opt-in
  `terminal_image_viewer` layout key, double-click event, `terminalImageFile`,
  and `imageFile`. Draft and compatibility notes in
  `docs/UPSTREAM-IMAGE-PREVIEW.md`.
- Generated image protocol fixtures under `tests/fixtures/image-preview/`.
- `tests/image-preview.test.mjs` for fit/zoom/pan/actual-size math.
- Private, multi-instance-safe preview cache: each app run holds an OS lock in
  its own `data/image-preview/run-<salt>/` folder, so another live instance's
  copies are never swept; unlocked crash leftovers are removed at startup. The
  cache is 0700/0600 on Unix, run copies expire after 15 min, with a 128 MiB
  per-run target and header validation; a normal quit removes them. Another
  live run is counted but never swept; each run trims only its own copies.
- Terminal-image encodes reserve a shared 256 MiB budget; when full, a new
  preview reports a retry message instead of allocating another full copy. An
  encode that would exceed 16 MiB is aborted by its writer before it fills the
  cache folder. Repeated terminal double-clicks reuse one overlay (a different
  picture replaces it); file/link previews also replace the previous file
  preview.
- The large-image pixel copy uses one bulk row copy per row instead of one
  per-pixel append, and the 16 MiB encode cap is enforced while writing.
- `tools/local-trial.mjs` builds and runs a separately named patched Herdr
  instance with its own App Home, while reusing the existing core and agents;
  see `docs/LOCAL-TRIAL.md`.
- `maintenance/check-native-patch.mjs` pins the native baseline, checks that
  every patched file (including the new source file) is present, verifies a
  local source tree exactly matches the patch, and can apply-check a fresh
  depth-1 clone with `--fetch`. It is part of `npm run ci`.

### Changed

- `layouts/workbench.json` opts into the image viewer and image link handler.
- `better-files` adds a `Preview` button to its local image viewer.
- Manifest and mod-count checks include the twelfth mod.

### Compatibility

- On stock Herdr 0.1.20 the Workbench still installs and starts; direct
  terminal double-click is unavailable. Files still shows `Preview` for a
  supported image and opening it explains the missing native API; Ctrl+click
  returns the path to Herdr's normal link handling. Direct double-click must
  not be claimed on that build.
- The native patch is not applied by the normal installer. It was built in a
  separate worktree with an isolated app home; no running Herdr was replaced.

## [0.3.0] - 2026-12-06

Light-theme support, lifecycle hardening, and final GUI validation.

### Added

- Three optional light themes: `themes/wb-daylight.json`,
  `themes/wb-linen.json`, and `themes/wb-mist.json`, with theme entries and
  integrity hashes in `maintenance/mods-manifest.json`.
- `tests/themes.test.mjs` covering theme structure and IDs, contrast, avatar ink,
  theme-only install idempotence, user-theme collision/rename, edited-theme
  protection, and normal-install/update integration.
- Final Phase 3.2 palette values in all three themes: Daylight
  `#F7F9FC/#E6EBF3/#F0F4F9/#D8E7FA` (background/chrome/surface/selected), Linen
  `#FAF8F4/#EAE6DF/#F2EEE7/#E8DDC7`, Mist `#F5F8F8/#E3EBE9/#ECF2F0/#D4E7E3`.
  All other theme fields, including `selection`, `raised`, `border`, `canvas`,
  `popover`, `hover`, `input`, ANSI, and status colors, are unchanged.
- `tools/install.mjs --themes-only` and `--no-themes`; theme-only installs merge
  into an existing full workbench state without changing layout, mods, settings,
  or the selected theme.
- Theme support in `update` (add/update/adopt/restore/skip-edited) and
  `uninstall` (remove recorded themes, keep edited themes unless `--force`), with
  backups under the existing state directory and a warning before removing a
  currently selected theme.
- README and compatibility guidance for installing, switching, customizing,
  updating, and removing themes, and for third-party TUI color boundaries.

### Changed

- Text inputs in Better Files, Branch PR, and the t3-inbox snooze dialog now use
  the theme background as their fill and the theme `input` color as a border,
  instead of using `input` as a fill.
- Theme `input` values are calibrated for the border role: Daylight `#768599`,
  Linen `#8B7A6A`, Mist `#6F8481`.
- Space avatars choose black or white text by relative luminance instead of
  always using white.
- `maintenance/refresh-integrity.mjs` now refreshes theme hashes, and
  `maintenance/check-mods.mjs` validates theme structure, IDs, appearance, and
  integrity.

### Fixed

- Light-theme input placeholders and typed text were washed out by a blurred
  `theme.input` fill; the fields now have readable text and a >=3:1 boundary
  against background/surface.
- Low-contrast white avatar letters on bright space colors.
- Settings listed truncated theme labels. IDs stay stable lowercase; Herdr 0.1.20
  has no separate display-name field, so labels render title-cased as `Wb ...`.
- `--on-conflict rename` no longer overwrites an unrelated existing
  `<theme>-workbench.json`; rename candidates include files already on disk.
- A skipped edited mod or layout keeps its old integrity hash after `update`, so a
  later `uninstall` still protects the user's edits.
- `uninstall` forgets recorded mods, themes, layouts, and key sections whose files
  are already gone, so they no longer block a reinstall.
- A byte-identical existing theme is adopted only as user-owned state; `uninstall`
  keeps it unless `--force` is used.
- `uninstall` now warns for both per-appearance and layout-fixed selected themes,
  backs up renamed themes under their real filenames, and aborts on corrupt
  `keys.json` instead of dropping the state record.
- A full install with `--no-themes` no longer claims "no themes" while retaining
  ownership of themes previously installed by `--themes-only`; it is refused
  until those themes are uninstalled.

### Verification

- `npm test`: 47/47 passing, including the approved full-payload palette
  regression, selected/fixed-theme removal warnings, corrupt-keys protection,
  `--no-themes` ownership refusal, and themes-only → full-install transition.
- `npm run check`: layout, keys, 11 mods, 3 themes, manifest, licenses, and
  integrity pass.
- Isolated Herdr App 0.1.20 GUI on Xvfb: all three themes appeared under Settings
  → Light; GUI and `app.theme` switching worked; light/dark choices were
  independent; Linen persisted across restart; a live theme edit hot-reloaded and
  was restored; Paper and Graphite regressed cleanly. The final palette was also
  captured in an isolated Wayland window on a physical 4K display at 150% scale.
- Native fallback probe: after deleting the selected light theme at runtime,
  Herdr rendered the selected dark theme while Appearance remained Light and the
  stale ID survived restart; reinstalling the file restored the theme by hot
  reload. The uninstaller warns, and users are told to switch themes first.
- Real `herdr-app shot` screenshots covered ANSI 16, TrueColor, CJK text,
  selection, cursor, normal/secondary text, Files, Changes/diff, PR/CI mock,
  Health, Graph, agent working/blocked/done/idle rows, and the three inputs.
- Theme-only install was idempotent, kept an edited theme, and reported the
  edited file as kept by uninstall dry-run.

### Known limitations

- Most GUI evidence is from Xvfb at 1280×820/1600×941; one final isolated
  Wayland window at 4K/150% was also checked. macOS, Windows, and other display
  scales are not validated.
- PR/CI evidence uses a synthetic helper and fake `gh`; live GitHub data was not
  exercised, and the fake did not apply the PR search query.
- Herdr 0.1.20 rejects separate display-name fields; `Wb Daylight` is the rendered
  label for `wb-daylight`.
- The fixed dark `workbench-tabs` preview thumbnail is intentionally unchanged.
- OMP and pi use dark themes here; Claude Code uses `auto`; Codex has a separate
  light desktop chrome theme. Their TUIs are not recolored by Workbench themes.

[0.4.1]: https://github.com/xiangnan0811/herdr-workbench/releases/tag/v0.4.1
[0.4.0]: https://github.com/xiangnan0811/herdr-workbench/releases/tag/v0.4.0
[0.3.0]: https://github.com/xiangnan0811/herdr-workbench/releases/tag/v0.3.0

## [0.2.0] - 2026-12-05

First public release, published at
https://github.com/xiangnan0811/herdr-workbench.

### Added

- `keys.json`, a canonical Gallery-installable key file with only the six
  `layout:workbench` shortcuts.
- Native Gallery install and collision coverage in
  `tests/gallery-install.test.mjs`; it renames the layout, mod folders, asset
  paths, commands, and key section without using the project installer.
- `tests/gallery.test.mjs` (recipe, manifest, key, font checks) and
  `tests/degradation.test.mjs` (missing Go, non-OMP parser, no bundled binary).
- `docs/SECURITY.md` with command execution, network, file access, and
  dependency disclosures.
- `docs/RELEASE.md`, `RELEASE_NOTES.md`, and GitHub Actions CI for tests,
  integrity, and privacy scans.
- English and Simplified Chinese v0.2 READMEs with install, recovery, dependency
  degradation, language, and compatibility guidance.
- `repository-health` i18n module and `language` pane prop, defaulting to English.

### Changed

- Renamed `sheet-tabs-omp` to `workbench-tabs` throughout the layout, mods,
  patches, manifest, tests, and docs. The tab bar is now generic; OMP title sync
  remains optional.
- Bumped the package and workbench manifest to `0.2.0`.
- Rewrote `RECIPE.md` in the exact Herdr Gallery six-section format.
- Restored the two upstream Lucide SVGs referenced by Better Config and added
  the Lucide ISC notice.
- Updated `toolbar-shortcuts.patch` for the new command names.
- Repository Health UI defaults to English; Simplified Chinese remains available
  through a layout prop, with no i18n framework.

### Fixed

- Missing Better Config icons (`icons/check.svg`, `icons/chevron-down.svg`).
- Stale command names in reference keys, patches, and manifest after the rename.
- Release docs now distinguish tested from unrun combinations and preserve the
  v0.1.0 tag/history.

### Verification

- `npm test`: 25/25 passing.
- `npm run check`: 11 mods, layout, keys, integrity, licenses, notices pass.
- `check-mods.mjs --rehearse`: all 11 mods pass real `herdr-app 0.1.20` check.
- All eight upstream patches apply to their pinned trees and match `mods/`
  (generated files, `SOURCE.md`, and the optional helper binary excluded).
- Working-tree and history privacy scans pass.
- Isolated install/uninstall, missing-Go, and native Gallery collision flows pass.

### Known limitations

- Validated only on Linux x86_64 with Herdr 0.1.20.
- No simultaneous no-OMP/no-`gh`/no-Go/no-font runtime test, no live PR data.
  A no-`gh`/no-OMP launch with missing fonts and no helper did pass; Go absence is
  covered by installation/build tests.
- macOS, Windows/WSL, Wayland, and other Herdr versions remain unverified.
- The first public v0.2.0 release was gated on its GitHub Actions CI run.

## [0.1.0] - 2026-12-05

### Added

- Initial local baseline for `herdr-workbench`, recorded from a working Herdr
  App 0.1.20 configuration.
- `layouts/workbench.json`: three-column multi-agent engineering layout with
  spaces/agent inbox, Engineering tab bar, terminal, hidden review stack, and
  floating alerts.
- Eleven mods: `better-alerts`, `better-search`, `better-config`,
  `better-sidebar`, `better-changes`, `better-files`, `branch-pr`, `t3-inbox`,
  `git-graph`, `sheet-tabs-omp`, and the original `repository-health`.
- `keys.snippet.json` with six layout-scoped shortcuts.
- Minimal settings example and live reference settings/keys.
- `maintenance/mods-manifest.json`: source, pin, license, copyright, local
  changes, and per-mod integrity hashes.
- `maintenance/upstream-lock.json` with exact upstream commits and the Herdr
  baseline.
- Per-mod `SOURCE.md` provenance and `THIRD_PARTY_NOTICES.md` with full license
  texts under `third_party/`.
- `tools/install.mjs`: dry-run, conflict abort/rename, staged `herdr-app check`,
  optional Go helper build, and key-section merge.
- `tools/update.mjs`: non-destructive dry-run and apply, per-file drift checks,
  backups, and verification.
- `tools/uninstall.mjs`: dry-run, recorded-file removal, key restoration, backup.
- `maintenance/check-mods.mjs`: manifest/integrity/layout/keys/license checks,
  optional upstream HEAD check, and optional `herdr-app check` rehearsal.
- `maintenance/refresh-integrity.mjs`.
- `tools/privacy-scan.mjs` for working-tree and Git-history checks.
- Node tests for title parsing, mod rewriting, key merging, hashing, generated
  file exclusion, and install/uninstall safety.
- English and Simplified Chinese READMEs, Gallery-oriented `RECIPE.md`,
  compatibility, maintenance, rollback, privacy, and Repository Health notes.
- `preview.png` captured in an isolated temporary Herdr home with a demo
  repository.

### Changed

- `sheet-tabs-omp` uses an independently written OMP title parser; no code from
  the unlicensed `herdr-omp-auto-tabs` project is included.
- `better-sidebar` home-path shortening no longer depends on one hard-coded
  home path.
- `better-config` follows the live install by omitting two absent icon
  references.

### Security

- Excluded generated `gpui-kit.d.ts` and `jsconfig.json` from the repository.
- Excluded the prebuilt `branch-pr` helper binary; build from vendored source.
- Installer refuses to overwrite existing layouts/mods/keys by default.

### Known limitations

- Validated on Linux x86_64 with Herdr 0.1.20 only.
- macOS/Windows/WSL and other Herdr versions are untested.
- No remote, push, Gallery topic, or public release yet.
