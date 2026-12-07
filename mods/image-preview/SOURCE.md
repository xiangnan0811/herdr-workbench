# image-preview provenance

- Upstream: none (original work in this repository)
- License: Apache-2.0
- Copyright: Copyright 2026 herdr-workbench contributors

## Local changes

- Original overlay for terminal kitty images and local image files.
- `main.js` is the view; `model.js` holds fit, zoom and pan geometry so it can be
  tested without GPUI; `i18n.js` holds English (default) and Simplified Chinese
  (`props.language` = `"zh-CN"` / `"zh"`) UI copy; `link.js` opens the same
  overlay for a Ctrl/Cmd-clicked image path.
- The preview does not import another mod or the layout.

## Herdr dependency

`terminalImageFile` and `imageFile` are provided by Herdr's mod host starting
with the version that adds terminal image double-click. The overlay checks for
them at runtime and reports a clear message instead of failing to load on an
older app. A layout can disable the gesture by omitting
`terminal_image_viewer`.

## Redistribution

Original work, Apache-2.0. File preview needs a Herdr build with the native
`imageFile` host call; terminal double-click additionally needs
`terminal_image_viewer` and `terminalImageFile`. Stock 0.1.20 loads the mod but
reports the missing capability instead of failing to start.
