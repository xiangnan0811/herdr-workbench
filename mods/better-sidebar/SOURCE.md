# better-sidebar provenance

- Upstream: https://github.com/munza/herdr-mods
- Upstream path: `better-sidebar/mods/better-sidebar`
- Commit/baseline: `35425e69d48523e8d90cfb7611524b0af8827e24`
- License: Apache-2.0
- Copyright: Copyright 2026 Tawsif Aqib

## Local changes

- `views/spaces.js` adds same-name space disambiguation using folder/branch suffix and tooltip.
- The home-directory shortening regex is `/home/`-aware instead of relying on a single hard-coded path.
- Space avatars choose black or white text from the fill’s relative luminance (`views/ink.js`).

## Redistribution

Apache-2.0 permits redistribution and modification. Keep the upstream license and NOTICE files with the code.

See `THIRD_PARTY_NOTICES.md` and `third_party/` for the full license texts. The local diff is recorded in `maintenance/patches/upstream/better-sidebar.patch` when non-empty.
