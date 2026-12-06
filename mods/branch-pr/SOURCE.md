# branch-pr provenance

- Upstream: https://github.com/munza/herdr-mods
- Upstream path: `branch-pr/mods/branch-pr`
- Commit/baseline: `35425e69d48523e8d90cfb7611524b0af8827e24`
- License: Apache-2.0
- Copyright: Copyright 2026 Tawsif Aqib

## Local changes

- `main.js` context key includes all pane branches, with a 1.5s poll, 250ms ask, and 5s Git HEAD probe.
- The prebuilt `bin/herdr-pr` from the live install is not vendored. The Apache-2.0 Go helper source is in `third_party/munza-herdr-mods/branch-pr-helper/` and is built by the installer when Go is available.
- The PR search input uses the theme background as fill and `input` as a border.

## Redistribution

The helper is Apache-2.0. Its upstream `install` command copies the mod and builds the helper; the workbench installer builds the helper directly from the vendored source.

See `THIRD_PARTY_NOTICES.md` and `third_party/` for the full license texts. The local diff is recorded in `maintenance/patches/upstream/branch-pr.patch` when non-empty.
