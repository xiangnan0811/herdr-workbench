# Compatibility

## Validation matrix

The baseline was recorded and tested on 2026-12-05.

| Item | Value | Status |
| --- | --- | --- |
| Herdr App | 0.1.20 | Validated: live checks, isolated preview, staged install |
| OS | Linux x86_64 | Validated |
| Display | X11 / Xvfb `:99` for the preview | Validated for screenshot capture |
| Node.js | 24.18.0 | Validated (`node --test`, tools) |
| Go | 1.27.4 | Available; helper build is optional and not required by the tests |
| `gh` | 2.106.1 | Available; PR/CI data is not exercised by automated tests |
| OMP | 19.4.4 | Available; tab-title behavior is covered by parser tests |
| Font | Maple Mono NF CN | Installed; fallback is documented, not visually tested |
| macOS | any | **Not validated** |
| Windows / WSL | any | **Not validated** |
| Wayland | any | **Not validated for this repository's tests** |
| Herdr other than 0.1.20 | any | **Not validated** |

“Validated” means the command or behavior was actually exercised in this
workspace. It does not mean the whole product has been audited.

## What was actually run

- `npm test`: 14 tests passed (title parser, Repository Health parsers, rewriting,
  key merge, hashing, generated-file exclusion, install/uninstall safety).
- `npm run check`: 11 mods, layout, key section, and license/notice presence.
- `node maintenance/check-mods.mjs --rehearse`: real `herdr-app check` on all 11
  mods; all passed.
- Install/uninstall test: fake `herdr-app` with a temporary app home; existing
  mod, layout, and global keys remained intact.
- Manual isolated preview: separate core, `HERDR_APP_HOME`, Xvfb display, and a
  demo Git repository. The live config was not modified.

## Constraints

- Herdr mods are trusted local JavaScript. They can execute commands and read
  files; install only from sources you trust.
- The layout requires Herdr's native `sheet-side` and `sheet-pane` mods. It does
  not bundle them.
- `sheet-tabs-omp` is a copy of the Herdr 0.1.20 `sheet-tabs` mod with local
  changes. A future Herdr release may change the native mod API; re-run the
  checks and inspect the diff before upgrading.
- `branch-pr` calls `git` and, when available, `gh`. The helper is built from
  source; a missing Go toolchain leaves Branch PR without the helper.
- `repository-health` is read-only by design: it runs `git` queries and writes
  only its own localStorage snapshots. It never fetches, commits, resets, cleans,
  prunes, or deletes.
- The preview is a screenshot, not a pixel-perfect guarantee across themes,
  fonts, window sizes, or display scaling.

## Platform notes

### Linux

This is the only validated platform. `notify-send` is used by `better-alerts`
when available; the mod is designed to degrade when it is not.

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
