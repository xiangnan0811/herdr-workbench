# RECIPE: herdr-workbench

A three-column Herdr workspace for parallel agent work: spaces and an agent inbox
on the left, the active terminal and Engineering tab bar in the center, and a
switchable review stack for files, diffs, pull requests, and repository health on
the right.

- **Layout id:** `workbench`
- **Layout file:** `layouts/workbench.json`
- **Preview:** `preview.png`
- **Herdr baseline:** 0.1.20
- **Workbench version:** 0.1.0
- **License:** Apache-2.0 for original work; third-party notices in
  `THIRD_PARTY_NOTICES.md`

> This recipe is prepared for a future Gallery submission. No Gallery topic or
> remote has been created. Check the current Gallery submission rules before
> publishing.

## What the layout contains

| Region | Content |
| --- | --- |
| Left sidebar (320 px) | `better-sidebar` spaces on top, `t3-inbox` agents below |
| Center | `sheet-tabs-omp` Engineering tab bar and the active terminal |
| Right stack (368 px, hidden by default) | `better-files`, `better-changes`, `branch-pr`, `repository-health` |
| Floating | `better-alerts` notification popup |
| Palette | Files, Changes, PR, Health, Git Graph, Hide panel, Search, Config |

The native `sheet-side` and `sheet-pane` mods are required; they ship with Herdr.
The layout adds no status bar and no replacement window chrome.

## Included mods

| Folder | Upstream | License |
| --- | --- | --- |
| `better-alerts` | `munza/herdr-mods` @ `35425e69` | Apache-2.0 |
| `better-search` | `munza/herdr-mods` @ `35425e69` | Apache-2.0 |
| `better-config` | `munza/herdr-mods` @ `35425e69` | Apache-2.0 |
| `better-sidebar` | `munza/herdr-mods` @ `35425e69` | Apache-2.0 |
| `better-changes` | `munza/herdr-mods` @ `35425e69` | Apache-2.0 |
| `better-files` | `munza/herdr-mods` @ `35425e69` | Apache-2.0 |
| `branch-pr` | `munza/herdr-mods` @ `35425e69` | Apache-2.0 |
| `t3-inbox` | `JinJieBeWater/herdr-t3-inbox` @ `cdda2d51` | Apache-2.0 |
| `git-graph` | `rabeeh-ta/herdr-git-graph` @ `285dc207` | MIT (Lucide icons: ISC) |
| `sheet-tabs-omp` | Herdr 0.1.20 `mods/sheet-tabs` | Apache-2.0 |
| `repository-health` | original work | Apache-2.0 |

Exact commits, local changes, and per-mod integrity are in
`maintenance/mods-manifest.json`. Per-mod provenance is in each `SOURCE.md`.

## Shortcuts

`keys.snippet.json` is layout-scoped and safe to merge:

| Shortcut | Action |
| --- | --- |
| `Ctrl+Alt+1` | Show Files |
| `Ctrl+Alt+2` | Show Changes |
| `Ctrl+Alt+3` | Show PR |
| `Ctrl+Alt+4` | Show Health |
| `Ctrl+Alt+5` | Open Git Graph |
| `Ctrl+Alt+0` | Hide the right panel |

The optional global Search/Config bindings are recorded in
`config/keys.reference.json`; they are not installed by default.

## Install without touching an existing setup

From a checkout:

```sh
npm test
npm run check
node maintenance/check-mods.mjs --rehearse
node tools/install.mjs --dry-run
node tools/install.mjs --layout-name workbench
```

The installer copies mods and the layout, adds only the `layout:workbench` key
section when it is absent, and never overwrites an existing layout, mod, or key.
If a mod folder already exists, it aborts by default. To keep both versions:

```sh
node tools/install.mjs --layout-name workbench --on-conflict rename
```

The renamed copies are namespaced and the layout and mod references are rewritten
automatically. The original mod is left unchanged.

For a temporary preview:

```sh
tmp=$(mktemp -d)
HERDR_APP_HOME="$tmp" herdr-app --version
node tools/install.mjs --app-home "$tmp" --create-home --layout-name workbench-test
HERDR_APP_HOME="$tmp" herdr-app check
```

Do not use the live config for a trial install. The installer prints the state
file and backup locations.

## Optional software

- **OMP:** OMP tab titles are a convenience. Without OMP, normal tab names remain
  and the OMP palette entries do nothing. The layout still opens.
- **`gh`:** Branch PR needs an authenticated GitHub CLI for PR and check data.
  Without it, Branch PR shows an unavailable state; all other panels work.
- **Go:** Used only to build the optional Branch PR helper from
  `third_party/munza-herdr-mods/branch-pr-helper/`. Use `--no-build` to skip.
- **Maple Mono NF CN:** Reference font only. Herdr falls back to the system
  monospace font.

## Verify after install

1. Run `herdr-app check` again; no mod may report an error.
2. Open Herdr and choose the `workbench` layout.
3. Confirm the left spaces list and agent inbox, the Engineering tab bar, and
   the right panel buttons.
4. Press each included shortcut and confirm the right panel switches.
5. Open a Git repository in a terminal, open Changes and Health, and confirm both
   read the repository without modifying it.
6. Open Branch PR with and without `gh`; the no-`gh` state must not block other
   panels.
7. Restart Herdr and confirm the layout and key section persisted.

## Upgrade and removal

```sh
node tools/update.mjs                 # dry-run; only matching installed files
node tools/update.mjs --apply         # backup and verify
node tools/uninstall.mjs --dry-run
node tools/uninstall.mjs
```

`update` refuses to overwrite files edited after install unless `--force` is
used. `uninstall` removes only recorded files, leaves unrelated user files and
mods alone, restores the previous key section, and keeps a backup under
`$XDG_STATE_HOME/herdr-workbench`.

## Gallery checklist

Before submitting:

- [ ] `layouts/workbench.json` is valid against the Herdr version being targeted.
- [ ] `preview.png` is a real screenshot, contains no private data, and matches
      the Gallery's current size/format expectations.
- [ ] `RECIPE.md` and both READMEs describe the same feature set.
- [ ] Every included mod has a source, commit, license, and local-change note.
- [ ] `THIRD_PARTY_NOTICES.md` and the license texts are present.
- [ ] `npm test`, `npm run check`, rehearsal, and privacy scan pass in a clean
      checkout.
- [ ] A fresh install on a clean machine works without OMP, `gh`, Go, or the
      recommended font; the degraded states are documented.
- [ ] The repository has an explicit remote, tag, and maintainer contact.
- [ ] The Gallery topic is added only after the current submission rules are
      confirmed.

## Known limitations

- Tested on Linux x86_64 only, with Herdr 0.1.20.
- `better-config` intentionally omits two upstream icon references that were
  already absent in the live install.
- The Branch PR helper is not a committed binary; it is built on demand.
- `t3-inbox`'s upstream Apache-2.0 file has no named copyright owner.
