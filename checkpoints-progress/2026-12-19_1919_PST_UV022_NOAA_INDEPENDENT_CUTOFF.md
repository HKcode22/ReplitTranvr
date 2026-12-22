# UV022 optional NOAA independent cutoff evidence — December 19 Pacific

Branch: phase6b/uv022-clean-restart. Predecessor: `d95392f18eff514d8683cfdc2253b1205d2b820e`. **I399/T396, W199/H199, S042, C008**.

The existing optional PRE parent deadline is projected into NOAA subreader calls, so a stalled TAF no longer hides sound already-authenticated METAR, and a stalled destination TAF no longer hides sound origin TAF. Read-only child cancellation is bounded before the existing parent deadline. All returned observations still pass the same rights, original-payload SHA, station, as-of and signed feature-proof checks. A missing source stays explicitly missing. No extra network request, authorization, worker, scheduler, retry, database or retained original.

Changed: `server/collection/noaa-metar.mjs`, `server/collection/adsb-pre.mjs`, `tests/noaa-metar.test.mjs`, `tests/noaa-taf.test.mjs`, canonical F/W/H/I/T/S registers and `CURRENT_GOVERNANCE/MANIFEST.json` SHA pins. Tests cover METAR vs stalled TAF and origin vs stalled destination. Hosted exact-head tests required; no local end-to-end suite claimed.

Predecessor [CI 50568885511](https://github.com/HKcode22/ReplitTranvr/actions/runs/50568885511) passed regression 156035922527, disposable PG16 156035922450, authentic SQL 156035922168, complete-main 156035922444. These do not certify this successor.

Remaining acceptance remains the 26 workstream audit, actual protected exact-code role plan, lawful signed prospective schedule, custody, independent T6/T24/T90 publication, Packet A/B, posterior evidence and physical gate-out. Main/pilot, deployed code, production SQL, paid collection unchanged.
