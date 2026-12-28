# Travnr pilot — current model inventory and research evidence

**Inspection:** Dec 28, 2026, Pacific. Exact source parent: `9eb2d82d70834e06842c2452c756a97f5fab4755`. This is a rolling evidence snapshot, not a fifth governing plan. [Execution plan](../governance/COMBINED_PRODUCT/EXECUTION_PLAN.md) · [Product direction](../governance/COMBINED_PRODUCT/PRODUCT_DIRECTION.md) · [ML methods](../governance/ML_SCIENCE/ML_METHODS.md) · [Data/evaluation](../governance/ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md).

## 1. How many models do we have?

| Count | Actual meaning |
|---|---|
| 31 combined stored weight files | Exact current Git tree census: V1 13, V2 9, V3 9 |
| 28 unique combined weight blobs | Exact distinct Git SHA count; 3 V3 T24 copies of V2 |
| 30 LightGBM files + 1 HistGradientBoosting file | Manifest entry count among 31; 27 unique LightGBM blobs + 1 HGB |
| 9 official V3.1 output heads | Three targets × three horizons; V3.1 is an inference policy, no additional trained weights |
| 2 registered BTS historical static releases | Registry references to CI artifacts, not additional combined files |
| 1 registered sparse logistic challenger | Research-only artifact reference, legacy Dep15 target |
| 44 recent completed native research fits | Five independently recorded recent studies below; includes baseline refits, not 44 new architectures |
| 260 cumulative reported research fits | Prior historical running tally 240 + later verified 8 + 12; **not independently deduplicated lifetime total**. Do not add 28 weights or calibrators to it. |
| 0 independently accepted commercial models | Official shadow remains research/operational feasibility only; no customer promotion |
| 4 E07 intended new native fits | Implementation added now, 0 confirmed at authoring; separate from completed counts |

[Combined V1](../models/combined/v1/manifest.json), [V2](../models/combined/v2/manifest.json), [V3](../models/combined/v3/manifest.json), [official shadow release](../governance/PILOT_OFFICIAL_SHADOW_RELEASE.json), [static registry](../models/REGISTRY.json), [candidate registry](../models/CANDIDATE_REGISTRY.json), [fixed Dec 27 baseline](../governance/PILOT_MODEL_EVIDENCE_BASELINE_2026_12_27.md).

## 2. Combined model family and purpose

| Version | T24 | T6 | T120 | Goal/status |
|---|---|---|---|---|
| V1 | 7 files, three ensembles (DOT: HGB + 2 LGBM; cancel/M60: 2 LGBM each) | 3 LGBM | 3 LGBM | Preserved historical benchmark |
| V2 | 3 LGBM | 3 LGBM | 3 LGBM | Original combined source-rich research |
| V3 | 3 exact V2 copies | 3 LGBM | 3 LGBM | Adds inbound context for shorter horizons; preserve original artifact |
| V3.1 | same V3 T24 | same V3 T6 | same V3 T120 | Official shadow inference policy, FAA plan quarantine/median handling; not new training |

All versions expose DOT, cancellation and Material60 separately at 24h/6h/2h. DOT = arrival ≥15m late, cancelled or diverted. Cancel = cancellation; Material60 = cancelled or departed ≥60m late. T90 independent head not verified. Manifest training Oct25–Aug26, isotonic Sep26; original per-head fit rows and elapsed training time not fully verified. Apr/Jun grades are historical exposed and cannot qualify final weights. Official policy `travnr-combined-v3.1-faa-plan`, artifact set SHA 49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693, review key and promotion evidence null. Actual runtime/qualified receipt/independent prospective outcome not established.

## 3. Other trained families and what they aim to improve

