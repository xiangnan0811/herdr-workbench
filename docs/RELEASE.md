# Release procedure

This document records the process used for the public release and the checklist
for future versions. It does not authorize a release by itself; creating a
release requires explicit approval from the repository owner.

## Current state

- Public repository: https://github.com/xiangnan0811/herdr-workbench
- Branch: `main`; full history is preserved.
- `v0.1.0` points to `2b2cd64`; do not rewrite, move, or drop it.
- `v0.2.0` is the first public release; the tag points to the release commit.
- `v0.3.0` adds the Workbench light theme collection; the tag points to the
  release commit.
- `v0.4.0` adds Image Preview and the opt-in native API patch; the tag points
  to the release commit.
- `v0.4.1` hardens installer/updater/uninstaller lifecycle handling, upstream
  mod fixes (`better-changes`, `better-alerts`, `better-files`, `branch-pr`,
  `workbench-tabs`), `image-preview` English default / UI-zoom math,
  `repository-health` detached/unborn parsing & race guards, and Gallery checks.
- Required Gallery topic: `herdr-layout`.
- Do not add `herdr-mod` or publish Repository Health separately in this release.

The release checklist and publishing commands below are retained for future
versions. They are not permission to move an already published tag.

## Go/no-go checklist

Run from a clean checkout, not from the live Herdr config:

- [ ] `git status --short` is clean except intentional release files.
- [ ] `npm run ci` passes: tests, mod/layout/license checks, working-tree privacy,
      Git-history privacy, and a fresh-clone apply-check of the pinned native
      image-preview patch.
- [ ] `node maintenance/check-mods.mjs --rehearse` passes against Herdr 0.1.20.
- [ ] Patches apply to the pinned upstream trees; `mods/` matches the result.
- [ ] `RECIPE.md` follows the exact six sections and can rebuild the layout.
- [ ] `preview.png` is 1920x1230, synthetic, and contains no private data.
- [ ] `THIRD_PARTY_NOTICES.md` matches the manifest; better-config Lucide notice
      is present; no unlicensed OMP Auto Tabs code is included.
- [ ] Compatibility docs mark only Linux x86_64 + Herdr 0.1.20 as validated.
- [ ] `CHANGELOG.md` and `RELEASE_NOTES.md` describe only observed behavior.
- [ ] A temporary-home install, conflict rename, and uninstall pass.
- [ ] The repository owner has authorized the remote and the public release.

## Local candidate commit and tag

For a future version, only after the checklist:

```sh
git status --short
git add -A
git commit -m "Release herdr-workbench v0.4.1"
git tag -a v0.4.1 -m "herdr-workbench v0.4.1"
git show --stat --oneline v0.4.1
```

The v0.2.0 release used this flow with explicit owner approval; v0.3.0, v0.4.0,
and v0.4.1 follow the same flow. The historic
`v0.1.0` tag was recreated once before publication to remove a private email
from its annotated-tag metadata; the commit it points to was not changed.

## Publish (requires explicit authorization)

Replace `<owner>` with the approved GitHub account or organization. The
repository name should remain `herdr-workbench`.

```sh
# 1. Create the empty public repository in the GitHub UI or with gh.
gh repo create <owner>/herdr-workbench --public \
  --description "A multi-agent engineering workbench for Herdr"

# 2. Add the remote and push main plus the preserved baseline tag.
git remote add origin https://github.com/<owner>/herdr-workbench.git
git push -u origin main
git push origin v0.1.0

# 3. Push the candidate tag and create the GitHub Release.
git push origin v0.4.1
gh release create v0.4.1 \
  --title "herdr-workbench v0.4.1" \
  --notes-file RELEASE_NOTES.md

# 4. Add the Gallery topic. The Gallery discovers herdr-layout repositories.
gh repo edit <owner>/herdr-workbench --add-topic herdr-layout
```

Single-layout repositories are accepted at the repository root: `RECIPE.md`,
`preview.png`, `layouts/workbench.json`, and `mods/` are all at root. Do not add
a wrapper folder unless the repository later contains multiple layouts.

Verify after publishing:

```sh
gh repo view <owner>/herdr-workbench --json url,repositoryTopics
gh release view v0.4.1
```

The Gallery can take up to an hour to list the repository. A Gallery listing is
not a code-review approval and does not change the tested-platform statement.

## If publishing must be undone

- Unlisting a Gallery entry is done by removing the `herdr-layout` topic.
- Deleting a Release does not delete tags; delete the tag separately only with
  owner approval.
- Do not force-push `main` or move `v0.1.0`; preserve history.
- A bad local candidate can be replaced by a new commit and version before any
  push. After a push, prefer a follow-up release.

## Rollback of the installed workbench

This is separate from repository publication. See `docs/ROLLBACK.md` for
`tools/uninstall.mjs`, key-section restoration, conflict renames, and manual
recovery from the installer state/backup.
