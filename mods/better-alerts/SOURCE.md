# better-alerts provenance

- Upstream: https://github.com/munza/herdr-mods
- Upstream path: `better-alerts/mods/better-alerts`
- Commit/baseline: `35425e69d48523e8d90cfb7611524b0af8827e24`
- License: Apache-2.0
- Copyright: Copyright 2026 Tawsif Aqib

## Local changes

- `main.js` swaps `notify-send` for a bounded queue with timeout, deduplication, and stale-event checks.
- `mod.json` and `mod.schema.json` add the `timeout` (120s) and `max` (4) settings.

## Redistribution

Apache-2.0 permits redistribution and modification. The upstream `NOTICE` must travel with the code; see `third_party/munza-herdr-mods/NOTICE`.

See `THIRD_PARTY_NOTICES.md` and `third_party/` for the full license texts. The local diff is recorded in `maintenance/patches/upstream/better-alerts.patch` when non-empty.
