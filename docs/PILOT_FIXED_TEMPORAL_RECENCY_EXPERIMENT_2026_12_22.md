# Fixed temporal recency weighting — December 22, 2026 (Pacific)

The preceding dropout result is now independently verified: [audit #51241470706](https://github.com/HKcode22/ReplitTranvr/actions/runs/51241470706) SUCCESS job 158278705929, all 16 original pairs and six tamper regressions passed, aggregate artifact #17624511259. [Offline #51241469547](https://github.com/HKcode22/ReplitTranvr/actions/runs/51241469547) SUCCESS for exact parent 6668d2027ecb607acd2516751d66d8055c65a354. Do not promote the four dropout candidates.

## Why this experiment

The narrow seven-day FAA/TAF study had a large disruption-prevalence shift and negative ranking results. A stronger question on the established larger historical BTS source is whether using newer flights more heavily can help the fixed model adapt without discarding entire earlier seasons. This is a separate *schedule-based historical* experiment, not a claim that original FAA/TAF receipt timing or a real T-minus forecast is qualified.

| Split | Original calendar | Prior observed sample size |
|---|---|---:|
| Frozen outcome-history reference | Jan–Mar 2024 | 285,714 schedules |
| Fit | Jan–Dec 2025 | 1,142,856 schedules |
| Intercept calibration | Jan–Mar 2026 | 285,714 schedules |
| Exposed comparison | Apr–Jun 2026 | 285,714 schedules |

These are prior actual denominators, checked again in the new run. All rows are selected by the existing source-first equal-month capped reservoir; not population proportional and not the entire US population. The 23 input columns are the same 9 static schedule categories plus 14 strictly older frozen reference history fields. No original protected April 2024 or July–October 2026 outcomes are read. The prior independent source study's negative results are preserved.

## Fixed policies

For each unique known-label training flight with age d days measured from Dec 31, 2025: uniform weight 1, or weight 2^(-d/90), or 2^(-d/180); normalize each set to mean one. Identical LightGBM hyperparameters and training rows, no resampling or tuning. Effective sample size is (sum of weights)^2 / sum of squared weights; recency weighting reduces effective evidence even if the physical row count stays identical. It can hurt rare cancellation and seasonal learning. Both shorter windows and full-year uniform are always reported. No automatic candidate promotion.

Metrics include raw/calibrated Brier, AUC, AP, log loss, ECE and calibration intercept on strictly separated Jan–Mar; monthly April/May/June metrics; fixed 5/10/20% all-scheduled daily advisor review with unknown labels consuming real slots; missed, false and known catches; paired-day Brier uncertainty; frozen training prevalence and 2024 route-rate baseline. The evaluation has already been exposed, so no fresh or prospective claim. No per-flight inputs/labels/weights uploaded by new workflow.

[Code](../scripts/pilot_fixed_recency_experiment.py) · [Tests](../scripts/test_pilot_fixed_recency_experiment.py) · [Actual source CI workflow](../.github/workflows/pilot-fixed-recency.yml).

## Status

New fit CI pending. No improvement numbers are claimed until actual source run completes. Separate lawful original airline schedule, dynamic source receipt, independent later outcome and partner acceptance still needed.
