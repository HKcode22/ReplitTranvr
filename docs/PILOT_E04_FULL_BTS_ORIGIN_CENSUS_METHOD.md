# E04 — exact 15-month BTS original six-hub origin identity census

**Completed scoped source census:** December 29, 2026 Pacific. **Status:** verified original BTS six-origin historical source identity census; repeatable source-free archive-preservation CI remains pending. **Branch:** `pilot`.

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

## Independently verified original-source results — December 29, 2026

[Original full-source CI 52539224579](https://github.com/HKcode22/ReplitTranvr/actions/runs/52539224579) completed both source-free synthetic regression and all 15 months of **public original BTS-only** scanning, in the frozen source order. Artifact `18154180525` was downloaded and its complete archive verified at SHA-256 `218b43f84195208ba6fe78845c67d9155c8cf8d2911990758f4f01c792821fad`. All 15 recorded original source CSV SHA-256 values match the exact original BTS receipts from the earlier rich-source E04 experiment. Every month conserved its six origin counters and source-eligible denominator, with only aggregate no-customer/no-promotion flags.

| Original BTS origin | Eligible distinct published flight identities |
|---|---:|
| ORD | 409,070 |
| DEN | 392,305 |
| ATL | 388,721 |
| DFW | 388,110 |
| LAX | 235,062 |
| STL | 78,769 |
| **15-month original eligible six-origin identities** | **1,892,037** |

All 1,892,037 eligible original origin rows were distinct under the **source's normalized flight-date/carrier/number/origin/destination/scheduled-time identity**; zero repeated original rows in this 15-month cohort. This is an observed source-specific property, not proof that every operated flight is represented or all external providers agree.

The prior 15-month E04 rich-source experiment selected **392,054** six-hub rows from its nationally capped sampling process. Relative to the now known **1,892,037 original BTS source** eligible six-origin identities, that sample comprises **20.7213%**. Its measured metrics remain valid *for the sampled retrospective cohort* and must not be passed off as census coverage for all available source rows, and the sample proportion is not a qualified operational live signal.

[Durable aggregate-only source receipt JSON](../reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json) preserves monthly original SHA-256, per-month/per-origin counts and no-GO flags without personal flight IDs or any raw BTS source lines. Original GitHub Actions artifacts expire by their retention policy; new `scripts/audit_pilot_e04_original_census_archive.py` and `.github/workflows/pilot-e04-original-census-preserved-readback.yml` check exact original archive SHA against this tracked aggregate record (new hosted CI pending).

**Scopes still not certified:** genuine as-issued/received schedule and NOAA/FAA/airline status clocks, full all-provider flight coverage, protected original outcome access, live customers, independent prospective observations, and any model promotion.

## Original versus sampled six-origin coverage by airport — descriptive only

The source-original 15-month census and the independently retained E04 sampled BTS monthly source receipts were cross-compared on *the same months*. This is coverage of published BTS flight **identity records**, not accuracy or completeness of a live airline schedule source.

| Origin | Original distinct BTS schedule identities | Retained E04 sampled six-hub rows | Sample/original |
|---|---:|---:|---:|
| ATL | 388,721 | 80,410 | 20.69% |
| DEN | 392,305 | 81,068 | 20.66% |
| DFW | 388,110 | 80,608 | 20.77% |
| LAX | 235,062 | 48,886 | 20.80% |
| ORD | 409,070 | 84,646 | 20.69% |
| STL | 78,769 | 16,436 | 20.87% |
| **Total** | **1,892,037** | **392,054** | **20.72%** |

Across individual source months, the retained six-origin sample/original ratio ranges from approximately **18.92%** (July 2025) to **23.63%** (February 2025). Similar aggregate per-origin fractions do **not** establish identical airline, route, airport-day, seasonal or outcome distributions, nor independent prospective model adequacy. The source-specific original denominator replaces the old unknown full-BTS-hub denominator; the prior eight models are still fitted/evaluated on the smaller selected sample.

[Original BTS source census CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/52539224579), [source-free preserved receipt readback](https://github.com/HKcode22/ReplitTranvr/actions/runs/52542509311) and [corrected full offline checkpoint verifier](https://github.com/HKcode22/ReplitTranvr/actions/runs/52543074850) all PASS. None of these authorize original live source clocks/rights, full all-provider schedules or serving model promotion.

## Existing E04 research evidence (not changed)

- [Original E04 completed run](https://github.com/HKcode22/ReplitTranvr/actions/runs/52517593943), [corrected sampled-source run](https://github.com/HKcode22/ReplitTranvr/actions/runs/52518563368), source artifact `18148758218` (ZIP SHA `c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63`).
- The existing study's national eligible schedules: 8,672,760; nationally sampled schedules: 1,800,000; selected six-hub sampled rows: 392,054. Eight historical LightGBM fits, sampled-cohort label nesting and fixed capacity results remain independently verified. Those counts are not silently replaced by future full-original hub results.
- [Pinned existing scientific audit](PILOT_E04_PINNED_FULL_YEAR_SOURCE_AUDIT_2026_12_29.md). The new original-hub census must distinguish source-frame coverage from historic model-retained rows.

## Remaining limitations / non-authorization

Even a successful original BTS census would **not** establish all providers' schedules, live operating leg identity, airline status/inbound assignment, genuine T−24/T−6/T−90 original issue or received clocks, current source rights, future independent observed outcomes, authorization to see actual traveler/PNR information, customer hosting/acceptance, or model promotion. Those are still separately OPEN/HOLD in the two canonical governing plans. `LIVE_CUSTOMER_HOLD` remains mandatory.
