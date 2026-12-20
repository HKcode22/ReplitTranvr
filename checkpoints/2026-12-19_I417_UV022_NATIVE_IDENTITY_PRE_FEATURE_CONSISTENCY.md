# I417/T414 — consistent as-of FIDS identity across native and supplemental PRE features
**Date:** December 19, 2026 Pacific. **Authorized branch:** `phase6b/uv022-clean-restart`.

## Predecessor verification
Exact prior head `53717171d78e5d9f32306591e892f304bedf185c`, [CI #50581107792](https://github.com/HKcode22/ReplitTranvr/actions/runs/50581107792), passed all four jobs: regression 156074263152 (956 passed, 4 skipped, 0 failed), disposable PG16 156074263125, authentic SQL PG16 156074263009, complete-main 156074263180.

## Actual code repair
In `server/collection/pre.mjs`, the six native FIDS slots reject invalid or negative information-availability times. The supplemental joins formerly re-read raw draft origin/destination and repeated weaker clock predicates. For example, an origin with `availableMs:-1` was missing from the native vector but could still authorize origin METAR, TAF, ADS-B and historic joins. This is a real feature-integrity inconsistency, not a new source/rights policy.

The supplemental joins now reuse the already validated FIDS candidate values. Existing METAR/TAF/ADS-B station syntax, reviewed rights, provenance, station distance, observation age and forecast validity checks remain intact. A destination-only TAF remains usable if origin is missing but destination is observed; an origin-only observation remains usable if destination is missing. Native carrier and other independently admitted FIDS slots are preserved. The exact 16 feature names and existing PRE cutoffs are unchanged.

## Regression
`tests/pre-all16-integration.test.mjs` adds T414:
- origin availableMs -1, negative zero and future availability leave origin and its dependent optional fields missing while independent destination TAF and carrier remain;
- invalid destination suppresses only destination TAF and route-dependent history, not valid origin weather/airport history;
- valid exact-issue availability preserves all sixteen observed fixture slots.
Fixture parity is not actual source-backed scientific parity. Successor exact-head CI must be checked independently.

## Governance and remaining evidence
I417/T414, W217/H217, S044 and release record are append-only; four manifest pins updated atomically. This is engineering stage A. Actual protected role catalog, owner/relay/STOP/budget/rights and adoption remain stage B. Authentic prospective source observations, qualified physical labels and research acceptance are stage C, not a new prelaunch gate.

No changes to main, pilot, relay repository, production database, scheduler, grants, provider transactions, paid scope or scientific approvals.