| Family or experiment | Intended use | Evidence/limits |
|---|---|---|
| Node feature-hashed logistic static BTS | Cheap historical Dep15 prior and research preview | Two registered versions: 5-month AUC .685357/Brier .169482, 34-month .640245/.179467, distinct populations; not live. |
| Sparse logistic challenger | Legacy Dep15 static alternative | 704,018 train, 90,629 comparison, run 50300751124; no promotion |
| LightGBM/CatBoost/XGBoost/HGB | Target-specific cancellation, material and operated severity research, matched feature/algorithm comparisons | Actual historical CI in [ledger](../governance/ML_CI_EVIDENCE.md); different targets and cohorts not comparable to combined DOT headlines |
| Weather + FAA rich source models | Improve earlier useful risk from original archive proxies | 45/57/63/69/76 feature variants on six hubs; exact paired metrics in fixed baseline. No historical receipt claim. |
| Weather-only and source specialists | Robust prediction when FAA/other sources absent | Matched simulated outage results support further study, not official router |
| Joint/conditional/coherent models, fixed ensembles | Respect nested probabilities and useful ranking, reduce correlated error | Separate base fits and calibration/combination; no promotion from exposed data |
| Operated severity / quantile candidates | Conditional delay distribution, not cancel-as-zero | Historical research only; exact target and support required |
| Advanced TabM/RealMLP/TabPFN/TabICL, graph/sequence, distillation | Optional justified improvement | No claim these are current approved weights; use bounded comparable study if useful |

## 4. Recent verified study census — actual full fits

| GitHub run | Fits | Aim |
|---|---:|---|
| [52051364243](https://github.com/HKcode22/ReplitTranvr/actions/runs/52051364243) | 8 | Correlated source outage robustness |
| [52107828974](https://github.com/HKcode22/ReplitTranvr/actions/runs/52107828974) | 8 | Source-conditioned calibration and specialists |
| [52109338120](https://github.com/HKcode22/ReplitTranvr/actions/runs/52109338120) | 8 | FAA/weather full vs weather-only |
| [52115394913](https://github.com/HKcode22/ReplitTranvr/actions/runs/52115394913) | 8 | Matched LightGBM/CatBoost full/weather fallback |
| [52217491438](https://github.com/HKcode22/ReplitTranvr/actions/runs/52217491438) | 12 | Native BTS static learning curves: six configurations × two targets |
| **Total** | **44** | Actual recent fit receipts, not distinct architecture count |

Latest 12-fit study: 39 source months, 22,599,721 physical rows inspected; max 3,000,000 cancel and 2,999,993 M60 actual fit rows, 100k calibration schedules and 200k exposed dev schedules, nine static features. E01 included April 2024 despite earlier sealed declaration; affected fit family held for independent selection/promotion. Preserve results and reconcile exact role scope. No additional protected label access.

| E01 static sample | Cancellation AUC / Brier / captures | Material60 AUC / Brier / captures |
|---|---|---|
| 100k | .575561 / .025463 / 699 | .598294 / .093902 / 3191 |
| 500k | .607081 / .025286 / 911 | .629261 / .093061 / 3745 |
| 1M | .634653 / .025193 / 1011 | .638939 / .092845 / 3942 |
| 3M | .644751 / .025156 / 1154 | .649038 / .092613 / 4197 |
| 2025-only 1M | .640272 / .025192 / 1085 | .637961 / .092696 / 4043 |
| 2023–25 1M | .551835 / .025669 / 1002 | .636756 / .092787 / 3915 |

Daily 10% review, same exposed roster, not independent model selection. M60 ECE .002057 at 100k vs .021310 at 3M. Ranking improvement alone insufficient. Latest weather-only fallback caught 227/1023 vs FAA masked 176/847 at same 5215 slots (separate six-hub study); full weather aggregate Brier improvements did not universally improve captures. [Earlier complete baseline](../governance/PILOT_MODEL_EVIDENCE_BASELINE_2026_12_27.md) has exact matched scope and intervals. [Scale checkpoint](2026-12-28/2026-12-28T04-13-15-000Z-a0a475233350.md).

## 5. Current next fit and model improvement

E07 newly implemented [trainer](../scripts/pilot_2025_calibration_study.py), [workflow](../.github/workflows/pilot-2025-calibration-study.yml). 12 allowed fit months 2025, Jan26 calibration, Feb–Mar26 exposed comparison. Four intended full LightGBM fits (weights 1,3 × cancel/M60), 1M scheduled training rows, compare five maps; early Jan fit/late Jan select by Brier/full Jan refit, dev diagnostic only. No protected month, paid data or promotion. Actual fit count remains 0 pending exact run.

Next E04 eligible full-2025 richer FAA/weather/source matrix, E05 fallback and E09 paired errors, E11 original combined qualification; E12 real advisor workflow and independent acceptance concurrently. Customer state LIVE_CUSTOMER_HOLD. Keep current inventory updated only from actual verified run/job/artifact and exact source commits. Full lifetime dedup remains a separate evidence task; no invented count. Last exact parent offline 1010/1010, 622 checkpoints, all five workflows green; successor CI pending.
