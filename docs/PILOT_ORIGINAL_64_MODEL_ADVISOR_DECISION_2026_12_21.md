# Original 64-model source-ablation: does calibration-first model selection help advisors?

**Source-backed, newly independently audited, research-only.** Original full [7-day official BTS + FAA + IEM TAF GitHub run #50779070366](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366), [original immutable aggregate artifact #17428552401](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366/artifacts/17428552401). All models were actually fit in that run: 4 methods × 4 source options × 2 independent targets × 2 horizon proxies. **No model newly trained** in this statistical audit.

**Original official BTS April 2026 SHA256:** 71b1ac148bb7a344161b5eeb846aa662fae8d986b37025f8d8d92383b8c13ee7  **Private source/label join SHA256 (runner-only data):** 7f68bc193e1ade5f71190a4eb8b402322d1b6f5db997c1e4beddeece64f3f57a.

Source raw April 2026 rows read: **597,919**; seven-day ATL/ORD/STL original flights: **14,764**. Training first four days, calibration April 5, already-seen April 6–7 assessment. T−2 and T−6 are retrospective forecast-issue *proxies*, not authentic received flight-status snapshots.

## Precommitted Brier-selected candidates versus actual advisor usefulness

The model in each row was selected exclusively using April 5 **validation Brier**, not evaluation results. On April 6–7, we inspect *both* probability accuracy and the operational question: how many actual disruptions appear within 10% of flights an advisor can review each day?

| Target | Horizon | Validation-chosen model | Test events | Raw Brier | Calibrated Brier | ROC AUC | Avg precision | 10% reviewed | Hits | False reviews | Random expected hits |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| cancel | T−2h | EXTRA_TREES / FAA_TAF | 52 | 0.01218 | 0.01213 | 0.691 | 0.0232 | 428 | 5 | 423 | 5.22 |
| material | T−2h | EXTRA_TREES / FAA_TAF | 256 | 0.05904 | 0.05720 | 0.523 | 0.0685 | 428 | 41 | 387 | 25.68 |
| cancel | T−6h | LGBM_REGULARIZED / FAA_TAF | 52 | 0.01211 | 0.01221 | 0.287 | 0.0107 | 428 | 0 | 428 | 5.22 |
| material | T−6h | LGBM_REGULARIZED / FAA_TAF | 256 | 0.06111 | 0.05681 | 0.481 | 0.0564 | 428 | 21 | 407 | 25.68 |

**Why this matters:** Brier can look excellent on rare cancellations simply because most flights do not cancel. In the validation-selected **T−6 cancellation** candidate, 0 of 52 actual cancellations appeared in 428 top-10% advisor review slots, versus 5.22 expected captures from uniform random review. Selection based on Brier alone does not guarantee useful rare-event ranking.

## Source-family validation-only sensitivity (no cherry-picked test winner)

| Target | Horizon | Source feature subset | Algorithm selected on April 5 | April 6–7 raw Brier | Events caught in 10% daily review | Known false reviews |
|---|---|---|---|---:|---:|---:|
| cancel | T−2h | STATIC | EXTRA_TREES | 0.01265 | 4 | 424 |
| cancel | T−2h | FAA_ONLY | LGBM_REGULARIZED | 0.01209 | 2 | 426 |
| cancel | T−2h | TAF_ONLY | LGBM_REGULARIZED | 0.01233 | 1 | 427 |
| cancel | T−2h | FAA_TAF | EXTRA_TREES | 0.01218 | 5 | 423 |
| material | T−2h | STATIC | LGBM_REGULARIZED | 0.05942 | 21 | 407 |
| material | T−2h | FAA_ONLY | EXTRA_TREES | 0.05956 | 37 | 391 |
| material | T−2h | TAF_ONLY | EXTRA_TREES | 0.07682 | 21 | 407 |
| material | T−2h | FAA_TAF | EXTRA_TREES | 0.05904 | 41 | 387 |
| cancel | T−6h | STATIC | EXTRA_TREES | 0.01265 | 4 | 424 |
| cancel | T−6h | FAA_ONLY | LGBM_REGULARIZED | 0.01214 | 0 | 428 |
| cancel | T−6h | TAF_ONLY | EXTRA_TREES | 0.02069 | 6 | 422 |
| cancel | T−6h | FAA_TAF | LGBM_REGULARIZED | 0.01211 | 0 | 428 |
| material | T−6h | STATIC | LGBM_REGULARIZED | 0.05942 | 21 | 407 |
| material | T−6h | FAA_ONLY | LGBM_REGULARIZED | 0.06305 | 17 | 411 |
| material | T−6h | TAF_ONLY | LGBM_REGULARIZED | 0.05909 | 19 | 409 |
| material | T−6h | FAA_TAF | LGBM_REGULARIZED | 0.06111 | 21 | 407 |

## Model-selection objective and hindsight traps

| Target | Horizon | Brier-selected test Brier − train constant | Brier gap to post-hoc best of 16 | Validation-selected captures | Hindsight maximum captures (not eligible for selection) |
|---|---|---:|---:|---:|---:|
| cancel | T−2h | -0.003461 | +0.000089 | 5 | 5 |
| material | T−2h | -0.012367 | +0.000627 | 41 | 41 |
| cancel | T−6h | -0.003532 | +0.000000 | 0 | 6 |
| material | T−6h | -0.010297 | +0.002015 | 21 | 47 |

The rightmost column is **not** a fair alternative. Choosing the best April 6–7 observed advisor hits would tune directly on exposed outcomes. The discrepancy quantifies how a calibration-first objective and rare-event operational usefulness can diverge. There are no per-flight scores in the artifact, so **no paired confidence intervals can be computed honestly**; no independent source receiver, novel holdout, permitted TravelPlex policy or real advisor action was evaluated.

## Experiment design and interpretation

- Original algorithms: regularized logistic, class-balanced logistic, regularized LightGBM, ExtraTrees. Source subsets: static published schedule, FAA only, issued TAF only, FAA+TAF; a model uses missing-value indicator flags, without proof that the underlying source was actually available to Travnr at historical prediction time.
- Four chronological training days (April 1–4), only one calibration day (April 5), and two historically exposed evaluation days (April 6–7). Outcomes: cancellation and cancellation-or-departure-60+. Same flight appears at both T−2/T−6, not independent samples.
- Review slots use ceil(5%, 10%, 20% of **all scheduled flights per day**, even if an outcome is unknown); known events caught, false reviews and unknown reviews reconcile to exactly the original slots. We do not substitute review capacity on only labeled/scored flights.
- The source artifact contains no traveler/PNR details and no row-level flight status or new model weights. This audit never re-downloads original 597,919 BTS rows, consumes paid source calls, unseals later data or selects model weights for customer service.
- **Actionable next scientific experiment:** predeclare ranking-aware advisor utility and confidence intervals from training/calibration only, obtain a genuinely fresh date-separated original source cohort with actual as-of issue/receive/durable schedules, then assess frozen T−2 and T−6 rankings and complete customer workflow under real airline authorization.
