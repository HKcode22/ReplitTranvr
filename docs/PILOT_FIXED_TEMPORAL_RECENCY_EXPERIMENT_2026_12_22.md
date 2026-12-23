# Fixed temporal recency weighting — December 22, 2026 (Pacific)

## Independently audited recency research completed — December 22 Pacific

[Original successful source run #51249341377](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377) (source SHA `996716d519f302f931dc5d0c680917373fefc28b`) produced genuine six-fit original BTS aggregate [artifact #17629392163](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377/artifacts/17629392163). Downloaded ZIP SHA256 `859f560c20af07cf21502d3dbaa8c72339b2872815afdb029a7ff58212ff6eef`; report JSON `d0b0b2cdf554a04c6ec943b83f8f7ec07f165ccd561afae960344d9813c39243`; label-census JSON `464074bc554cc29fe9d0f25392df5d42a15f498c40e8afc6798b057d1e7614a8`. Pinned SHA, independent census and all comparisons passed source-free audit on downloaded source artifact; four local adversarial tests passed.

- Same 23 retrospective schedule/history features and 21 source months. Cancellation trained on 1,142,856 known flights/16,931 events, 285,714 Q1 calibration, 285,714 exposed Q2 comparison. Material60 trained 1,142,855 known flights/106,517 events, 285,713 calibration and 285,713 exposed comparison; one unknown excluded in each material60 split.
- At matched all-scheduled daily 10% capacity, 28,608 review slots: cancellation known event catches UNIFORM 1,126; 90-day 1,026; 180-day 1,057. Material60 UNIFORM 5,350; 90-day 5,296; 180-day 5,349. Every weighted alternative catches fewer events, despite some very small calibrated Brier improvements. All weighted AUC/AP deteriorated against UNIFORM.
- Q1 2026 intercept calibration **worsened Q2 calibration** against raw fitted predictions. Higher Q1 event prevalence than exposed Q2 is directly observed; the cause is not independently proven. Do not select raw-vs-calibrated based on exposed Q2.
- **Decision:** archive this fixed-recency direction as mixed/negative. Stop repeated hyperparameter/half-life tuning on exposed Q2; redirect toward legitimate T−2 airline schedule, verified aircraft/status availability, improved operational feature coverage, truly fresh fixed evaluation and validation-only calibration policy. No model promotion, customerReady=false.

[Detailed verified comparison](../docs/PILOT_FIXED_RECENCY_VERIFIED_RESULTS_2026_12_22.md). The current commit adds an independent offline auditor and four tamper regressions; its CI is pending at the time of authoring. Previous exact-head [offline #51252586927](https://github.com/HKcode22/ReplitTranvr/actions/runs/51252586927) 520/0 and [team synthetic #51252586932](https://github.com/HKcode22/ReplitTranvr/actions/runs/51252586932) 71/0 both passed.

## Six real recency fits completed; postfit census failed (December 22 Pacific)

[Original source CI #51242130269](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242130269), triggering SHA `ce39d147e542378e5c327b4b3d7f9393efec0f01`, job 158280868729: source acquisition and all six fits SUCCESS; postfit verification FAILURE at line 10 (`knownRows.train == 1142856`); aggregate upload skipped, no artifact. The 1,142,856 is the schedule count, not a guaranteed known-label count for every head. Existing label contract explicitly excludes unknown cancellations/operated delays. The precise per-head unknown count is not recoverable from that failed report; do not guess.

| Head | Weight | Logged calibrated Brier | Logged AUC | Fit seconds |
|---|---|---:|---:|---:|
| Cancellation | Uniform | .01145284 | .73999119 | 14.4511 |
| Cancellation | 90d | .01148510 | .73148255 | 17.5833 |
| Cancellation | 180d | .01143455 | .73643246 | 17.4295 |
| Material60 | Uniform | .07950909 | .68398707 | 14.9018 |
| Material60 | 90d | .07937411 | .68157882 | 16.9982 |
| Material60 | 180d | .07939009 | .68320174 | 17.2727 |

Logged results only, not independently verified artifact results; 98.6366 seconds total measured fitting; all weighted variants lower AUC; slight Brier improvement for 3/4 weighted variants, one worse. No AP/ECE/capture or uncertainty claims without artifact. No promotion, no new tuning on exposed 2026Q2. Repair adds independent CSV label/event census for all approved months/splits and fit/calibration/comparison metric reconciliation; preserves exact schedule cap, existing source/chronology checks, unknown outcomes and failure-only aggregate evidence. Two new source-free test methods (including tampering cases); exact new CI pending. A single unchanged-protocol rerun is justified to recover missing aggregate evidence, not a new optimization.

Exact parent offline [#51242948064](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242948064) SUCCESS; combined team synthetic [#51242948015](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242948015) SUCCESS. No new pilot-targeted PRs found in latest search; no teammate source/weights altered. CustomerReady remains false; Stage A synthetic only, authentic operational/aircraft assignment receipts and independent outcomes still missing. 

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
