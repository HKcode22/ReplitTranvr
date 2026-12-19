# Real BTS 2023 four-season CatBoost versus January-only — matched 2024 March

**Date:** December 19, 2026. **Result:** Six genuine pre-cutoff seasonally expanded CatBoost models trained, all six with lower March 2024 development Brier versus the exact original CatBoost; **customer/release still NO GO**.

**Actual GitHub source run:** [50482298739 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739), exact engineering commit `d4b5c369d90b7c3d01cab5c1101fcd3603b7a9e4`. [Download six actual fitted model files, four-source SHA manifest and every measured metric](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739/artifacts/17307916905). Original 2024 six CatBoost models and node comparator: [50477543604 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604). [Original 2024 transfer CI](../reports/BTS_2024_CATBOOST_MAY_JUNE_TRANSFER.md) is a different month cohort and **does not independently validate this new model**.

## 1. Real data cleaning, feature contract and source provenance

The four extra training months **February, May, August and November 2023** represent winter/spring/summer/fall and precede February 2024 calibration; they do not include any post-March outcome. The backend's **existing** original BTS loader parsed **2,249,471** valid schedule-and-identity source rows, selected **100,000** outcome-blind additional historical schedules, and preserved per-head null-label eligibility. Source-month sampled counts: February 22,340; May 25,876; August 26,862; November 24,922. Unsampled quality audit flagged **13** extreme numeric reported departure-delay values (1 February, 4 May, 6 August, 2 November), without turning them into on-time labels. All four source SHA-256s are included in the linked artifact. No traveler PII, provider status feed, eventual tail or passenger record was downloaded.

**2024 reference cohort was NOT changed:** January original fit 29,428, February calibration 27,654, March development 31,917, April 31,001 **SEALED**. The previously archived Node model JSON was not in the original CBM artifact, so the new workflow correctly **retrained the exact original Node reference and checked the original model SHA256 and original source audit/partitions BEFORE exporting the matched 2024 cohort**. It reloaded each original genuine CatBoost `.cbm`, verified its exact original file hash and reconstructed all six original March per-row prediction/Brier scores within 2×10⁻⁸. New training appended only 2023 pre-cutoff examples to the original January 2024 fit; both versions used exactly the same nine retrospective static schedule fields and CatBoost 240-iteration depth-6 fixed parameters, February-only intercept calibration and **same per-head March evaluated flight identities and known labels**.

Important scientific constraint: the selected four 2023 months exclude **March**; thus the March category remains unseen during training. The study tests additional earlier-season breadth but does not establish how well the model learned a March-specific seasonal effect. 2023 source months and March 2024 were analyzed in earlier Travnr research, so this is **not pristine project-wide** or a true live as-of forecast.

## 2. Six real fitted models: exact matched March results

Lower Brier and log loss is better; higher ROC AUC and AP is better. The simple constant comparison uses **each model's own training-population observed prevalence**, not an artificial identical prior after changing the fit cohort.

| Outcome head | March known-label observations | Original Jan-only Brier | Expanded 2023-season Brier | Original AUC → expanded AUC | Original AP → expanded AP | Expanded-fit constant Brier |
|---|---:|---:|---:|---:|---:|---:|
| Cancellation | 31,917 | .008580 | **.008428** | .4356 → .4744 | .00694 → .00767 | .008444 |
| Operated ≥15 min | 31,647 | .157893 | **.156167** | .6617 → .6867 | .3214 → .3496 | .163830 |
| Operated ≥30 min | 31,647 | .114436 | **.112228** | .6338 → .6746 | .1954 → .2297 | .115939 |
| Operated ≥60 min | 31,647 | .065299 | **.064263** | .6060 → .6533 | .0934 → .1190 | .065314 |
| Operated ≥120 min | 31,647 | .025567 | **.025401** | .5522 → .5862 | .0296 → .0415 | .025481 |
| **Material cancel OR ≥60** | **31,917** | **.073180** | **.072046** | **.54670 → .54658** | **.08515 → .10301** | **.071983** |

**All six expanded models lower March Brier versus the genuine original six CatBoost models** on the same sample. The date-clustered 31-day 320-resample paired Brier difference intervals (expanded minus Jan-only) have negative upper bounds for all six. For material, point difference **−.001134**, descriptive 95% interval **[−.001555,−.000668]**. This supports a historical development gain against the original model, **not** guaranteed future improvement. Expanded material Brier **.072046 is still slightly worse** than its own expanded-fit constant **.071983**; one of six heads fails a basic baseline-admission criterion.

Direct-material AUC was essentially unchanged/slightly worse (.54670→.54658), so the probability/ranking/triage evidence is mixed even though March Brier improves. Recalibration has changed ECE and log loss too; the complete exact source-backed JSON includes those and all six model SHA pins.

## 3. Fixed advisor review capacity, the same 31 March service days

Identical **31,917** material-eligible March flights, **2,492** observed material disruptions:

| Predeclared daily review quota | Reviews | Original Jan-only model capture | Expanded 2023-season model capture | Expanded model recall | Uniform daily random expected |
|---|---:|---:|---:|---:|---:|
| 5% | 1,614 | 128 | **244** | 9.79% | 125.97 |
| 10% | 3,207 | 271 | **413** | **16.57%** | 250.30 |
| 20% | 6,397 | 588 | **669** | 26.85% | 499.45 |

At 10% review capacity, expanded model capture improves **271→413** relative to original, but **2,079 material events remain missed** and **2,794 reviews** are false material flags. The 413 captures are **1.65× uniform random expected** on these exposed March dates, not a measured comparison to FlightAware or to travel advisor outcomes. The model is NOT qualified for actual airline policy/cost decisions.

## 4. Failed initial CI, corrected exact reproduction and scientific next gate

The initial same-source workflow [50482218194 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482218194) because it expected an archived `js-reference/family-models.json` that was intentionally **not uploaded** by original 50477543604 training. It failed on a filesystem `ENOENT`, not a model-quality score. The repair [commit d4b5c369](https://github.com/HKcode22/ReplitTranvr/commit/d4b5c369d90b7c3d01cab5c1101fcd3603b7a9e4) re-creates the original Node research file from exact official 2024 BTS source, refuses if its SHA or source audit differs, and only then runs the real six-head CatBoost study. [50482298739 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739) verified that full input chain, real training and matched March model metrics.

**Next scientific gate:** score the six newly frozen CBM files with their February-only offsets against **the original same 120k May/June 2024 official BTS transfer rows** and the original model/reference constant. The executable bounded CI [pilot-seasonal-transfer.yml](../.github/workflows/pilot-seasonal-transfer.yml) implements this without any re-training. Neither May/June nor March is pristine across prior project work; April remains sealed. No customer serving, source-issued T−6 evidence, licensed ticket data, waiver or partner outcomes are available. A green source CI still **does not authorize real alerts**.
