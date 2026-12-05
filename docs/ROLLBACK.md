# Rollback and recovery

## Default safety model

The installer records what it wrote in a state file:

```text
$XDG_STATE_HOME/herdr-workbench/install-<app-home-hash>.json
# or ~/.local/state/herdr-workbench/install-<app-home-hash>.json
```

The state records the app home, layout name and hash, installed mod folders,
per-file hashes, and the key section that was added. Backups are written next to
it under `backups/`.

The installer does not overwrite an existing layout, mod folder, or key section
by default. `--on-conflict rename` installs namespaced copies instead. The
uninstaller removes only recorded files and never deletes unrelated user data.

## Safe removal

```sh
node tools/uninstall.mjs --dry-run
node tools/uninstall.mjs
```

The default uninstall:

1. Verifies the recorded files against the state hashes.
2. Copies removed files to a timestamped backup.
3. Removes the recorded mod directories and the installed layout.
4. Removes only the `layout:<name>` key section that the installer added.
5. Removes the state file; the backup remains.

If files were edited after install, uninstall refuses by default. Use `--force`
only after reviewing the dry-run and accepting that those edits will be backed
up and removed. `--no-backup` is not recommended.

## If the uninstaller cannot run

Use the state file as the source of truth:

1. Read the state JSON and note `layoutFile`, `mods[*].path`,
   `keysSection`, and `keysEntry`.
2. Copy the affected layout and mod directories to a safe location.
3. Remove only the recorded paths.
4. Open `keys.json` and remove the section named by `keysSection`. Do not remove
   other sections.
5. Run `herdr-app check`.
6. Restart Herdr.

Do not delete the backup directory until the new setup has been used
successfully.

## Restoring a previous layout or keys

The installer's backup contains the removed files under a timestamped directory.
To restore:

```sh
# Inspect first; do not overwrite blindly.
find "$XDG_STATE_HOME/herdr-workbench/backups" -maxdepth 3 -type f
```

Restore one file at a time, or restore `keys.json` only after comparing it with
the current file. If the user already has a newer `keys.json`, merge the relevant
section instead of replacing the whole file.

For a layout that was not installed by this tool, restore it from the user's own
backup. This project does not create or modify unrelated layouts.

## Renamed conflicts

With `--on-conflict rename`, the installed mods have names such as
`better-changes-workbench`. The layout and code references are rewritten to the
new names. Uninstall removes those recorded copies; the user's original
`better-changes` is untouched.

If a rename happened, do not assume the original mod's settings apply to the
renamed copy. Settings are keyed by mod name; review the renamed mod's settings
in Herdr.

## Key binding rollback

If the key section was added but you want to keep the mods:

1. Back up `keys.json`.
2. Remove only the `layout:<name>` section.
3. Restart Herdr.

If a global binding was added manually (for example from
`config/keys.reference.json`), remove it manually. The installer never adds
global bindings.

## After a failed update

`tools/update.mjs --apply` creates a backup before replacing files. If
`herdr-app check` fails after an update:

```sh
node tools/uninstall.mjs --dry-run
```

Then restore the previous mod directories from the update backup, or reinstall
the previous tag and run the checks again. Report the failing check output with
the Herdr version and OS; do not silence the check.

## Emergency stop

- Do not delete the live config directory.
- Do not kill active agent processes.
- Stop the installer/uninstaller if it asks to overwrite an unexpected path.
- Preserve the state file and backup; they are the recovery map.
