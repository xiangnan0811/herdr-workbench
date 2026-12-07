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
npm run check:native-patch
npm run privacy
npm run privacy:history
```

`--updates` performs a network `git ls-remote` check for the repositories in
`maintenance/upstream-lock.json`. It reports only whether HEAD differs from the
pin; it does not prove compatibility. `npm run check:native-patch` validates
the pinned native Image Preview patch (`maintenance/upstream-lock.json`
`nativePatch`); pass `--fetch` to apply-check it against a fresh depth-1 clone.

GitHub Actions (`.github/workflows/ci.yml`) runs the same tests, check,
privacy scans, and `--fetch` native-patch check on Node 20 for the public repository.

## Light themes

The three themes in `themes/` are project-owned files, not third-party forks.
Keep the filename stem as the stable ID (`wb-daylight`, `wb-linen`, `wb-mist`).
Herdr 0.1.20 uses the stem as the displayed name and rejects extra display-name
fields, so labels render title-cased as `Wb Daylight`, etc.

When changing a theme:

1. Edit only its `background`, `foreground`, `selection`, `cursor`, `ansi`, or
   documented `colors` keys; every color must be `#rrggbb`.
2. Update `tests/fixtures/themes/<id>.json` with the approved full payload, then
   re-run `node maintenance/refresh-integrity.mjs` (or `npm run integrity`) so the
   theme hash matches.
3. Run `npm test` and `npm run check`; the theme tests cover the full approved
   payload, structure, contrast, IDs, and lifecycle.
4. Install into a temporary app home and open Settings → Look → Light before
   changing the manifest or checksums in a release.
5. Record user-visible changes in `CHANGELOG.md`.

`theme.input` is a border/accent color, not an input fill. Do not raise its
lightness to hide a field styling problem. Keep `selection` (terminal text
selection) separate from `colors.selected` (UI selection); the published themes
intentionally use different values after Phase 3.2. `tools/update.mjs` skips a
theme edited after install unless `--force` is passed; this protects user
customizations.

Removing the theme that a layout currently selects is not a reliable native
fallback in Herdr 0.1.20: the layout can render its dark theme while Appearance
stays Light, and the stale ID survives restart. Switch to Paper before removing;
reinstalling the file restores the look by hot reload. `uninstall` prints a
warning but never rewrites the selection.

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
2. Regenerate `maintenance/patches/upstream/<mod>.patch` against the new pin.
3. Run `npm run integrity`, the checks, the rehearsal, and a temporary install.
4. Update `maintenance/mods-manifest.json` if the license, copyright, or local
   change summary changed.

For `workbench-tabs`, the baseline is the native `mods/sheet-tabs` shipped with
Herdr 0.1.20, not a Git commit. Extract a fresh native baseline before updating
`maintenance/workbench-tabs/` and its patch. The mod is renamed and includes an
independent OMP title parser plus the Engineering toolbar; keep OMP behavior
optional and do not import code from the unlicensed `herdr-omp-auto-tabs`
project.

### Patch verification

Patches are evidence and review aids, not install-time inputs. Before a release,
apply each patch to a clean copy of its pinned upstream tree and compare the
result with `mods/<name>`. A failed patch means a semantic conflict: stop and
resolve it; do not stack another patch or create a private fork.

## Patch policy

- Patches live in `maintenance/patches/upstream/` and are generated from the
  pinned upstream tree to the workbench tree.
- `maintenance/patches/toolbar-shortcuts.patch` documents the live
  `workbench-tabs` toolbar shortcut change; it is not applied to a third-party
  tree.
- `maintenance/patches/better-changes-follow.patch` documents the live follow
  behavior for Better Changes.
- The installer copies the already-built workbench files. It needs no Git or
  network access, and it never applies these patches.

## Licenses and notices

- Every mod has a `SOURCE.md` with upstream, pin, license, copyright, local
  changes, and redistribution notes.
- `THIRD_PARTY_NOTICES.md` must match `maintenance/mods-manifest.json`.
- Keep the license texts under `third_party/`.
- `better-config` includes restored upstream Lucide icons; keep
  `third_party/munza-herdr-mods/LICENSE-lucide.txt` and the manifest
  `iconNotice` entry.
- Do not change a third-party license header or remove a copyright notice.
- Never add code from a project without a license. The OMP auto-tabs project is
  a behavioral reference only.

## Repository Health

`mods/repository-health` is original and self-contained. If it moves to its own
Gallery Mod repository, move the directory and update the manifest/layout in the
same change. Do not keep two copies of `main.js`/`parse.js`/`i18n.js`. See
`docs/REPOSITORY-HEALTH.md`.

## Release checklist

- [ ] Version bumped in `package.json` and `maintenance/mods-manifest.json`.
- [ ] `CHANGELOG.md` updated and `RELEASE_NOTES.md` reviewed.
- [ ] `THIRD_PARTY_NOTICES.md` matches the manifest.
- [ ] `npm test`, `npm run check`, rehearsal, and privacy scans pass.
- [ ] Patches apply to the pinned trees.
- [ ] `preview.png` reviewed for private data.
- [ ] Temporary-home install and uninstall verified.
- [ ] Native Gallery collision flow tested.
- [ ] Compatibility docs list only tested platforms as tested.
- [ ] Remote/push/topic/Release only after explicit approval.
