# herdr-workbench v0.3.0 — release notes

**Current release:** [xiangnan0811/herdr-workbench](https://github.com/xiangnan0811/herdr-workbench).

## What changed

`herdr-workbench` keeps the v0.2.0 layout, the eleven Workbench mods, and the
non-destructive installer. Version 0.3.0 adds an optional native light-theme
collection and closes the lifecycle and contrast gaps found during real GUI
validation.

### Highlights

- **Three native light themes:** Wb Daylight, Wb Linen, and Wb Mist. They appear
  in Settings → Light, switch from the GUI or with `app.theme`, hot-reload, and
  keep independent light/dark choices.
- **Theme lifecycle:** install themes only, install them beside an existing
  Workbench, update/add/adopt/restore, skip edited files, and uninstall with
  backups. Existing user-created themes are never overwritten.
- **Readable controls in light mode:** Files, Branch PR, and t3-inbox inputs now
  use the theme background as fill and the `input` color as a border. Space
  avatars choose black or white text from the fill's luminance.
- **Release checks:** 47 Node tests; layout, keys, eleven mods, three themes,
  manifest, licenses, notices, integrity, and privacy checks pass.

### The themes

| Theme | Background | Chrome | Card surface | Selected |
| --- | --- | --- | --- | --- |
| Wb Daylight | `#F7F9FC` | `#E6EBF3` | `#F0F4F9` | `#D8E7FA` |
| Wb Linen | `#FAF8F4` | `#EAE6DF` | `#F2EEE7` | `#E8DDC7` |
| Wb Mist | `#F5F8F8` | `#E3EBE9` | `#ECF2F0` | `#D4E7E3` |

All other fields, including terminal `selection`, ANSI colors, and status
colors, are unchanged from the reviewed theme files.

### Compatibility

**Validated:** Linux x86_64, Herdr App 0.1.20, Node.js 20+ for tests/tools,
X11/Xvfb, and one isolated GNOME Wayland window on a physical 4K display at 150%
scale.

**Not validated:** macOS, Windows/WSL, other Wayland/display-scale combinations,
live GitHub PR/CI data, and full Codex/Claude Code TUI color behavior. These are
not supported claims. See `docs/COMPATIBILITY.md`.

### Installing

Follow `RECIPE.md` for the layout and mods through the Herdr Gallery/Agent flow,
or use `tools/install.mjs`. A full install includes the themes unless
`--no-themes` is given; an existing Workbench can add only the themes with:

```sh
node tools/install.mjs --app-home ~/.config/herdr-app --themes-only
```

The installer does not change the selected theme. Choose a theme in Settings →
Light, or use `herdr-app do app.theme --name wb-daylight` (also `wb-linen`,
`wb-mist`). The Gallery currently has no verified collection-install path; the
project installer is the supported route.

### Verification

- 46/47 Node tests pass.
- `npm run check` validates the layout, keys, eleven mods, three themes, manifest,
  licenses, notices, and integrity.
- `npm run privacy` reports no working-tree findings.
- `node maintenance/check-mods.mjs --rehearse` passes against Herdr 0.1.20.
- Real Herdr GUI screenshots cover ANSI 16, TrueColor, CJK text, selection,
  cursor, normal/secondary text, Files, Changes/diff, PR/CI mock, Health, Graph,
  agent status rows, and all three inputs.
- Theme-only install is idempotent; edited, adopted, renamed, and conflicting
  files keep their ownership semantics.

### Known limitations

- Herdr 0.1.20 fallback after deleting the **currently selected** theme is
  unreliable: Appearance can remain Light while the UI renders the dark-half
  theme, and the stale ID survives restart. Switch to Paper or another theme
  before uninstalling; the uninstaller warns but does not rewrite your selection.
- Gallery has no verified theme-collection install path. Use `tools/install.mjs`.
- Third-party Agent TUIs keep their own color systems; Workbench themes do not
  recolor OMP, pi, Codex, or Claude Code.
- Existing Workbench users who install only themes do not receive the F1/F3 mod
  fixes. Those need a later full-install maintenance window.
- Live GitHub PR/CI and the unvalidated platforms above remain **NOT RUN**.
- Full installation is not transactional; a failed copy can leave partial files.
- The fixed dark `workbench-tabs` preview thumbnail is unchanged.

### Security

Mods can run local commands (`git`, `gh`, notification/open commands) and read
files in repositories you open. There is no telemetry. Git Graph checks GitHub
releases at most once per day; Branch PR uses the machine's existing `gh` login.
Read `docs/SECURITY.md` before installing on a shared machine.

### Licensing

Original work is Apache-2.0. Third-party mods retain their licenses and
copyrights; see `THIRD_PARTY_NOTICES.md`. The unlicensed OMP Auto Tabs project is
a behavioral reference only; no code from it is included.
