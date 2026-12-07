# Security and capability disclosure

This page describes what the layout and its mods can execute, read, write, and
contact. It is a disclosure for installers, not a claim that every code path has
been security-reviewed. The mods are ordinary local programs running inside
Herdr; install them only if you trust the source and this repository.

## Trust model

- Herdr runs mods with the same user account that runs Herdr. A mod can read the
  files that account can read and run commands that account can run.
- The layout itself opens no network connection. Network access comes from
  specific mod actions and helper programs listed below.
- Nothing here stores credentials. Branch PR uses the existing `gh` login on
  the machine; the workbench does not copy or persist a token.
- `better-alerts` and the other mods can send desktop notifications. Their text
  comes from agent titles and replies, so treat notifications like terminal
  output from those agents.

## External commands

| Mod | Commands / programs | When |
| --- | --- | --- |
| `workbench-tabs` | `git -C <folder> rev-parse --show-toplevel` | When opening Graph, to find a work tree |
| `better-alerts` | `sh`, `notify-send`, `hyprctl` (Linux); `open`, `osascript` (macOS) | When an agent becomes blocked or done and you are not looking at it |
| `better-search` | `git` (`rev-parse`, `ls-files`, `remote get-url`), `test`; Branch PR/Issue helper binaries | When searching files, branches, PRs, or issues |
| `better-config` | Directory listing (`ls`/`find`) and Herdr mod settings writes | When opening or saving the config editor |
| `better-sidebar` | `git`, `gh` | When drawing branch/folder labels and PR context |
| `better-changes` | `git` (`status`, `diff`, `worktree`, `log`, `add`, `commit`, and related) | When browsing or staging changes |
| `better-files` | `git` (`ls-files`, `rev-parse`), `sh` for helper scripts, `curl` (POSIX) for remote Markdown images, configured editor/file-manager/open commands | When listing, viewing, or opening files (including Markdown files) |
| `image-preview` | None (uses Herdr host `terminalImageFile` / `imageFile` APIs when present) | When double-clicking a terminal image, `Ctrl+click`ing an image path, or clicking Files `Preview` |
| `branch-pr` | `git`, the `herdr-pr` helper, and `gh` through the helper | When loading PRs, checks, conversations, or worktrees |
| `t3-inbox` | `git`, `sh` (project icon lookup/base64 reads) | When drawing agent and project rows |
| `git-graph` | `git`, `find`, `env`; GitHub releases API over HTTPS | When drawing the graph and, at most once a day, checking for a newer release |
| `repository-health` | `git` read-only commands (`rev-parse`, `status`, `worktree list`, `for-each-ref`, `stash list`, `log`, `merge-base`, `cherry`, `stash show`) | When the Health panel refreshes or you open a stash diff |

The Branch PR helper is built from the vendored Apache-2.0 Go source. If Go is
missing, the installer warns and skips the build; Branch PR then shows an
unavailable state. The workbench never downloads a prebuilt helper.

## Network access

| Destination | Source | Purpose | Credentials |
| --- | --- | --- | --- |
| GitHub API / github.com | `git-graph` update check | One unauthenticated GET per day for the latest release | None |
| GitHub API / github.com | `branch-pr` through `gh` | PRs, checks, conversations, files | Existing `gh` login |
| GitHub / Linear endpoints used by the Branch PR/Issue helpers | `better-search` when searching those providers | Search results | Existing helper login |
| Arbitrary HTTP(S) image URLs inside opened Markdown files | `better-files` (`readMarkdownImages` via local `curl`/host downloader) | Caching images referenced by Markdown files into `mods/better-files/.cache/` | None |
| Any remote configured in a repository | `git` commands, and Git Graph's explicit Fetch button | Normal Git fetch/push operations | Existing Git credentials |

There is no telemetry in this repository. `config/settings.example.json` does
not enable Herdr telemetry; the live reference records `telemetry: false`.

## Local files and state

- Herdr config: mods read `~/.config/herdr-app` (or `$HERDR_APP_HOME`), including
  other mods' `mod.json` and `mod.schema.json` for the config editor.
- Repositories you open: Git commands read repository metadata and working-tree
  files. Changes can stage and commit when you invoke those actions; Health is
  read-only.
- Herdr local storage / shared state: snapshots, panel choices, pins, snooze
  state, notification deduplication, and update-check timestamps.
- Backups: the project installer and uninstaller write state and backups under
  `$XDG_STATE_HOME/herdr-workbench` (or `~/.local/state/herdr-workbench`), not
  inside the Herdr config.
- `better-files` may read project icon files, copy local images and fetch remote HTTP(S) Markdown images into `mods/better-files/.cache/`, and use configured open/editor commands. `t3-inbox` reads project icon data for its rows.
- `image-preview` on patched Herdr builds caches local/terminal image copies under `$HERDR_APP_HOME/data/image-preview/run-<salt>/` (`0700`/`0600` on Unix, 15-minute expiry, cleared on normal quit).
- `tools/local-trial.mjs` (optional developer script) builds a separately named patched Herdr binary and installs into an isolated trial app home (`~/.config/herdr-app-image-preview`).

## Runtime and dependencies

- Herdr App 0.1.20 is the tested host. Its JavaScript mod API (`gpui-kit`,
  `gpui-base`, `herdr`) is provided by Herdr, not by npm.
- Node.js 20+ is needed only for this repository's tests and install tools, not
  for the running layout.
- `git` is required for Changes, Health, Graph, and sidebar branch labels.
- `gh` is optional and only Branch PR/search provider features need it.
- Go 1.22+ is optional and only builds the Branch PR helper.
- OMP is optional and only affects tab-title synchronization.
- Maple Mono NF CN is a recommendation, not a bundled dependency. No font file
  is installed or copied.

## Safer installation

1. Read this file, `THIRD_PARTY_NOTICES.md`, and each mod's `SOURCE.md`.
2. Prefer `tools/install.mjs --dry-run` first, then a throwaway
   `HERDR_APP_HOME` before installing into your live config.
3. Never merge a whole `keys.json` over an existing one. Merge only the
   `layout:<name>` section and keep existing bindings.
4. If a mod folder collides, use `--on-conflict rename`; do not delete the
   existing folder.
5. Review changes made by agents before committing them. Health's snapshot
   comparison is evidence, not an automatic cleanup.

Report a security problem privately to the maintainers rather than opening a
public issue with exploit details.
