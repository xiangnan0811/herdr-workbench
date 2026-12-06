# Compatibility

## Validation matrix

Version 0.3.0 was built and tested on 2026-12-05/06. Only the rows marked
**Validated** are supported claims.

| Item | Value | Status |
| --- | --- | --- |
| Herdr App | 0.1.20 | Validated: live checks, isolated preview, staged install, real `herdr-app check` |
| OS | Linux x86_64 | Validated |
| Display | X11 / Xvfb `:99` for the preview | Validated for screenshot capture only |
| Node.js | 24.18.0 | Validated (`node --test`, tools) |
| Go | 1.27.4 | Helper build validated; the installation path with **no Go** is tested |
| `gh` | 2.106.1 | Present; no-`gh` PATH launch tested; live PR data **not** exercised |
| OMP | 19.4.4 | Present; parser and no-OMP launch tested; no live OMP session |
| Light themes | `wb-daylight`, `wb-linen`, `wb-mist` | Validated: final palette, Settings Light list, GUI/CLI switch, per-layout light/dark, hot reload, Linen restart, Paper/Graphite regression |
| Wayland | GNOME, 4K @ 150% | Validated for one isolated window; other scales/compositors not validated |
| Font | Maple Mono NF CN | Installed; nonexistent configured families fell back in an isolated launch |
| macOS | any | **Not validated** |
| Windows / WSL | any | **Not validated** |
| Herdr other than 0.1.20 | any | **Not validated** |

“Validated” means the command or behavior was actually exercised. It does not
mean the whole product, every dependency combination, or every platform has been
audited.

## What was actually run

- `npm test`: **47 tests passed** (Gallery native install/collision flow,
  install/uninstall safety, missing Go, missing-`gh` panel state, English/Chinese
  fallback, rewriting, key merge, hashing, generated-file exclusion, title/Health
  parsers, theme structure/contrast/lifecycle).
- `npm run check`: 11 mods, layout references, key section, manifest, license
  and notice presence, and integrity hashes.
- `node maintenance/check-mods.mjs --rehearse`: real `herdr-app 0.1.20` check on
  all 11 mods; all passed.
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
