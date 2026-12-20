# Actual 2024 BTS support-constrained advisor review — December 19 Pacific / December 20 UTC

**Result:** SOURCE-BACKED SOFTWARE / HISTORICAL RESEARCH **PASSED**, customer model release **NO GO**. This report is about **decision selection and honest abstentions**, not proof of useful early flight warnings.

## Exact source and immutable evidence

| Audit field | Observed source result |
|---|---|
| GitHub bounded official BTS workflow | [50562874674 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50562874674) |
| Exact source code SHA | `34bff745da823910f88188cbabd9a356ddf75e8a` |
| 4 official 2024 BTS raw CSV source rows parsed | **2,240,444** |
| Schedule-only reservoir sample, outcome-blind selection | **120,000** |
| January training / February calibration / March retrospective development / April sealed | **29,428 / 27,654 / 31,917 / 31,001** |
| Model SHA-256 independently verified from GitHub artifact | `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf` |
| Updated matched research report SHA-256 independently verified | `374c5169f548987ee70cf10ebc4dfc4d85ae1d32271bba236d7feda01b64ff64` |
| Source-run training+report+summary+synthetic-score artifact | [17339514754](https://github.com/HKcode22/ReplitTranvr/actions/runs/50562874674/artifacts/17339514754), GitHub 30-day retention only |
| Exact-head offline regressions and checkpoint | [50562874617 — SUCCESS, 159/159](https://github.com/HKcode22/ReplitTranvr/actions/runs/50562874617) |

These hashes were independently compared to the **actual ZIP archive bytes**, not merely copied from the workflow text. The model SHA is **identical to previous genuine official 2024 BTS run 50492146658**; the algorithm, six binary families, fitted quantile model and weights did not improve in this run. The report SHA changed because this run added a previously missing advisor decision analysis.

The original BTS schedule is retrospective and not a verified airline-issued predeparture snapshot; no T−24/T−6/T−90 accuracy or physical gate-out lead time is established. April outcome labels remained SEALED. No unauthorized paid source, booking data or provider message is used.

## Causal interpretation of the evaluation population

The old reviewer benchmark ranked **every March flight with an observed material label**, even though the actual six-head research scorer abstains when any one family's January-only carrier/origin/destination/route support is inadequate. That conflated training-time prediction availability with known postflight labels. The corrected research benchmark uses **all scheduled flights** on each day to determine reviewer capacity, but ranks only all-six-head training-support-qualified schedules.

| Source-backed March quantities | Actually observed |
|---|---:|
| March scheduled flights | 31,917 |
| Known material outcomes (cancelled OR known operated ≥60 min) | 2,492 |
| Unknown material outcomes in this sample | 0 |
| All-six-head train-support-qualified schedules | 14,877 (**46.61%**) |
| All-six-head support-abstained schedules | 17,040 (**53.39%**) |
| Material events in support-abstained schedules | **1,215** (**48.76%** of all known events) |
| Material events in support-qualified schedules | 1,277 (**51.24%** of known events) |

**Consequential finding:** Even a perfect ranking restricted to the present historical all-six qualified pool cannot capture the **1,215 known events in unscored flights**. Its maximum retrospective recall is therefore **1,277 / 2,492 = 51.24%** at unlimited reviewer capacity within that pool. This is an upper bound for this exact historical train-support admission policy, **not a generalizable prospective model ceiling**. The reported source cohort happened to have zero unknown material labels; the code still supports an explicit third unknown state and refuses to impute it as an on-time negative.

## Same-population, equal-workload historical March reviewer results

Daily reviewer capacity was fixed at **ceil(5%, 10%, or 20% × all scheduled flights on that date)** *before* knowing flight outcomes. Both ranking methods selected from exactly the same **14,877** train-support-qualified schedules and had the same daily workload. Model = January-fitted direct material logistic research score with **February intercept calibration**. Comparator = January-fitted, train-only **smoothed carrier/route prevalence** without a separate February calibration. This is a historical policy comparison, not a license-compliant live flight feed or actual agent decisions.

| Daily target on all scheduled flights | Total reviewed (actual %) | Learned model captures / all 2,492 events | Jan-only smoothed rate captures / all 2,492 | Model false reviews | Missed known events by model |
|---|---:|---:|---:|---:|---:|
| 5% | 1,614 (**5.06%**) | **143 (5.74% recall)** | 130 (5.22%) | 1,471 | 2,349 |
| 10% | 3,207 (**10.05%**) | **343 (13.76% recall)** | 245 (9.83%) | **2,864** | **2,149** |
| 20% | 6,397 (**20.04%**) | **701 (28.13% recall)** | 630 (25.28%) | 5,696 | 1,791 |

The model caught **13, 98, and 71 more** material cases than the smoothed-rate comparator at matched 5/10/20% review budgets. Its top-10%-capacity observed precision was **343 / 3,207 = 10.70%** and it missed **86.24% of known material outcomes**; 2,864 of the 3,207 reviews were false positives on the observed retrospective label. Both methods filled all available review slots at these three budgets (zero unused reviewer slots), **but that does not repair 53.39% training-support abstention**. At the 10% capacity, the expected analytical **uniform random selection from the same qualified pool** captured 276.73 events; this is not an incumbent provider benchmark.

Earlier all-eligible ranking gave 258 of 2,492 events at 10% daily capacity. The new **343** is a different policy selecting from an artificially narrower pool; it is **not an improved learned model, independent test, proof of accuracy, or an earlier warning**. This is still the same relatively weak learned direct-material-risk model: its March Brier **0.074250 was worse than the January-prevalence constant 0.073544** on all labeled flights, and on support-qualified material members Brier **0.080197 was worse than the matched constant 0.078702**. Neither historic evaluation establishes calibration, benefit relative to an airline feed, lower agency staff costs, or travel outcomes.

## Sunday synthetic advisor preview — genuinely CI verified, external adoption still open

The separate [pilot synthetic registered-model preview CI 50563132660 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50563132660) at `53882f805107cee199424acd2c465743aca09a4e` exercised real reference-model HTTP `/healthz`, model metadata, `/score`, research page, fictional two-itinerary/three-leg booking flow and the corrected `npm run sunday:selftest`. The temporary server **acknowledged SIGTERM and port cleanup** before printing `PILOT_SUNDAY_SELFTEST_PASS`. Alternate registered preview on ports 8799 and 8800 passed. Companion [exact-head offline 50563132641 — PASS, 162/162](https://github.com/HKcode22/ReplitTranvr/actions/runs/50563132641) includes cleanup/refusal regressions. **This is GitHub runner local HTTP proof, not the owner's actual Replit Run-button/browser or live TravelPlex customer acceptance**.

## Scientific release decision and blockers

**NO CUSTOMER PROMOTION / NO LIVE T-minus warning.** The historical model is unsupported on most schedules, suffers substantial false reviews, and has no independently verified source issue/receipt timestamps or flight-level prospective labels. The new equal-workload comparator is itself a retrospective frozen baseline, not the user's current provider or a licensed airline status feed. Required before going live: independently timestamped as-of schedules and rights, real eligible same-leg outcomes, future unexposed evaluation, probability/quantile calibration and useful precision, true airline/agency policy and waiver rights, accepted advisor intervention timing/cost, and owner Replit browser/run configuration.

The trained weights are temporarily downloadable from GitHub, but a permanent approved model registry is not established. The original UV022 source/Packet A/B data and main/production resources are **not** modified.
