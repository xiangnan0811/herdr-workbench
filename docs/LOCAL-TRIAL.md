# Local trial: patched Herdr beside the official app

This page is the supported way to try direct terminal-image double-click on this
machine. It builds a separately named Herdr App from the checked-in native
patch, installs Workbench into its own `HERDR_APP_HOME`, and leaves the official
app, its config, its desktop entry, and the running `herdr-core` alone.

It does not publish, push, tag, or replace `$HOME/.local/bin/herdr-app`.

## What is shared and what is separate

| Thing | Official app | Trial app |
| --- | --- | --- |
| Binary | `$HOME/.local/bin/herdr-app` | `$HOME/.local/share/herdr-app-image-preview/herdr-app` |
| Config/mod/theme home | `~/.config/herdr-app` | `~/.config/herdr-app-image-preview` |
| App socket | `~/.config/herdr-app/herdr-app.sock` | `~/.config/herdr-app-image-preview/herdr-app.sock` |
| Launcher/window ID | `herdr-app` | `herdr-app-image-preview` |
| Agents and terminal sessions (`herdr-core`) | shared by default | shared by default |

`HERDR_APP_HOME` separates settings, keys, layouts, themes, mods, preview cache,
window placement, and the app control socket. It does **not** start a second
`herdr-core`. `Core::connect()` runs `hc connect`; the core keeps terminal
sessions while any app window is closed and accepts more than one holder. That
is why closing the official window does not stop agents, and why the trial app
can show the sessions that were already running.

Use one app window at a time for ordinary work. Two holders are supported, but
two windows must not type into the same pane at the same time.

## One-time build and install

Zig 0.16 is required by `ghostty-sys`; the system Zig 0.17 does not work. Keep a
0.16 binary somewhere stable so a reboot does not remove it:

```sh
mkdir -p $HOME/.cache/herdr-workbench-tools
cp -a /tmp/zig-x86_64-linux-0.16.0 $HOME/.cache/herdr-workbench-tools/zig-0.16.0
```

Then build and install. The build first proves that the local native worktree is
clean, based on the pinned upstream commit, and exactly matches
`maintenance/patches/upstream/image-preview.patch`:

```sh
cd $HOME/code/herdr-workbench
node tools/local-trial.mjs build
node tools/local-trial.mjs install
```

`build` verifies and builds `$HOME/code/herdr-app-image-native`, then
installs the release binary under
`$HOME/.local/share/herdr-app-image-preview/herdr-app`.
`install` installs Workbench from this checkout into
`$HOME/.config/herdr-app-image-preview` and writes the launcher
`$HOME/.local/bin/herdr-app-image-preview`.

To reuse the official settings, keys, programs, and theme files in the trial
home (without overwriting any file already there), run the install once with:

```sh
node tools/local-trial.mjs install --copy-config
```

The installed mods are the Workbench set, not a blind copy of the official
`mods/` folder. This avoids duplicate or user-edited mods appearing twice.

## Launch

```sh
$HOME/.local/bin/herdr-app-image-preview
```

`install` (and the first `launch`) selects the `workbench` layout when the trial
home has no layout choice yet; an existing choice wins. Pick `workbench` in the
layout menu if the window shows Herdr's bare `main` layout. The launcher sets:

```sh
HERDR_APP_HOME=$HOME/.config/herdr-app-image-preview
HERDR_APP_ID=herdr-app-image-preview
```

The trial app connects to the same core as the official app. Existing agents
continue; the trial app is a second frontend, not a second agent runtime.

## Switch between official and trial

1. In the window you are leaving, quit the **window** normally. Do not run
   `hc server stop`; that would end the agents.
2. Start the other frontend:
   - trial: `$HOME/.local/bin/herdr-app-image-preview`
   - official: `$HOME/.local/bin/herdr-app`
3. If the trial window still shows Herdr's bare `main` layout, pick `workbench`
   from the layout menu; a fresh trial home is selected automatically.

The official window and the trial window can both connect, but keep one visible
for normal work. Closing either window leaves the core and its terminals alive.

## Update the trial build

After pulling Workbench changes and syncing the native worktree:

```sh
cd $HOME/code/herdr-workbench
node tools/local-trial.mjs build
node tools/local-trial.mjs update
```

`update` backs up and updates the Workbench install in the trial home only. It
does not touch `~/.config/herdr-app`. Re-run `build` first when the native patch
or its baseline changes.

## Roll back and clean up

Switch back to the official app first; this is the actual rollback:

```sh
# quit the trial window, then:
$HOME/.local/bin/herdr-app
```

Remove the Workbench install from the trial home (it keeps a normal Workbench
backup and does not touch the official home):

```sh
cd $HOME/code/herdr-workbench
node tools/local-trial.mjs uninstall
```

Remove the launcher and patched binary when they are no longer wanted:

```sh
rm $HOME/.local/bin/herdr-app-image-preview
rm -rf $HOME/.local/share/herdr-app-image-preview
```

Remove the trial App Home only after confirming no trial window is open:

```sh
rm -rf $HOME/.config/herdr-app-image-preview
```

Nothing above removes `$HOME/.local/bin/herdr-app`, the official config,
the desktop entry, or the core. If a trial launch fails, launch the official
binary again; no official file was modified.

## Verification and limits

- `node tools/local-trial.mjs build` and `install` were run against the actual
  local paths above; the installed binary reports `herdr-app 0.1.20`.
- The release build uses the checked-in patch, not a hand-copied source tree.
- The preview cache is private (`0700`/`0600` on Unix), per-run, and bounded.
  It never uploads images.
- Closing a preview releases its `RenderImage`; the on-disk copy may remain for
  reuse until its age or the shared budget removes it.
- Direct double-click still needs this patched binary. On stock Herdr 0.1.20 the
  Workbench starts safely: the terminal double-click gesture is unavailable,
  `Ctrl+click` returns to Herdr's normal link handling, and the Files `Preview`
  action reports that the native image API is unavailable.
- Windows/WSL, GIF animation, and P2 actions are out of scope for this trial.

## If the build cannot find Zig

```sh
ZIG=$HOME/.cache/herdr-workbench-tools/zig-0.16.0/zig \
  node tools/local-trial.mjs build
```

The script also accepts `--native`, `--app-home`, `--prefix`, and `--bin` for a
different checkout or home. It refuses to use the official
`~/.config/herdr-app` as its trial home.
