# sheet-tabs-omp provenance

- Upstream: https://github.com/herdrdev/herdr-app
- Upstream path: `mods/sheet-tabs (native)`
- Commit/baseline: `Herdr App 0.1.20 shipped mod`
- License: Apache-2.0
- Copyright: Herdr Desktop contributors; OMP-specific modifications by herdr-workbench contributors

## Local changes

- Clone of the native `sheet-tabs` mod with Engineering toolbar and palette entries: Files, Changes, PR, Health, Graph, Hide panel, Graph tab reuse.
- `names.js` uses a new `title.js` parser to rename OMP tabs from terminal titles while preserving manual tab names.
- `sidebar.js`, `foot-left.svg`, `foot-right.svg`, and `preview.svg` are carried from the live baseline.

## Redistribution

Base mod is Apache-2.0. The OMP naming code is an independent implementation; see `third_party/alanszhang-herdr-omp-auto-tabs/README.md`.

See `THIRD_PARTY_NOTICES.md` and `third_party/` for the full license texts. The local diff is recorded in `maintenance/patches/upstream/sheet-tabs-omp.patch` when non-empty.
