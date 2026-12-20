# Pilot research decision record — stronger aviation data and 2026 model candidates

**Decision date:** December 20, 2026. **Scope:** independent Travnr/TravelPlex `pilot` branch only. Engineering research, NOT purchasing, production deployment or commercial data-rights approval.

## Root-cause hypothesis, with evidence

The important bottleneck is not simply lack of training rows: the 34-month BTS archive already covers 20,002,715 parsed rows and the larger 25-month matched CatBoost fit used 1,523,808 historical training schedules. At 10% daily historical review capacity the best expanded network material model captured 5,312/25,375 material events (20.93% recall, 18.62% precision). More than 20,000 known material events were missed. The 25-month model's observed Brier advantage is small; cancellation's feature additions degraded Brier. Better capacity alone does not prove generalization. [Matched source report](../reports/BTS_2026_EXPANDED_SEASONS_MATCHED.md).

**P0 hypothesis:** departure-day operational information was never in the static BTS nine-feature snapshot. Model complexity cannot reconstruct unavailable early source receipts, actual airspace restrictions, reassignments, departure runway conditions or latest aircraft status. BTS final reported schedule and final tail identifiers are not authenticated T-minus records; later observed outcomes are labels, not predictors. Train/test distribution drift, ultra-rare cancellation prevalence and historical source missingness are additional problems. This is a hypothesis, not a single proven causal attribution.

## Source acquisition research queue (no provider integrated into customer service)

