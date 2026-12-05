# Compatibility

## Validation matrix

The v0.2 candidate was built and tested on 2026-12-05. Only the rows marked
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
| Font | Maple Mono NF CN | Installed; nonexistent configured families fell back in an isolated launch |
| macOS | any | **Not validated** |
| Windows / WSL | any | **Not validated** |
| Wayland | any | **Not validated** |
| Herdr other than 0.1.20 | any | **Not validated** |

“Validated” means the command or behavior was actually exercised. It does not
mean the whole product, every dependency combination, or every platform has been
audited.

## What was actually run

- `npm test`: **25 tests passed** (Gallery native install/collision flow,
  install/uninstall safety, missing Go, missing-`gh` panel state, English/Chinese
  fallback, rewriting, key merge, hashing, generated-file exclusion, title/Health
  parsers).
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
- All eight upstream patches applied to their pinned trees; the resulting files
  match `mods/` exactly (excluding generated files, `SOURCE.md`, and the optional
  helper binary). `better-files` has no changes beyond `SOURCE.md`.
- Manual isolated preview: separate core, `HERDR_APP_HOME`, Xvfb display, and a
  synthetic Git repository. The live config was not modified.
- Isolated no-optional-dependency launch: PATH without `gh` or OMP, installer
  `--no-build`, and settings naming nonexistent UI/terminal fonts. The workbench
  opened, Files/PR/Health rendered, and `herdr-app status` reported no errors;
  font loading logged fallback warnings only.

## What was not run

- Go removed from PATH during the GUI launch (the helper was intentionally not
  built; its absence is covered by the installer and build tests).
- A machine where the OS has no fallback font at all (the launch used nonexistent
  configured families and observed fallback warnings).
- Live PR/check data against GitHub.
- macOS, Windows/WSL, Wayland, HiDPI, light/dark theme switching.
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
  fonts, window sizes, or display scaling.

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
