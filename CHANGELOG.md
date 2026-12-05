# Changelog

All notable changes to this project are documented here.
The format follows Keep a Changelog; versions use Semantic Versioning.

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
