# Changelog

All notable changes to this project are documented here.
The format follows Keep a Changelog; versions use Semantic Versioning.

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
