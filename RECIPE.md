# Herdr Workbench

A three-column Herdr workspace for parallel agent work: spaces and an agent inbox on the left, the active terminal with an Engineering tab bar in the center, and a switchable review stack for files, changes, pull requests, and repository health on the right. The right stack is hidden until a tab-bar button or shortcut opens it.

![Herdr Workbench](preview.png)

## What you see

- **Left sidebar:** 320 px wide (fixed-width in this layout; `min: 44`, `max: 480`, `resizable: false`). The top 46 px strip is the native `sheet-side` header. Below it, the upper half is a `better-sidebar` spaces list and the lower half is the `t3-inbox` agent list; the footer is the native `sheet-side` footer. Space names are disambiguated by folder or branch when two spaces share a name, and the home directory is shortened.
- **Center:** a 46 px `workbench-tabs` bar above the active terminal. The bar shows terminal tabs, a close button per tab, a new-tab button, and the Engineering buttons **Files**, **Changes**, **PR**, **Health**, **Graph**, and **Hide**. The terminal uses the native `sheet-pane` header and the active tab follows the Space.
- **Right stack:** 368 px wide (resizable 280–900 px), hidden by default. It contains `better-files`, `better-changes`, `branch-pr`, and `repository-health` in one stack. Selecting **Files**, **Changes**, **PR**, or **Health** reveals the stack and selects that panel; **Hide** hides it.
- **Floating & Overlays:** `better-alerts` sits at the bottom-right edge and shows bounded desktop notifications without taking a pane. `image-preview` is registered on `terminal_image_viewer` and `link_handlers` to zoom and pan terminal Kitty images and local image files in a dialog overlay.
- **Chrome:** no title bar, 11 px rounded sheet/panel corners, 8 px side/bottom margins, and a 6×18 px terminal padding. `pane_gaps` defaults to `off` in the layout (`config/settings.example.json` sets `4` for 4 px gaps). The look follows the selected Herdr theme (Paper or the user's choice by default); the optional bundled themes are in `themes/`.

## How it behaves

- **Agent status:** the `t3-inbox` list groups agents by their reported state. Working agents use Herdr's working color and activity text; blocked or waiting agents use the blocked color; completed agents use the done color; idle agents use the muted color. The list updates from live pane/agent data, not from a separate database. A space with agents shows the same labels in the sidebar. If no agent reports a status, the inbox shows its empty message.
- **Spaces and tabs:** clicking a space selects it; clicking a tab selects that terminal. A tab's label follows the terminal program or a manual name. With OMP installed, a tab whose program is OMP may take the session title from the OMP title marker; a name the user typed is preserved. Without OMP, labels stay as Herdr names them.
- **Engineering panel:** Files, Changes, PR, and Health each write the panel choice for the current space to Herdr's local storage, so returning to that space restores the last panel. On a space switch the tab bar restores a valid saved panel, otherwise it leaves the stack hidden. The buttons work with the mouse and the six layout shortcuts.
- **Git graph:** **Graph** focuses an existing `git-graph` tab for the space, or opens a new one on the first pane/space folder that is a Git work tree. If no folder is a repository, it shows an English notification and changes nothing.
- **Changes:** worktree selector, per-space pin/follow behavior, History and ahead-count labels, split diff, and stage/commit controls. It reads and writes the selected repository as a normal Git client would.
- **PR and CI:** branch and pull-request context, checks, conversations, files, and worktrees. Data comes from the optional helper, which calls `gh`; without `gh` or the helper the panel shows an availability error and the other panels continue.
- **Health:** read-only local Git inspection of status, worktrees, branches, stashes, ahead/behind and unpushed commits. It can save a baseline snapshot and compare a later read, but it never fetches, commits, resets, cleans, prunes, deletes, or opens worktrees. Snapshots are stored in local storage keyed by the repository's Git common directory. The default UI is English; a pane prop `{"language":"zh-CN"}` selects the built-in Simplified Chinese copy.
- **Image Preview:** double-clicking an inline terminal Kitty image (on a patched Herdr build with `terminalImageFile` / `imageFile`), clicking **Preview** in `better-files`, or `Ctrl+click`ing a local PNG/JPEG/WebP/GIF/BMP path opens `image-preview` with pointer wheel zoom, drag pan, Fit, and 1:1 toggle. On stock Herdr 0.1.20 without the native image API, terminal double-click is unavailable, `Ctrl+click` falls through to Herdr's normal link handling, and opening **Preview** in Files shows an unsupported-version message.
- **Alerts:** desktop notifications are deduplicated, queued, and bounded (120 s timeout, at most four visible). They do not block the terminal.
- **Resizing and layout options:** the sidebar is fixed-width in this layout (`resizable: false`) while the panel stack is resizable; `pane_gaps` defaults to `off` and can be set to `off`/`4`/`8`/`12` through layout options (alongside `sidebar_button`, `space_marks`, and `helpers`). Nothing in the layout definition opens a network connection by itself.

## Built from

The layout is a clone of Herdr App 0.1.20's `main` layout with `workbench` as the id. Its node tree and root hooks are:

```text
root (row, pane_gaps default=off, terminal_image_viewer=image-preview, link_handlers=[image-preview], preview mods/workbench-tabs/preview.svg)
├── sidebar (column, 320 px, resizable=false)
│   ├── sidebar-top (sheet-side, part=top, 46 px)
│   ├── sidebar-lists (column)
│   │   ├── spaces (better-sidebar, view=spaces)
│   │   └── agents (t3-inbox)
│   └── sidebar-footer (sheet-side, part=foot, 32 px)
└── work (column)
    ├── tabs (workbench-tabs, 46 px)
    ├── work-body (row)
    │   ├── sheet-left-margin (8 px, hidden)
    │   ├── sheet (row)
    │   │   ├── main (active tab's pane, sheet-pane header, 32 px)
    │   │   └── panel (column, 368 px, hidden)
    │   │       └── panel-body (stack, active=files)
    │   │           ├── files (better-files)
    │   │           ├── changes (better-changes)
    │   │           ├── pull-requests (branch-pr)
    │   │           └── health (repository-health)
    │   └── sheet-right-margin (8 px)
    └── work-bottom (8 px)
floating: better-alerts (bottom, align=end)
titlebar: none
```

Mods and their roles (all 12):

| Mod | Role | Source |
| --- | --- | --- |
| `workbench-tabs` | Engineering tab bar, panel buttons, palette, optional OMP title sync | clone of Herdr's native `sheet-tabs` |
| `better-sidebar` | Spaces list with disambiguation and home-path shortening | `munza/herdr-mods` |
| `t3-inbox` | Agent inbox, filters, pins, snooze | `JinJieBeWater/herdr-t3-inbox` |
| `better-files` | File tree, viewer, and Preview launcher | `munza/herdr-mods` |
| `image-preview` | Terminal image and image-path preview overlay with zoom, pan, Fit/1:1 | original work in this repository |
| `better-changes` | Diff review, worktrees, history, commit controls | `munza/herdr-mods` |
| `branch-pr` | PRs, CI checks, conversations, files, worktrees | `munza/herdr-mods` |
| `repository-health` | Read-only Git health and cleanup snapshot | original work in this repository |
| `git-graph` | Commit graph and repository picker | `rabeeh-ta/herdr-git-graph` |
| `better-search` | Search palette entry | `munza/herdr-mods` |
| `better-config` | Herdr settings editor palette entry | `munza/herdr-mods` |
| `better-alerts` | Bounded desktop notification popup | `munza/herdr-mods` |

The native `sheet-side` and `sheet-pane` mods ship with Herdr and are not copied. Exact commits, local changes, licenses, and hashes are in `maintenance/mods-manifest.json` and each mod's `SOURCE.md`; third-party notices are in `THIRD_PARTY_NOTICES.md`.

Keys are in the root `keys.json`, not inside a mod:

```json
{
  "layout:workbench": {
    "ctrl-alt-1": "workbench-tabs.show-files",
    "ctrl-alt-2": "workbench-tabs.show-changes",
    "ctrl-alt-3": "workbench-tabs.show-pr",
    "ctrl-alt-4": "workbench-tabs.show-health",
    "ctrl-alt-5": "workbench-tabs.open-git-graph",
    "ctrl-alt-0": "workbench-tabs.hide-panel"
  }
}
```

Merge those bindings into `~/.config/herdr-app/keys.json` under `layout:workbench`; do not replace the user's `global`, `terminal`, or other layout sections. Ask before replacing a binding that already exists. The optional global Search and Config bindings are only in `config/keys.reference.json` and are not part of the layout install.

Programs used at runtime: `git` for Changes, Health, Graph, and sidebar branch labels; optional `gh` through the Branch PR helper; `notify-send` on Linux (or `osascript`/`open` on macOS) for alerts; optional OMP only for title parsing. The helper is built from the vendored Apache-2.0 Go source when Go is available. No font binary is bundled.

**Native Gallery install:** an agent can rebuild this from an empty folder by reading this recipe and copying the files: `layouts/workbench.json` to `layouts/`, every folder under `mods/` to `mods/`, and merging `keys.json`. The project installer also copies the optional `themes/wb-*.json`; a Gallery install may copy them into `themes/` separately, but they are not required for the layout. It must rename a colliding layout file or mod folder and update the layout's `mod` values, `terminal_image_viewer`, `link_handlers`, cross-mod `openOverlay` / asset / command references, and key command prefixes. The project installer is an optional convenience, not a requirement.

## Watch out

- **Do not overwrite an existing setup.** Herdr keeps user layouts, mods, and keys in one config directory. Rename on collision; never merge a whole `keys.json`. A layout named `workbench` and a mod named `workbench-tabs` are the expected names, but they may already exist.
- **The right stack starts hidden.** Press a panel button or `Ctrl+Alt+1`–`4`; `Ctrl+Alt+0` hides it. If a shortcut does nothing, check that the `layout:workbench` section was merged and that Herdr was restarted.
- **Direct terminal-image preview requires the opt-in native patch.** On stock Herdr 0.1.20, `image-preview` loads safely, terminal double-click is unavailable, `Ctrl+click` stays with Herdr's link handling, and Files' **Preview** reports the missing native API. `repository-health` defaults to English and accepts `{"language":"zh-CN"}` in layout pane props; `image-preview` also defaults to English (with `zh-CN` available to custom overlay callers via `props.language`).
- **OMP is optional.** Without OMP, the tab bar and all panels work; only OMP-specific renaming is inactive. The parser recognizes only titles beginning with `π`; a future OMP title change needs a parser update.
- **`gh` and Go are optional.** Without Go, the installer prints a warning and skips the Branch PR helper; it does not fail the layout. Without `gh`, Branch PR cannot show PR or CI data. The other panels do not depend on either.
- **The recommended font is not installed.** `Maple Mono NF CN` is a visual recommendation only. Herdr falls back to the configured/system monospace font; this layout does not copy, install, or change a global font. Fonts with CJK coverage may be needed for Chinese agent titles.
- **Health is read-only by design.** It runs local `git` reads and stores snapshots in Herdr's local storage. It never cleans a worktree; the "cleanup acceptance" comparison is evidence, not a deletion action. "Merged in Git ancestry" is not the same as a merged PR.
- **Capability disclosure:** the mods can execute `git`, `gh`, notification commands, and local file reads/writes in the folders you open. Branch PR and `check-mods --updates` access GitHub when invoked, `git-graph` checks GitHub releases at most once a day (and has an explicit Fetch button), `better-search` can query configured Branch PR/Issue helpers, and `better-files` fetches remote HTTP(S) image URLs referenced in opened Markdown files. Review `docs/SECURITY.md` before installing on a shared machine.
- **Platform scope:** only Linux x86_64 with Herdr App 0.1.20 is validated. macOS, Windows/WSL, and other Herdr versions are unverified; the layout uses native 0.1.20 node types and may need adaptation after an upgrade.
- **Preview is a demo.** The screenshot uses a synthetic repository (`herdr-workbench (demo)`) and a temporary Herdr home; it contains no real project or agent data.

## Done when

1. `npm test` passes and `npm run check` reports all 12 mods with matching integrity.
2. In a clean checkout, `node maintenance/check-mods.mjs --rehearse` passes each mod against Herdr 0.1.20, or the same checks pass in a throwaway `HERDR_APP_HOME`.
3. A fresh install into an empty config creates `layouts/workbench.json`, all 12 mod folders, and only the `layout:workbench` key section without touching another layout, mod, or key.
4. An install next to an existing `workbench-tabs` folder with `--on-conflict rename` leaves the original untouched, installs a namespaced copy, and rewrites every layout, asset, and key command reference.
5. Selecting the layout shows the spaces list, the agent inbox, the Engineering tab bar, the active terminal, and a hidden right stack; Files, Changes, PR, Health, Graph, and Hide all respond.
6. Changes and Health read a Git repository and do not modify it. Health's snapshot/compare path works. Branch PR without `gh`/helper shows an unavailable state while the other panels stay usable.
7. With no OMP, no `gh`, no Go, and no recommended font on `PATH`/system, the layout installs and opens, and the only degradation is the documented one.
8. Uninstall removes only recorded workbench files and restores the previous key section; any pre-existing user files remain byte-for-byte unchanged.
9. `npm run privacy` and `node tools/privacy-scan.mjs --history` report no findings, and `preview.png` has been reviewed by hand.
