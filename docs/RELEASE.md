# Release procedure

This document is for the maintainer. It does not authorize a public release.
Creating a remote, pushing, adding a Gallery topic, or publishing a Release
requires explicit approval from the repository owner.

## Current state

- Local repository checkout, never the live Herdr config directory.
- Branch: `main`.
- Preserved baseline: tag `v0.1.0`, commit `2b2cd64` (do not rewrite or drop it).
- Candidate version: `0.2.0` in `package.json` and the workbench manifest.
- No remote, no push, no `herdr-layout` topic, no GitHub Release.
- A v0.2.0 commit/tag may be created locally only after the checklist passes.

## Go/no-go checklist

Run from a clean checkout, not from the live Herdr config:

- [ ] `git status --short` is clean except intentional release files.
- [ ] `npm run ci` passes: tests, mod/layout/license checks, working-tree privacy,
      Git-history privacy.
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

Only after the checklist:

```sh
git status --short
git add -A
git commit -m "Release herdr-workbench v0.2.0 public candidate"
git tag -a v0.2.0 -m "herdr-workbench v0.2.0"
git show --stat --oneline v0.2.0
```

Do not amend or force-move `v0.1.0`. If a release mistake is found, make a new
commit and, if necessary, a new version; do not rewrite published history.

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
git push origin v0.2.0
gh release create v0.2.0 \
  --title "herdr-workbench v0.2.0" \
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
gh release view v0.2.0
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
