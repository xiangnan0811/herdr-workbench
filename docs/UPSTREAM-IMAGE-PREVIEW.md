# Upstream draft: terminal image double-click API

Status: **patch ready for review; not submitted, pushed, or installed over a
running Herdr.** This is the minimal native half of Workbench Image Preview.

- Target: Herdr App `0.1.20`, `4db83ff8e282aa4fb2fbfb35b7b3b9b302dd525e`
- Patch: [`maintenance/patches/upstream/image-preview.patch`](../maintenance/patches/upstream/image-preview.patch)
- Workbench consumer: [`mods/image-preview/`](../mods/image-preview/)
- License: Apache-2.0, matching Herdr App

## Problem

Herdr draws Kitty graphics but only text and links are clickable. A person
looking at a terminal screenshot must find a path, a file, or a screenshot tool;
an inline image sent only as protocol data has no path to click. The terminal
already has the decoded pixels, so the missing piece is a stable identity and a
hit test, not another image decoder.

## Proposed API

1. A root layout key chooses the viewer mod, like `terminal_menu` does:

   ```json
   { "terminal_image_viewer": "image-preview" }
   ```

   It is optional and unknown to older Herdr versions (serde ignores it).
   No key means double-clicking an image keeps its current behavior.

2. A plain double-click that hits a painted Kitty placement emits an internal
   `TerminalEvent::ImageDoubleClick { image, generation, width, height }`.
   A second click is required: the first press still selects text, follows a
   link, or reaches a program that tracks the mouse. No modifier is required.

3. The window resolves the layout's viewer mod and opens a normal overlay with:

   ```json
   {
     "mode": "terminal", "pane": "terminal-view-key", "terminal": "terminal-id",
     "image": 201, "generation": 1, "width": 360, "height": 220
   }
   ```

4. Two Mod API functions copy an image where the existing `image(path)` can
   draw it:

   - `terminalImageFile(pane, image, generation)` → `{path,width,height}` or
     `null` after eviction. It refuses a generation mismatch, an image over
     16384 px a side / 40 MP, or an encode failure.
   - `imageFile(path, {on})` → the same shape for a local PNG/JPEG/WebP/GIF/BMP,
     or `null` for an unsupported format. It refuses files over 16 MiB, images
     over 40 MP, and remote machines (the overlay draws on this one).

   Copies are per-run and identity-named under `data/image-preview/run-<salt>/`,
   written through a unique temp file, and pruned to a 128 MiB per-run target
   (all run copies after 15 min, with a 3 s in-flight grace; a normal quit
   removes the run folder). An OS lock on each run's `owner` file protects another live instance's
   copies; startup removes only unlocked crash leftovers. Each run trims only
   its own copies, so two live runs can temporarily exceed one 128 MiB target.
   At most 256 MiB of decoded terminal bitmaps can be in encode at once; the
   reservation ends when the PNG is written. One terminal preview and one file
   preview are kept open at a time, replacing the previous one. The folder is
   0700 and copies are 0600 on Unix. Closing the overlay drops the view; the
   copy remains reusable until it expires or the budget needs room.

## Implementation notes

- `Placement` already carries image id, generation, cell geometry, source rect,
  and z-order; `Placement::pixel_geometry` already drives painting. The hit test
  reuses that exact geometry, in the same logical coordinate space as the mouse
  event, so scrollback, partial clipping, pane resizing, and DPI changes agree
  with what was painted.
- The topmost placement wins. The check runs after link/scrollbar handling and
  before program mouse capture, only at a plain `click_count == 2`. A picture at
  or below the text layer does not take a double-click when its cell contains
  text, so text selection wins there. The first press still reaches a program
  that captures the mouse; the second press on a picture is consumed by the
  preview (there is no stuck button). Link clicks, wheel scrolling, and
  double-clicks on blank/text cells are unchanged.
- `image_bgra` already existed for painting. The patch adds `image_size`,
  `image_bgra_versioned` (generation check), a dimension guard before the BGRA
  allocation, and asynchronous PNG encoding on at most eight worker threads.
  No pixel data crosses the core protocol; the first export reads the terminal
  bitmap on the UI thread, then hands the copy to the worker.
- The mod is replaceable: another viewer can consume the same props and API.
  The Workbench implementation is not linked into Herdr.

## Tests run

- `cargo check --bin herdr-app` (with Zig 0.16.0 for ghostty-sys): pass.
- `cargo test --bin herdr-app`: 717 passed, 0 failed, 2 ignored (719 total) (includes the 4
  device-pixel/cell-pixel/topmost hit-test cases and multi-instance cache tests).
- `cargo build --bin herdr-app`: pass.
- `cargo build --release --bin herdr-app` (Zig 0.16.0): pass; the release
  binary opened the same isolated layout and direct terminal-image preview.
- Cache tests cover private 0700/0600 permissions, damaged image extensions,
  file-size and dimension refusal, atomic replacement, and run/identity naming.
- Isolated GUI (separate `HERDR_APP_HOME`, debug binary, test layout):
  Kitty `a=T` images with no path; double-click A and B opens the correct image;
  scrolled history; partially visible image; pane/window resize; wheel zoom,
  drag, Fit/1:1, Esc, close button. The native suite covers the text-cell
  filter, not GUI word selection; GUI drag selection was observed and a
  synthetic double-click on text did not visibly select it. No real project
  screenshots were used.
- `herdr-app check` loads the Workbench consumer mod.
- Not run: full upstream test suite, macOS/Windows, Wayland-native (the GUI probe
  used XWayland), a signed release, or a PR submission.

## Compatibility and risk

- Old layouts and mods are unaffected; only a layout that opts in changes
  double-clicks. There is no new dependency or protocol version.
- `terminalImageFile` is intentionally scoped to retained uploads. Eviction is
  reported as `null`, never a fabricated image.
- Image ids can be reused; the generation check prevents a stale preview from
  showing different pixels.
- The overlay trusts the selected mod, as every Herdr mod does. The native patch
  does not scan project files, shell out, or upload anything; it copies only the
  local image path the mod asks for.
- The first export copies the terminal bitmap on the UI thread; later opens reuse
  the identity-named copy. The copy is bounded (40 MP / 16 MiB encoded) and the
  encoder aborts as soon as it would pass 16 MiB, but a very large first image
  can still pause a frame. Moving that copy fully off the UI thread would need a
  terminal snapshot API and is left as follow-up. Repeated double-clicks reuse
  the same terminal overlay; a different picture replaces it.

## Suggested PR text

> Add an opt-in `terminal_image_viewer` layout key and a double-click event for
> painted Kitty placements, plus `terminalImageFile` / `imageFile` Mod API
> helpers. The hit test reuses `Placement::pixel_geometry`, so it follows
> scrollback, clipping, pane resizes, and scale. Existing text, link, wheel, and
> program mouse behavior is unchanged except that the second press on a picture
> belongs to the preview; without the key, double-click behavior is unchanged. Tested with an isolated Herdr 0.1.20 build and synthetic Kitty
> images; includes hit-test unit tests and API docs.

## Apply locally (isolated)

Use the checked-in tool instead of hand-copying commands; it verifies the pinned
baseline and builds with Zig 0.16:

```sh
cd $HOME/code/herdr-workbench
node tools/local-trial.mjs build
```

See [`LOCAL-TRIAL.md`](LOCAL-TRIAL.md) for the instance home, launcher, switching,
rollback, and cleanup. Do not replace or restart a running Herdr while it is in
use, and do not install over the packaged binary automatically.

The Workbench mod installs separately and remains safe on stock 0.1.20: it shows
that terminal image preview needs the native build and does not start failing.
