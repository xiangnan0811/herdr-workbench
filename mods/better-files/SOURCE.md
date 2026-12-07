# better-files provenance

- Upstream: https://github.com/munza/herdr-mods
- Upstream path: `better-files/mods/better-files`
- Commit/baseline: `35425e69d48523e8d90cfb7611524b0af8827e24`
- License: Apache-2.0
- Copyright: Copyright 2026 Tawsif Aqib

## Local changes

- `views/ui.js` input fields use the theme background as fill and the theme `input` color as a border.
- `files/model.js` adds `isPreviewImage` for local PNG/JPEG/WebP/GIF/BMP files.
- `views/viewer.js` adds a Preview action for local PNG/JPEG/WebP/GIF/BMP
  images; it opens the `image-preview` overlay instead of duplicating zoom and
  pan. SVG stays in the existing viewer because the preview decoder lacks it.

## Redistribution

Apache-2.0 permits redistribution and modification. Keep the upstream license and NOTICE files with the code.

See `THIRD_PARTY_NOTICES.md` and `third_party/` for the full license texts. The local diff is recorded in `maintenance/patches/upstream/better-files.patch` when non-empty.
