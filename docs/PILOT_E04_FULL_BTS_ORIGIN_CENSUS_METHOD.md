# E04 — exact 15-month BTS original six-hub origin identity census

**Started:** December 29, 2026 Pacific. **Status:** IN PROGRESS until exact-head source-free tests and the bounded original-source GitHub Actions census both succeed. **Branch:** `pilot`.

## Why

The completed E04 historical experiment trained eight legitimate models but its 392,054 six-hub flights were selected from a 1.8-million-row capped **national reservoir**, not the original six-hub eligible schedule frame. Therefore its support counts cannot establish the original BTS eligible six-hub denominator or unique flight-identity coverage, even though model fitting and native hashes were verified. This new *separate* census corrects the population-measurement gap; it does not change the fitted cohort.

## Implementation, source and identity rules

- `server/ml/model.mjs`: opt-in `originHubCensus` for `SCHEDULE_ONLY_ALL_OUTCOMES`, counting each valid original flight schedule identity **before** any reservoir selection. It never chooses records by cancellation, delay or other postflight outcomes. By-hub aggregate counters are `eligibleOriginalRows`, `distinctOriginalIdentities`, and `repeatedOriginalRows`. The precise normalized original identity is date + reporting carrier + flight number + origin + destination + local scheduled departure. This is **not** proof of an operated flight or an actual customer booking.
- Memory is explicitly capped at **1,000,000 unique original BTS identities per source-month run**. Exceeding the bound raises a hard error and refuses a partial census. The existing model-loader behavior is unchanged unless the caller opts in.
- `scripts/e04-origin-census-month.mjs`: accepts one exact allowed historical source month plus the checked original BTS CSV SHA and emits *only* counts, source SHA, audit scope and HOLD flags. One-row reservoir contents are discarded; no model training, labels, raw flight identities, PNRs or full-source CSV uploads.
- `scripts/pilot_e04_origin_census.py`: checks a strict 15-month allowlist (January–December 2025, January–March 2026), pins all **15 original BTS CSV SHA-256 hashes** from the previously verified E04 original artifact `18148758218`, downloads only those public BTS originals via the existing bounded downloader, and processes one month at a time with temporary working storage. It emits incremental JSON receipts. Source drift, missing month, invalid scope, duplicate-date inventory or population conservation mismatch causes HOLD/CI failure. March 2026 is the last permitted month. April 2024 and April–October 2026 protected cohorts are excluded.
- `.github/workflows/pilot-e04-origin-census.yml`: first runs Node/Python source-free adversarial tests, then performs an independent bounded original-BTS census. Timeout 150 minutes; no paid AeroDataBox, FAA or NOAA requests and no new model fitting. An unsuccessful or interrupted run may upload a clearly marked PARTIAL/HOLD aggregate receipt; it must never be represented as completed source research.

## Intended completed evidence (do not fill with assumptions)

Only after all 15 pinned original CSVs are read and independent CI passes, report for each month and hub the count of valid original source rows, distinct original normalized flight identities and repeated original rows. Sum the mutually disjoint source-month identities into the aggregate original BTS six-origin denominator. Verify:

[
	ext{Raw eligible origin rows} =
	ext{Distinct origin identities} + 	ext{Repeated original source rows}
]

And `eligible original hub rows <= nationally eligible original source rows <= original rows scanned` within every source month. This denominator is *source-specific*, based on BTS published flight-date records and its validity rules. It is not a universal flight inventory, does not certify other provider rights, and does not yield an as-of customer feature/flight population.

## Existing E04 research evidence (not changed)

- [Original E04 completed run](https://github.com/HKcode22/ReplitTranvr/actions/runs/52517593943), [corrected sampled-source run](https://github.com/HKcode22/ReplitTranvr/actions/runs/52518563368), source artifact `18148758218` (ZIP SHA `c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63`).
- The existing study's national eligible schedules: 8,672,760; nationally sampled schedules: 1,800,000; selected six-hub sampled rows: 392,054. Eight historical LightGBM fits, sampled-cohort label nesting and fixed capacity results remain independently verified. Those counts are not silently replaced by future full-original hub results.
- [Pinned existing scientific audit](PILOT_E04_PINNED_FULL_YEAR_SOURCE_AUDIT_2026_12_29.md). The new original-hub census must distinguish source-frame coverage from historic model-retained rows.

## Remaining limitations / non-authorization

Even a successful original BTS census would **not** establish all providers' schedules, live operating leg identity, airline status/inbound assignment, genuine T−24/T−6/T−90 original issue or received clocks, current source rights, future independent observed outcomes, authorization to see actual traveler/PNR information, customer hosting/acceptance, or model promotion. Those are still separately OPEN/HOLD in the two canonical governing plans. `LIVE_CUSTOMER_HOLD` remains mandatory.
