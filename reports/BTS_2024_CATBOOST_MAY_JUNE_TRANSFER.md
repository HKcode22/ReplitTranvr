# Frozen six-head CatBoost — official BTS May–June 2024 temporal transfer

**Real source-backed experiment:** [GitHub Actions run 50479474224 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224), exact experimental code `1a3c49ddb57cd4a9e129ee78f9265efa969eda8c`; [machine-readable outcome and source audit artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224/artifacts/17307025133). Both downloads, data cleaning, individual model SHA verification, six complete probability evaluations, per-head exclusions, monthly/carrier breakdowns and fixed review capacity checks completed. **This is historical, not live or prospective.**

## Frozen model and data contract

- **No refit, feature selection or recalibration** after March: the six genuine CatBoost models from [run 50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604) retain the same Jan 2024 fitted trees, Feb 2024 intercept shifts, nine retrospective schedule fields and original SHA256-bound weights.
- **May and June 2024 official BTS**: 609,743 and 611,132 records, **1,220,875 total** valid schedule/identity rows; outcome-independent reservoir selection capped at **120,000**. The same JavaScript loader and separate cancellation/operated/material label definitions were reused. **Three extreme numeric operated delays** were flagged in the unsampled source QA (one May, two June), not fabricated as on-time/late outcomes.
- **April 2024 is still sealed** and was neither downloaded nor evaluated in this transfer. May/June are later than Jan/Feb/March for this fixed candidate, **but NOT pristine across the overall project** because they appeared in prior 34-month historical experiments. This is a *post-development temporal transfer diagnostic*, not a globally independent final test.
- Cancellation and direct-material outcomes were observed for the 120,000 sampled schedules; operated thresholds were eligible for **118,375** after excluding canceled/unknown operated-delay cases. Fixed reviewer-budget denominator is the **120,000 direct-material-eligible services**.

## Actual transfer results — new dates, no changes to fitted weights

All model scores incorporate the separate **February-only intercept shifts**; CBM weights by themselves are not calibrated. Lower Brier is better; higher AUC/AP is better. The constant predicts the actual **January training-head prevalence** on the identical eligible May/June rows.

| Target | May–Jun eligible | CatBoost Brier | Jan-only constant Brier | CatBoost ROC AUC | CatBoost AP | CatBoost ECE | Brier vs constant |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Cancellation | 120,000 | **0.013573** | 0.013918 | 0.5078 | 0.0132 | 0.00732 | Slightly better |
| Operated ≥15 min | 118,375 | **0.188010** | 0.189083 | 0.6618 | 0.3827 | 0.09809 | Slightly better |
| Operated ≥30 min | 118,375 | 0.143681 | **0.142628** | 0.6426 | 0.2585 | 0.07638 | Worse |
| Operated ≥60 min | 118,375 | 0.088114 | **0.086982** | 0.6103 | 0.1379 | 0.04878 | Worse |
| Operated ≥120 min | 118,375 | 0.038297 | **0.038061** | 0.5941 | 0.0540 | 0.02031 | Worse |
| **Material: cancellation OR operated departure delay ≥60** | **120,000** | **0.099199** | **0.096651** | **0.5794** | **0.1310** | **0.05533** | **Worse** |

Only **two of six** frozen CatBoost heads beat their January-only constant on these later months. Crucially the material model's May/June **Brier difference CatBoost minus constant is +0.002548**, meaning **higher error**. The predeclared 320-resample **61-service-date clustered bootstrap** interval for that paired Brier difference is approximately **[+0.001491, +0.003872]**, entirely above zero (a retrospective descriptive interval, not a prospective confidence guarantee). May's material Brier was **0.102914**, June's **0.095461**: performance varied substantially across calendar months.

The 2024 March material CatBoost Brier was 0.073180 on a different event prevalence/cohort. It cannot be called better in isolation; the unchanged model performed worse than the matching train-only constant on both May and June combined, so temporal probability reliability is insufficient. The frozen model remains **NOT APPROVED** for customer alerts.

## Fixed 5/10/20% daily advisor-review ranking — same May/June observations

Exactly **12,995 material events** were observed in the 120,000 eligible schedules.

| Predeclared same-date review capacity | Reviews | Events captured | Recall | Precision | False reviews | Events missed | Expected captures from uniform random daily review |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5% | 6,027 | 779 | 5.99% | 12.93% | 5,248 | 12,216 | 652.75 |
| 10% | 12,027 | 1,663 | 12.80% | 13.83% | 10,364 | 11,332 | 1,302.46 |
| 20% | 24,027 | 3,517 | 27.06% | 14.64% | 20,510 | 9,478 | 2,601.90 |

The CatBoost ranker is above uniform random *expected* capture on these dates, but **10%-capacity recall is only 12.80%**, with **11,332 actual missed material events**. Random expectation is an analytical benchmark, **not a competing status product or a real travel advisor's action**. A slightly better AUC than March does not fix calibration, source issue timing, false review cost or consumer value.

## Sunday December 20 acceptance decision

**Engineering / source and model experiment: SUCCESS.  Research model promotion and actual traveler predictions: NO GO.** This negative temporal result is important evidence that a model chosen by March Brier cannot be presented as reliable during later months without stronger features and independent validation. No March/May/June re-tuning, no April unseal, no new paid feed, no production database and no public runtime switch occurred.

The already verified 34-month public BTS baseline and synthetic agency UI remain a viable **historical research prototype demonstration**, not a commercially qualified T−6 predictor. True future acceptance still requires source-issued cutoff receipts, representative new time-separated outcomes not repeatedly exposed across project research, target-quality/missingness evaluation, real partner-approved tickets/waivers and observed advisor outcome comparisons. **Keep F008, F009, F010, F012, F013, F014 and F017 open/blocked as documented in TIERS.**
