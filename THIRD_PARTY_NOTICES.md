# Third-party notices

`herdr-workbench` is licensed under Apache-2.0 (root `LICENSE`), except for the
third-party components listed here. Their licenses continue to apply. This file
does not relicense them.

Every component below was checked against its upstream repository on
2026-12-05. The exact upstream commits are locked in
`maintenance/upstream-lock.json`.

## Summary

| Component | Upstream | Version / commit | License | Copyright notice |
| --- | --- | --- | --- | --- |
| better-alerts | https://github.com/munza/herdr-mods | `35425e69d48523e8d90cfb7611524b0af8827e24` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| better-search | https://github.com/munza/herdr-mods | `35425e69d48523e8d90cfb7611524b0af8827e24` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| better-config | https://github.com/munza/herdr-mods | `35425e69d48523e8d90cfb7611524b0af8827e24` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| better-sidebar | https://github.com/munza/herdr-mods | `35425e69d48523e8d90cfb7611524b0af8827e24` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| better-changes | https://github.com/munza/herdr-mods | `35425e69d48523e8d90cfb7611524b0af8827e24` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| better-files | https://github.com/munza/herdr-mods | `35425e69d48523e8d90cfb7611524b0af8827e24` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| branch-pr | https://github.com/munza/herdr-mods | `35425e69d48523e8d90cfb7611524b0af8827e24` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| branch-pr helper | https://github.com/munza/herdr-mods | same commit, `branch-pr/helper/` | Apache-2.0 | Copyright 2026 Tawsif Aqib |
| t3-inbox | https://github.com/JinJieBeWater/herdr-t3-inbox | `cdda2d5147980ca957093976c01f0edbd2191619` | Apache-2.0 | No copyright line in upstream LICENSE |
| git-graph | https://github.com/rabeeh-ta/herdr-git-graph | `285dc20788e5e0a0d4383d758bfff80e9286f738` | MIT | Copyright 2026 Rabeeh T A |
| Lucide icons (inside git-graph) | https://lucide.dev | bundled | ISC | Copyright Cole Bemis 2013-2022; Lucide Contributors 2022 |
| Lucide icons (inside better-config) | https://lucide.dev | restored from the pinned munza commit | ISC | Copyright Cole Bemis 2013-2022; Lucide Contributors 2022 |
| workbench-tabs base | https://github.com/herdrdev/herdr-app | Herdr App 0.1.20, `mods/sheet-tabs` | Apache-2.0 | Herdr Desktop contributors |
| Herdr layout format / native mods | https://github.com/herdrdev/herdr-app | 0.1.20 | Apache-2.0 | Herdr Desktop contributors |
| repository-health | original work in this repository | 0.1.0 | Apache-2.0 | Copyright 2026 herdr-workbench contributors |
| image-preview | original work in this repository | 1.0.0 | Apache-2.0 | Copyright 2026 herdr-workbench contributors |

## Apache-2.0 components

The following license and notice files are included verbatim:

- `third_party/munza-herdr-mods/LICENSE`
- `third_party/munza-herdr-mods/NOTICE`
- `third_party/munza-herdr-mods/LICENSE-lucide.txt` (better-config icons)
- `third_party/JinJieBeWater-herdr-t3-inbox/LICENSE`
- `third_party/herdr/LICENSE`

The `munza/herdr-mods` NOTICE states:

> Herdr Mods — Better Changes, Better Files, Better Sidebar, Better Tabs,
> Branch PR, and Branch Issue
> Copyright 2026 Tawsif Aqib
>
> Better Changes adapts behavior and code from Herdr Desktop's shipped Changes
> mod. Better Files adapts behavior and code from Herdr Desktop's shipped Files
> mod. Herdr Desktop is available at https://github.com/herdrdev/herdr-app and
> is licensed under the Apache License, Version 2.0.

The `JinJieBeWater/herdr-t3-inbox` LICENSE is the unmodified Apache-2.0 text.
It contains the standard placeholder `Copyright [yyyy] [name of copyright
owner]` and does not name a copyright owner.

No `NOTICE` file was found in `herdrdev/herdr-app` or
`herdrdev/herdr-layout-examples`; the `herdr-app` NOTICE URL returned 404 on
2026-12-05.

## Lucide icons in better-config

The two restored SVGs (`icons/check.svg`, `icons/chevron-down.svg`) are
Lucide-derived. Their ISC notice is at
`third_party/munza-herdr-mods/LICENSE-lucide.txt` and is kept separately from
the Apache-2.0 mod license.

## MIT component: git-graph

`third_party/rabeeh-ta-herdr-git-graph/LICENSE` contains the MIT license,
Copyright 2026 Rabeeh T A. The bundled Lucide icon license is at
`third_party/rabeeh-ta-herdr-git-graph/LICENSE-lucide.txt` (ISC).

## Behavioral reference only: OMP auto tabs

`alanszhang/herdr-omp-auto-tabs` at
`4393d50ed876eac04a5e87c398c78284b6708b53` has no license file and GitHub
reports no license. The live Herdr installation contained a `names.js` marked
as adapted from it, but **no upstream code is copied into this repository**.

`mods/workbench-tabs/title.js` and the OMP parts of `names.js` were written
independently from the observed title format. The upstream project is cited only
as a behavioral reference. See
`third_party/alanszhang-herdr-omp-auto-tabs/README.md`.

## Local modifications

Each mod has a `SOURCE.md` with the exact local change list and license status.
Non-empty local diffs are in `maintenance/patches/upstream/`. The patches are
provided so a maintainer can see what differs from the pinned upstream commit;
they do not change the upstream license.

## Redistribution check

- Apache-2.0 components: redistribution and modification are permitted with the
  license and NOTICE preserved. The workbench keeps both.
- MIT component: redistribution is permitted with the copyright and permission
  notice preserved. The workbench keeps both.
- ISC Lucide icons: redistribution is permitted with the copyright and
  permission notice preserved. The workbench keeps it.
- OMP auto tabs: no license, so no code is redistributed.

If you believe a notice is missing or inaccurate, open an issue before
publishing a release.
