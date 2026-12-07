# Privacy and sensitive-data review

## Scope

This repository is public. This review records the pre-publication check and the
rules for later changes. It covers source, configuration, documentation, tests,
patches, screenshots, tags, and Git history.

## What was removed or excluded

- Machine-specific home paths and user names in source and docs.
- Real project names, repository paths, branches, and agent session records.
- Authentication data, tokens, API keys, SSH keys, and shell history.
- Herdr runtime state, SQLite databases, caches, logs, and backups.
- Generated `gpui-kit.d.ts` and `jsconfig.json` (about 9 MB across 12 mods).
- The built `branch-pr` helper binary (about 4.8 MB); only Apache-2.0 source is vendored.
- Unlicensed third-party code from `herdr-omp-auto-tabs`.

## What remains

- `config/settings.reference.json` contains generic UI preferences (pane gaps,
  font family/size, line height, telemetry false). It contains no secrets.
- `config/keys.reference.json` contains shortcut names, not credentials.
- The screenshot uses a synthetic demo repository, synthetic project/tab names,
  and a temporary Herdr home. It does not show a real user name or real project.
- Upstream source may contain example paths or test fixtures. Those are part of
  the third-party code and were not rewritten; review the diff if concerned.
- Documentation uses placeholder paths such as `~/.config/herdr-app` and
  `<owner>`; these are not real local identifiers.

## Automated guard

```sh
npm run privacy
npm run privacy:history
# or
node tools/privacy-scan.mjs --history
```

The scanner checks the working tree (and Git history with `--history`) for:

- absolute `/home/<name>`, `/Users/<name>`, and `C:\Users\<name>` paths;
- GitHub, API, Slack, and private-key patterns;
- email addresses outside example domains and GitHub noreply addresses;
- optional denylisted terms via `--deny=term1,term2`.

Rules can be reviewed in `tools/privacy-scan.mjs`. A clean scan is not proof:

- Binary files are skipped.
- Screenshots are not OCRed; inspect them by hand.
- The scanner does not know private business names unless they are denylisted.
- Git history must be scanned after the first commit; before that, there is no
  history to scan.

## Screenshot review

Before publishing or replacing `preview.png`:

1. Open the full-resolution image.
2. Check the title bar, tabs, sidebar, terminal prompt, file names, branch names,
   and any notification text.
3. Confirm there is no real user name, host name, customer/project name, token,
   internal URL, or private repository path.
4. Prefer a dedicated demo repository and a temporary Herdr home.

The release preview remains the v0.2 synthetic image reviewed at 1920x1230: it shows a synthetic
`herdr-workbench (demo)` repository, synthetic tab names, an English UI, and no
real project, user, or host data. Re-review it if replaced.

## Git history

If a secret was ever committed, removing it from the working tree is not enough.
Rewrite history before publishing, rotate the credential, and re-run the history
scan. The v0.1.0 baseline and its history were scanned before the first public push;
each release commit and full Git history are scanned via `npm run privacy:history`.

## Runtime data

The mods may store UI preferences and snapshots in Herdr's own localStorage
under keys such as `repository-health.snapshots`, and image caches under
`mods/better-files/.cache/` or `$HERDR_APP_HOME/data/image-preview/run-<salt>/`.
That runtime data stays on the user's machine and is not part of this
repository. Do not commit a user's Herdr data directory, screenshots of real
sessions, or agent transcripts.
