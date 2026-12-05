# workbench-tabs maintenance baseline

## Native baseline

- Herdr App: `0.1.20`
- Native mod: the shipped `sheet-tabs` (Herdr-owned; read-only)
- Native `main.js` SHA-256: `8c3b49d3904d98d3008a16d4ddce8bde10ff2ff06d7f9f4ee69682731d2def8a`
- Native `sidebar.js` SHA-256: `a5d7ad9dd3fc0dcbcd0b4179c35e24bdb6853379d74ee7f4f69ca58f60a96833`
- Native `mod.json` SHA-256: `ef07988dcd229c7f9197330896b048d35c73e6227fe41ed4996852f6db832d67`

Hashes for the workbench copy are in `baseline.txt`. The full live diff is in
`full.diff`; the repo-relative patch is
`maintenance/patches/upstream/workbench-tabs.patch`.

## What differs

1. `main.js` imports `./names.js`, runs `syncOmpNames()` once and every 3
   seconds from `init()`, and adds the Engineering toolbar/palette. The clone
   asset path is `mods/workbench-tabs/`.
2. `names.js` renames only tabs whose pane program is OMP, using the pure
   parser in `title.js`. It preserves a name the person typed.
3. `mod.json` adds `cloned_from` and six palette entries.
4. `sidebar.js`, `foot-left.svg`, `foot-right.svg`, and `preview.svg` come from
   the live baseline.

No native layout, key, tab-status, panel, swipe, rename, close, responsive,
sheet-color, sidebar, or window-button code was changed.

## OMP naming is independently implemented

The old live `names.js` said it was adapted from
`alanszhang/herdr-omp-auto-tabs` commit
`4393d50ed876eac04a5e87c398c78284b6708b53`. That repository has no license, so
its code is **not** in this repository.

`title.js` was written from the observed title format:
`π <status glyph> <optional category>: <label>`. `names.js` was rewritten around
it. The upstream project is cited only as a behavioral reference. See
`third_party/alanszhang-herdr-omp-auto-tabs/README.md`.

## Reapply after a Herdr update

Do not edit the shipped mod.

1. `herdr-app do mod.clone --name sheet-tabs --as workbench-tabs-next`
2. Compare the new native `main.js` with the 0.1.20 hash above.
3. Copy `title.js`, `names.js`, `sidebar.js`, and the SVG assets from
   `mods/workbench-tabs/` into the new clone.
4. Port the small `main.js` hunks: the `names.js` import, the `init(_props, cx)`
   timer, and the Engineering toolbar/palette. Re-diff if line positions moved.
5. Point every `mods/workbench-tabs/` asset path at the new clone name.
6. `herdr-app check <new clone>`, then check OMP and non-OMP tabs, a manual
   rename, and the tab-bar controls in the running app.

If the clone name changes, the layout and keys must be updated together. The
installer's `--on-conflict rename` path does this rewrite automatically for a
fresh install; it does not rewrite an existing live layout.

## Known limits

- One 3-second timer; it writes shared state only when a title changes.
- Only titles beginning with `π` and programs whose key/name is `omp` are
  touched. An OMP title-format change requires a parser update.
- A manual tab name is preserved unless it equals the program default or the
  last name this integration assigned.
- The clone is not in Herdr's `installed.json`; this directory is its version
  and patch record.
- Re-check after every Herdr upgrade.