| Priority | Candidate / source | Signal and as-of value | Verification and rights gate | Immediate bounded work |
| --- | --- | --- | --- | --- |
| P0 | IEM archived NWS **TAF forecasts** (https://mesonet.agron.iastate.edu/request/taf.php ; backend https://mesonet.agron.iastate.edu/cgi-bin/request/taf.py?help=) | Issued-at forecast, wind/visibility/ceiling, amendment and validity windows, 1996+ archive | Archive issue time is not proof of airline receipt; need raw product, segment/amendment precedence, source rights | Three-airport two-day real CSV source-schema acquisition with SHA; read-only fail-closed issue/validity join; no model features claimed yet |
| P0 | NOAA/IEM archived **METAR/ASOS** (existing) | Actual observed airport weather preceding cutoff | Confirm delayed availability and historical original custody; do not use departure-time observation at T24 | Four-horizon same-flight CatBoost proxy experiment in existing CI |
| P0 | NOAA/AWC **issued TAF and advisories** (https://aviationweather.gov/data/api/) | Prospective original time and weather constraints | Issued at, received at, persisted at, validity, product revisions and permitted commercial use | Reuse existing bounded NOAA original acquisition; do not treat current probe as licensed flight forecast |
| P1 | FAA **ASPM/OPSNET** (https://www.aspm.faa.gov/) | Airport-level ops, flow/capacity and delays | ASPM is retrospectively amended; airport/flight data access, redistribution and as-of record availability must be independently verified | Scope public airport/day counts and timestamped advisory history; do not mix hindsight metrics into a preflight prediction |
| P1 | FAA **ASPM Advisories** (https://aspmhelp.faa.gov/index/ASPM_Advisories.html) | Published ground stops/GDP and airspace restrictions | Need issuance history and completeness, not only final advisory summary | Candidate issued advisory aggregation for airport and decision cutoff |
| P1 | NOAA **HRRR model run archive** (https://rapidrefresh.noaa.gov/hrrr/) | Issued forecast severe weather and airport vicinity, multiple lead times | Forecast cycle initialization != product publication clock; GRIB processing/storage cost, commercial rights | One station/day compact point-extraction viability after TAF value measured |
| P1 | OpenSky historical **state vectors** (https://openskynetwork.github.io/opensky-api/trino.html) | Aircraft movements and preceding leg / disruption propagation | Free full history limited to approved research; commercial use requires licensing; transponder cannot prove future operating-leg assignment | No bulk extraction or commercial feature until explicit rights and identity linkage |
| P2 | Open-Meteo **single historical model runs** (https://open-meteo.com/en/docs/single-runs-api) | Retrospectively reproducible issued forecast cycles | Run init != availability, commercial API subscription needed | Compare rights/cost against NWS open forecast source before purchasing |

### First feature-engineering contracts to implement and audit

1. One canonical operating-leg + schedule-version identity; duplicate and codeshare ambiguity quarantined, not silently de-duplicated.
2. **Per horizon:** nominal scheduled departure and an independently sourced issue→receive→durable chronology; no source feature whose data was not available at that horizon.
3. Issued forecast: valid for target time and newest qualified issuance/amendment only; cannot rescue a superseded invalid latest product.
4. Feature sets by group: historical carrier-route, airport planned schedules, original forecasts, original observations, airspace advisories, inbound aircraft, explicit missingness and age.
5. Source flags: `ARCHIVE_PROXY`, `ISSUED_SOURCE_AVAILABLE_UNVERIFIED_RECEIPT`, `PROSPECTIVE_ISSUE_RECEIPT_DURABLE_VERIFIED` cannot be collapsed. No verified receipt = no genuine as-of flight feature.
6. Train-only preprocessing, rolling chronological fitting, group-aware split by actual service-date/aircraft/route where warranted. Do not inspect protected April 2024 or 2026 July–October as an untouched test. Compare on identical names, targets, dates and denominators.
7. Pre-train gates: feature null/invalid counts, source age, monotonic horizon missingness, train/development categorical drift, constant columns, invalid values, duplicates, timestamp chronology, unique original fingerprints, target label exclusion, leakage traps and reproducible manifest SHA.
8. Separate cancellation, conditional operated delay, direct material, and conditional q10/q50/q90; no forced single risk-score threshold.
9. Fixed reviewer budget **plus** calibrated probability reliability, expected cost/review curves, horizon-dependent decision curves and paired advisor outcomes. A hypothetical review saving is not a verified prevented disruption.

## 2026 tabular foundation-model research candidate portfolio

**P0**: incumbent source-matched CatBoost CPU baseline + optional GPU CatBoost on identical frozen sample and columns. No reason yet that the optimization implementation, rather than missing inputs, is the error floor.

**P1**: **TabICLv2** (2026, ICML, BSD-3-Clause upstream project https://github.com/soda-inria/tabicl): promising open model for medium-size tabular contexts; compare on strictly fit-only representative 25k–100k schedules before scaling. Its reported benchmark advantage over gradient boosting is on other tasks, not Travnr. Verify actual model weights, checkpoint rights, dependency reproducibility and GPU memory. AutoGluon currently documents 500k-row fit cap for this backend, so never try directly loading all 20 million rows.

**P1**: XGBoost/LightGBM and optionally AutoGluon commercial-safe portfolios; use same original source splits and calibration, grouped chronological validation, equal compute budget, and maintain target-specific metrics. Do not run an unbounded hyperparameter search against exposed April–June development.

**P2**: TabPFN 2.5/3 and TabH2O only after commercial licensing is clarified. Later TabPFN versions require commercial agreements for commercial client work, TabH2O public weights are noncommercial; they must not silently enter a customer model or unapproved hosted endpoint. **Do not upload any partner/customer data to a third-party GPU/model API.**

Scientific promotion: any exposed historical benchmark is experiment selection only, not customer readiness. A qualified independent future prospective period plus TravelPlex advisor value test is required.

## GPU/Colab decision and repeatable handoff

- Start with a bounded source-manifest/SHA-verified research cohort and **validate all features before fitting**. Stage only approved public, anonymous derived feature tables, not original private source bodies or customer itineraries.
- Use a GPU runtime to compare the frozen CatBoost CPU candidate to GPU CatBoost and bounded TabICLv2/LightGBM/XGBoost under equal feature/source and evaluation contracts. Monitor VRAM, wall time, training rows, seed, package versions and exact dataset digest; keep raw and calibrated scorecards.
- No GPU is needed merely for more static-feature loss plots. Source data quality, full weather feature coverage and authentic T-minus receipt evidence are higher-priority empirical dependencies.
- The user's existing PostgreSQL may be used **after authorized read-only schema/rights review** for experiment metadata and model registry references; avoid pushing 20M training rows or large binary checkpoints into the operational DB. [Proposed isolated pilot storage schema](PROPOSED_PILOT_RESEARCH_STORAGE.sql) is NOT executed.

## Collaboration and branch protection

Other contributors can push to `pilot`. Never force-push, reset, amend teammates' commits, rewrite their files or merge without authorization. Fetch head, work on distinct files, atomic Git update with expected head and non-force; if head changes, inspect diff, reconcile changes before retry. Preserve CI, checkpoint index, source evidence and canonical TIERS together. Scripts, storage and model releases remain research-only. User's Replit connection and team may require explicit owner interaction for GPU allocation, data credentials or approved database schema, but no shell step is currently necessary.


## Executable chronological benchmark beyond CatBoost

The new `scripts/modern_tabular_benchmark.py` consumes the **already-approved** source-cleaned January 2024 train, February calibration and March development JSONL bridge. It rejects missing manifests/April outcomes/duplicates and reconstructs a train-only nine-feature matrix before any model fit. A new independent GitHub Actions workflow fits CatBoost, LightGBM, XGBoost on exactly identical target-specific rows (cancellation and direct material), with February-only intercept calibration and same-row paired-date uncertainty; it never selects the winner from March and never changes registered models. CPU source-backed result is pending.

For a **user-allocated Google Colab GPU**, the same script supports `--device gpu`, optionally `--tabiclv2 --tabicl-fit-rows 8000` using the official 2026 TabICLv2 checkpoint. TabICL downloads third-party public checkpoint weights on initial run; **do not supply customer or private flight data**. Source-cleaned Jan/Feb/Mar cohort is required and cannot be invented by simply downloading a model report. GPU numerical reproducibility and commercial rights still require verification. Current Colab GPU is not connected to this assistant and no results are claimed.


## Actual external-source readback — IEM original TAF

[Actual public archived IEM TAF run 50632309965 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632309965), [artifact 17367599480](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632309965/artifacts/17367599480). Source SHA-256 `d904df4c165a383a1a7820c62179222f62dc80780641a884fefd4de5d08f2b44`, 67,672 bytes, **373 actual processed forecast segment rows** across STL/ORD/ATL for April 1–2, 2026, **63 distinct actual product IDs**. Verified original columns: station, issued `valid`, forecast-segment start `fx_valid`, `fx_valid_end`, text, structured wind, visibility, sky and amendment/segment kind. Source types in downloaded original: Forecast 225, Observation 63, Probability 30 46, Temporary 39. Initial/prevailing segments commonly have no explicit end; newer segment start can bound earlier rows, but the final segment end is not automatically established. Overlay TAF groups are forecast uncertainty, not an ordinary numeric observation. **Do not pretend archive issue time equals receipt time.** Added bounded conservative original-source 36-scenario T24/T6/T2/T90 feature-availability census; source workflow pending. No customer prediction or training yet.


## Verified follow-up: genuine archived weather and recent tabular candidate

The real historical four-horizon [METAR CatBoost CI 50630594260](https://github.com/HKcode22/ReplitTranvr/actions/runs/50630594260) passed on the **same 38,725** April–June 2026 *exposed* development schedules and 4,005 known material disruptions. Brier was T−24 **0.089443**, T−6 **0.090154**, T−2 **0.086394**, T−90 **0.086186**; respective ROC AUC ~0.6652/0.6635/0.6959/0.7002. These are separately fitted historical METAR timestamp/30-minute-publication-buffer models at three origins, **not** live/original-receipt-qualified flight forecasts. Repeated development comparison cannot choose a production horizon.

[Archived IEM original TAF 50632752198](https://github.com/HKcode22/ReplitTranvr/actions/runs/50632752198) passed a separate original-source 36-fictional-scenario source readback; at 9 origins+clock scenarios per horizon, conservative valid TAF issue/segment coverage T−24 1, T−6 6, T−2 8, T−90 8; no actual BTS flight match. The new bounded public BTS April 2026 source-only schedule join measures that next, without flight numbers, outcome exports, live prediction claims or customer data. It does **not** establish original aircraft operating/schedule-issued clock or commercial rights.

**2026 Mitra-v2 foundation model**, from Amazon/AutoGluon, published in September 2026, offers ~77M parameter tabular classification/regression weights and code under **Apache-2.0** (https://huggingface.co/autogluon/mitra-classifier-2). Investigate as a P1 GPU challenger alongside permissive TabICLv2 (BSD-3), under same immutable source, training/calibration/dev cohort and contract. The newer TabPFN-3.5 has different restricted-weight licensing; no unapproved checkpoint can be deployed commercially. No Mitra, TabICL or commercial TabPFN trial has been fitted on Travnr to date.


## Source coverage correction: full historical left context
[Actual public BTS×IEM TAF source 50633277019](https://github.com/HKcode22/ReplitTranvr/actions/runs/50633277019) passed: on a SOURCE-SAMPLED **853** April 1–2, 2026 final-published BTS schedules (STL 76 / ORD 427 / ATL 350), strict archived issue/validity proxy resolved 74 for T−24, 614 for T−6, 667 for T−2 and 663 for T−90. This is **source missingness**, not delay model accuracy. The **first T−24 count is left-truncated**: initial IEM download started at April 1 00Z, so earlier T24-eligible issued forecast products were not downloaded; cannot infer 24h source coverage is truly 8.7%. Fixed next exact-source acquisition window to begin March 30 00Z and end April 3 12Z to cover earlier issuances; pending a fresh matched readback. The same schedule sample and strict no-fallback rules apply. Only after original-source completeness should any feature/ML importance or horizon comparison proceed. No commercial original receipt or real airline schedule issue is proved.
