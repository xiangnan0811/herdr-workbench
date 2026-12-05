# Maintenance

## Principles

1. **One source of truth per mod.** The workbench copy in `mods/` is the source
   for the layout. Do not create a second long-lived fork.
2. **Pin, then patch.** Third-party code stays at the commit in
   `maintenance/upstream-lock.json`. Local behavior is recorded as a patch and
   described in `SOURCE.md`.
3. **Generated files stay generated.** `gpui-kit.d.ts` and `jsconfig.json` are
   created by `herdr-app check`; they are excluded from the repository.
4. **No silent upgrades.** An upstream HEAD move is not automatically applied.
5. **Verify before writing.** Use dry-run, staged `herdr-app check`, and a
   temporary app home for risky changes.

## Routine checks

```sh
npm test
npm run check
node maintenance/check-mods.mjs --rehearse   # requires herdr-app
npm run privacy
```

`--updates` performs a network `git ls-remote` check for the repositories in
`maintenance/upstream-lock.json`. It reports only whether HEAD differs from the
pin; it does not prove compatibility.

## Changing a mod intentionally

1. Edit files under `mods/<name>/`.
2. Update `mods/<name>/SOURCE.md` if the behavior or provenance changes.
3. Regenerate the patch against the pinned upstream, if the mod is third-party.
4. Recompute the integrity entry:

   ```sh
   npm run integrity
   ```

5. Run `npm run check`, the rehearsal, and `npm test`.
6. Install into a temporary home and verify the layout.
7. Add a `CHANGELOG.md` entry.

`npm run integrity` only refreshes the manifest hashes. It does **not** update
the upstream pin or prove that the patch is still valid.

## Updating a third-party mod

Example for `better-changes`:

```sh
tmp=$(mktemp -d)
git clone https://github.com/munza/herdr-mods "$tmp/upstream"
git -C "$tmp/upstream" checkout <new-commit>
mkdir -p "$tmp/work/mods/better-changes"
cp -R "$tmp/upstream/better-changes/mods/better-changes/." "$tmp/work/mods/better-changes/"
patch -p1 --batch -d "$tmp/work" < maintenance/patches/upstream/better-changes.patch
diff -ruN "$tmp/work/mods/better-changes" mods/better-changes
```

Review the diff, not just the exit code. If the upstream changed the same lines,
refresh the patch; do not force it. Then:

1. Update `maintenance/upstream-lock.json` and the mod's `SOURCE.md`.
2. Regenerate `maintenance/patches/upstream/<mod>.patch`.
3. Run `npm run integrity`, the checks, the rehearsal, and a temporary install.
4. Update `maintenance/mods-manifest.json` if the license, copyright, or local
   change summary changed.

For `sheet-tabs-omp`, the baseline is the native `mods/sheet-tabs` shipped with
Herdr 0.1.20, not a Git commit. Extract a fresh native baseline before updating
`maintenance/sheet-tabs-omp/` and its patch.

## Patch policy

- Patches live in `maintenance/patches/upstream/` and are generated from the
  pinned upstream tree to the workbench tree.
- They are evidence and a review aid; they are not applied at install time.
- The installer copies the already-built workbench files. It does not need Git
  or network access.
- If a patch fails, stop. Resolve the semantic conflict; do not add a second
  patch layer or a private fork.

## Licenses and notices

- Every mod has a `SOURCE.md` with upstream, pin, license, copyright, local
  changes, and redistribution notes.
- `THIRD_PARTY_NOTICES.md` must match `maintenance/mods-manifest.json`.
- Keep the license texts under `third_party/`.
- Do not change a third-party license header or remove a copyright notice.
- Never add code from a project without a license. The OMP auto-tabs project is
  a behavioral reference only.

## Repository Health

`mods/repository-health` is original and self-contained. If it moves to its own
Gallery Mod repository, move the directory and update the manifest/layout in the
same change. Do not keep two copies of `main.js`/`parse.js`. See
`docs/REPOSITORY-HEALTH.md`.

## Release checklist

- [ ] Version bumped in `package.json` and `maintenance/mods-manifest.json`.
- [ ] `CHANGELOG.md` updated.
- [ ] `THIRD_PARTY_NOTICES.md` matches the manifest.
- [ ] `npm test`, `npm run check`, rehearsal, and privacy scan pass.
- [ ] Patches apply to the pinned trees.
- [ ] `preview.png` reviewed for private data.
- [ ] Temporary-home install and uninstall verified.
- [ ] Compatibility docs list only tested platforms as tested.
- [ ] Remote/push/topic only after explicit approval.
