# Fixed six-head four-season CatBoost — honest May/June 2024 transfer

**Real official BTS test:** [GitHub Actions 50483712377 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377) on exact scientific code `b0b08bdf0086679ed4dad8e4a71ab2ba0e1b9765`. [Authentic machine-readable source, six-head metrics and review artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377/artifacts/17308460469). [Fast original input/code regression 50483712381 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712381) and [CI/source-trace verifier 50483712359 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712359).

**Scientific scope: REAL historical source, source-matched frozen weights, but NOT a pristine independent test or customer-ready T−6 forecast.** The original 2023-season CatBoost was fitted without 2024 May/June labels, but May/June records were already part of earlier broader Travnr 34-month research. Original 2024 April 31,001 protected cohort remains SEALED.

## How and why this experiment was performed

The expanded model from [source-backed six-head training 50482298739](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739) fit February/May/August/November 2023 + January 2024 (100k older sampled records), using the **same nine retrospective schedule features**, fixed CatBoost 240-tree depth-6 hyperparameters and February 2024-only intercept calibration. Its [March development results](BTS_2023_FOUR_SEASON_CATBOOST_MATCHED_MARCH.md) improved against the original Jan-only CatBoost but still slightly failed the *new training-population constant* for material risk.

For a genuinely comparable *later-calendar* diagnostic, this new benchmark separately downloaded **official May and June 2024 BTS data**, reproduced the identical **120,000 flight-identity schedule cohort** used in the original frozen [50479474224](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224) transfer, verified exact source SHA/cleaning/known-label denominators, reloaded every **original and seasonal fitted CBM file**, checked all twelve SHA identities, reapplied the independently saved February intercept of each model and scored the six outcome heads on **exact same flight records**. Original May/June six-head Brier scores and Jan-only constant scores were checked against their prior authentic report, refusing mismatches.

No training or recalibration occurs in this transfer. Nothing is written to production database. The 2024 April originally protected outcomes are not used for fitting, scoring, selection or statistics.

## Actual six-head May–June 2024 error results

The source supplies 1,220,875 valid May/June scheduled-flight identities; the controlled outcome-blind reservoir selects **120,000**. Cancellation/direct material each have 120,000 eligible labels; operated-severity heads each have **118,375** known applicable labels. Brier lower is better; AUC/AP higher is better.

| Outcome | Jan-only CatBoost Brier | Four-2023-season CatBoost Brier | Jan original train-only constant | Jan-only → 2023-season AUC | Jan-only → 2023-season AP |
|---|---:|---:|---:|---:|---:|
| Cancellation | .013573 | **.013421** | .013918 | .5078 → .4956 | .01321 → .01473 |
| Operated ≥15 min | .188010 | **.185084** | .189083 | .6618 → .6761 | .3827 → .3945 |
| Operated ≥30 min | .143681 | **.140760** | .142628 | .6426 → .6605 | .2585 → .2760 |
| Operated ≥60 min | .088114 | **.086551** | .086982 | .6103 → .6407 | .1379 → .1564 |
| Operated ≥120 min | .038297 | **.038171** | **.038061** | .5941 → .5819 | .05400 → .05304 |
| **Material: cancellation OR operated ≥60** | **.099199** | **.098238** | **.096651** | **.5794 → .6000** | **.1310 → .1556** |

**All six seasonal models reduce Brier relative to the original fitted Jan-only models on the very same 2024 May/June flights.** For material, candidate-minus-original Brier change **−.000961**, descriptive 320-resample 61-service-date 95% interval **[−.001577,−.000462]**. This is a retrospective matched-prediction difference, *not prospective deployment-grade confidence*. The material model has a higher AUC and AP (unlike the earlier March AUC which remained flat), but its Brier **.098238 still fails** the original January training-prevalence constant **.096651** on these same later dates.

Other limitations remain measurable: cancellation AUC **falls below random at .4956**, operated ≥120 Brier is also worse than the constant, and May/June direct material ECE remains ~**.05305** (previous ~.05533), too large to present percentages as calibrated real-time forecasts without additional independent checks. Material May Brier **.101888**, June **.094565**, reflecting changing data composition/prevalence and hence drift.

## Fixed 5% / 10% / 20% per-service-day advisor queue

These all use identical **120,000 May/June material-eligible schedules** and **12,995 actual material outcomes**, without selecting a favorable review capacity after seeing the data.

| Daily reviewer capacity | Reviews | Original CatBoost detected | Four-season CatBoost detected | Seasonal material recall | Seasonal false reviews | Expected from uniform random daily review |
|---|---:|---:|---:|---:|---:|---:|
| 5% | 6,027 | 779 | **1,204** | 9.27% | 4,823 | 652.75 |
| 10% | 12,027 | 1,663 | **2,220** | **17.08%** | **9,807** | 1,302.46 |
| 20% | 24,027 | 3,517 | **4,114** | 31.66% | 19,913 | 2,601.90 |

At 10% service-day capacity the expanded historical model captures **557 more events** (1,663→2,220), ~**1.70× random expected capture**. Nevertheless **10,775 of 12,995 real material disruptions are missed**, with 9,807 review flags not associated with a material event. Uniform random expectation is *not* a competitor's actual production alerts, nor a measured reduction in agency labor, stranding or cost.

## Why some CI failed — and what fixed it

An initial code run [50483382060 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483382060) correctly read source data but its **24 MiB CBM-size check rejected a legitimate 27,739,208-byte seasonal cancellation model**, before evaluation. A preflight follow-up [50483415404 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483415404) introduced a literal `\\n` in the Python function declaration; another [50483562233 — FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483562233) introduced literal `\\n` escapes in the Python test declaration. These were **engineering bugs, not negative scientific results**. I fixed the scorer to verify exact model SHA under a bounded 40 MiB allowance and repaired Python syntax, then added **all new research AND Python test scripts to universal fast offline compilation CI**. [The final 50483712377](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377) completed the entire authentic source-backed six-head benchmark successfully; the archived failed conclusions remain permanently identified as failures.

## Admission decision and next engineering requirement

**Research training, source cleaning, original-replay SHA parity, six-model fit and same-cohort historical temporal comparison: ENGINEERING VERIFIED. New customer prediction model: NOT RELEASED.** More historical seasons improved observable March and May/June losses, but material probabilities still lose to a very simple Jan-only constant and the ranking/recall workload remains inadequate for operational alert claims. 2023/2024 BTS final schedules do not establish actual as-of T−24/T−6/T−90 feature issue times; May/June have been used in past 34-month studies and are NOT a pristine future test. All rights/consent, actual operating-leg source clocks, approved airline waivers/ticket rules, measured advisor behavior and live app deployment remain outside this successful source CI.

[Complete original run, code SHA and research history index](../governance/ML_CI_EVIDENCE.md); [six-ML-model trained artifact archive](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739/artifacts/17307916905). GitHub Actions artifacts have limited 30-day retention and are NOT a production model registry.
