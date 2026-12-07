# Image preview

Image Preview shows the picture a terminal is already displaying, or an image
file beside it, in a Workbench overlay. It is an original Workbench mod; it is
not a copy of a Gallery mod.

## What works

- **Double-click a terminal image, with no modifier and no path.** The Herdr
  native API reports the Kitty placement under the press, so this works for
  inline images whose only trace is the graphics protocol. The preview uses the
  terminal's retained upload, not a screenshot or a re-scaled placement.
- **Scrollback and partial images.** The hit test uses the painted placement
  geometry, so an image scrolled halfway out of the viewport opens when its
  visible part is double-clicked.
- **Preview controls.** Wheel zooms around the pointer; drag pans; the header
  shows the source resolution and zoom; Fit, 1:1, −, +, and × are buttons;
  double-click toggles Fit/1:1; Esc and × close. Focus and scroll position return
  to the terminal.
- **Files and Ctrl+click.** The Files viewer has a `Preview` button for
  supported local images, and `Ctrl+click` on a detected PNG/JPEG/WebP/GIF/BMP
  path opens the same overlay. A supported local file that is missing or corrupt reports a clear
  message; a cross-machine path is left to Herdr's link handling. Windows/WSL
  guest paths are not distinguished from local paths and are unverified. SVG stays in the
  existing Files viewer but is intentionally not offered to this overlay.

Formats are the ones Herdr's image decoder supports: PNG, JPEG, WebP, GIF, and
BMP (GIF playback depends on the renderer; `image-preview` passes the copied
file straight to `image()`). Images over 16384 px on a side
or 40 megapixels are refused; file copies are capped at 16 MiB, the mod asset
loader's per-file limit. The `1:1` view and `px` readout are logical-pixel
values: at 150%/200% DPI, one image pixel uses 1.5/2 device pixels. The UI
defaults to English (custom overlay callers can pass `{"language":"zh-CN"}` or
`"zh"` in props; built-in terminal/Files/link triggers open in English).

## Requirements

Direct terminal-image double-click needs a Herdr build with the
`terminal_image_viewer` layout key and the `terminalImageFile` / `imageFile` Mod
API. This repository pins Herdr App 0.1.20; the stock 0.1.20 build does **not**
have those APIs. The Workbench installs safely there: terminal double-click is
unavailable, `Ctrl+click` passes back to Herdr's normal link handling, and the
Files viewer still shows `Preview` for a supported local image and displays the
overlay's unsupported-version message when opened. Do not report direct
double-click as available on a build without the native API.

The native patch is in
[`maintenance/patches/upstream/image-preview.patch`](../maintenance/patches/upstream/image-preview.patch)
and is described in [`UPSTREAM-IMAGE-PREVIEW.md`](UPSTREAM-IMAGE-PREVIEW.md).
It applies to Herdr App 0.1.20 at commit
`4db83ff8e282aa4fb2fbfb35b7b3b9b302dd525e`. It adds no dependency and keeps the
existing layout format backward compatible (an old Herdr ignores the new root
key; a layout without the key leaves double-clicks alone).

## Install and remove

The normal `node tools/install.mjs` records `image-preview`, adds
`layouts/workbench.json`'s `terminal_image_viewer` and `link_handlers` entries,
and writes the mod. A second full install is deliberately refused with guidance
to use `tools/update.mjs` (or uninstall first), rather than overwriting the
recorded install; theme-only installs are repeatable. `node tools/uninstall.mjs`
removes only the recorded Workbench mod and restores the saved layout; it does
not touch Herdr's own mods. See [`MAINTENANCE.md`](MAINTENANCE.md) and
[`ROLLBACK.md`](ROLLBACK.md) for the general lifecycle.

## Test images

The acceptance fixtures are generated, not real screenshots:

```sh
tests/fixtures/image-preview/make-images.sh /tmp/herdr-image-fixtures
python3 tests/fixtures/image-preview/emit-kitty.py /tmp/herdr-image-fixtures/a.png /tmp/herdr-image-fixtures/b.png
```

The emitter writes `a=T` Kitty graphics with no filename in the terminal text.
Run it in a terminal, then double-click either picture. `--hold` keeps the
process alive for a manual session. The script requires ImageMagick for the
fixtures only.

## Limits

- Another machine's image is not copied here; the preview refuses it rather
  than showing a stale local file.
- A closed or evicted terminal upload cannot be recovered; the overlay reports
  that the image is no longer available.
- The first open of a large terminal image copies its bitmap on the UI thread
  before the worker encodes it; repeat opens use the cached copy. The 4-byte
  path copies one row at a time in native code, but a 40 MP picture can still
  pause briefly. The measured 0.45 s first paint / 0.96 s copy-and-encode /
  0.09 s repeat-open figures were for a 3840×2160 local file, not terminal
  mode; terminal-mode large-image timing has not been measured separately.
- Copies live under the app home in `data/image-preview`. Each app run owns a
  `run-<salt>/` folder whose `owner` file holds an OS lock; a second run never
  deletes a locked run's files. Normal quit removes the run folder, and startup
  removes an unlocked folder after a 1 min creation grace, so a crash does not
  leave copies behind. All copies inside a run expire after 15 min or earlier
  when the 128 MiB per-run target needs room; a normal quit removes them before
  that. A legacy root-level file copy from an older build is kept for one hour.
  Another live run is counted but never evicted; each run trims only its own
  copies, so two open instances can temporarily hold more than one target.
  Writes use a 3 s in-flight grace, the folder is 0700, copies are 0600, and an
  encode that would exceed 16 MiB is aborted by its writer instead of being
  written to disk first. At most 256 MiB of decoded terminal bitmaps can be in
  encode at once. Two 40 MP previews exceed that byte budget, so the second
  reports a clear retry message instead of allocating another copy. Opening a new
  terminal picture closes the previous native preview, and file/link opens
  replace the previous file preview through the native `image-preview-file`
  dialog key. The key lives in the window's overlay list, not in persisted
  shared state, so it cannot close an overlay left over from another app run.
  A displayed 40 MP preview still decodes to about 150 MiB in the renderer;
  that retained decode is outside the encode reservation and is bounded by
  keeping at most one terminal and one file preview open. Nothing is uploaded.
- There is no multi-image next/previous navigation, copy, Save As, or system
  viewer integration in this version.
