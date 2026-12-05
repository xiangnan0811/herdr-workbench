# better-config provenance

- Upstream: https://github.com/munza/herdr-mods
- Upstream path: `better-config/mods/better-config`
- Commit/baseline: `35425e69d48523e8d90cfb7611524b0af8827e24`
- License: Apache-2.0
- Copyright: Copyright 2026 Tawsif Aqib

## Local changes

- `mod.json` adds the `Config` palette entry. JavaScript is unchanged.
- The live install lacks `icons/check.svg` and `icons/chevron-down.svg`; upstream `mod.json` referenced them. The workbench copy follows the live, working install and does not reference those files.

## Redistribution

Apache-2.0 permits redistribution and modification. Keep the upstream license and NOTICE files with the code.

See `THIRD_PARTY_NOTICES.md` and `third_party/` for the full license texts. The local diff is recorded in `maintenance/patches/upstream/better-config.patch` when non-empty.
