# Pilot model inventory and metric baseline — Dec 27 2026
**Inspected exact HEAD:** 54ec2bb0fa72f0d0c0cba6e6f6b6cfb2f8ff31da. **Purpose:** fixed evidence baseline for the eight-day execution charter. Actual historical result readback, not live certification.

## Inventory, status and counts
| Inventory | Count / evidence | Interpretation |
|---|---|---|
| Combined V1 | 13 weight files, 9 target/horizon heads | Historical ensembles incl HGB and LightGBM |
| Combined V2 | 9 weight files | Historical |
| Combined V3 | 9 weight files | Active shadow bundle, 3 exact V2 T24 copies |
| Unique combined weight blobs | 28 distinct Git blob SHAs among 31 .model.json.gz files | Exact tree census; not a count of all training runs |
| V3.1 | 9 active heads, no separate learned weights | Official shadow inference policy, FAA plan quarantine and median imputation; runtime deployment unverified |
| Registered BTS static | 2 releases | Historical preview, not dynamic T-minus |
| Candidate registry | 1 sparse logistic candidate release | Research only |
| Latest 3 completed research studies | 24 actual full fits (8 outage #52051364243, 8 source-conditioned #52107828974, 8 weather #52109338120) | Exact jobs successful and fit receipts; includes baseline refits, not 24 novel architectures |
| Cumulative reported research fits | 240 (216 previously reported in handoff + 24 newly read) | Provisional historical running count, NOT independently deduplicated lifetime count; older 4 calibrators separate and newer calibration counts not fully reconciled. Do not add 28 saved blobs to fit count. |
| Commercially accepted models | None verified | LIVE_CUSTOMER_HOLD |

Manifests [V1](../models/combined/v1/manifest.json), [V2](../models/combined/v2/manifest.json), [V3](../models/combined/v3/manifest.json), [official registry](PILOT_OFFICIAL_SHADOW_RELEASE.json), [static registry](../models/REGISTRY.json), [challenger registry](../models/CANDIDATE_REGISTRY.json). V3.1 bundle hash 49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693. No actual independent live AUC/Brier/AP established for any of the nine active heads; no separately fitted T90. Manifest training Oct25–Aug26 and isotonic Sep26; Apr/Jun grades concern earlier historical comparisons, final saved weights cannot treat them as unseen. No raw original full horizon tables in repo.

## Combined archived DOT grades (all flights, not tail-excluded)
| Month/horizon | N | V2 AUC | V3 AUC | V2 Brier | V3 Brier | V3 AP | V3 ECE | V3 top10 precision/recall |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Apr T2 | 597919 | .831062 | .840982 | .112090 | .108107 | .688415 | .003736 | .832402/.394601 |
| Apr T6 | 597919 | .754331 | .779292 | .139305 | .131683 | .547777 | .008171 | .659821/.312788 |
| Jun T2 | 607577 | .846541 | .855685 | .124510 | .120016 | .761437 | .006037 | .934823/.343358 |
| Jun T6 | 607577 | .778069 | .801444 | .155676 | .146682 | .646101 | .008141 | .793690/.291520 |
Original stored aggregate [April](../reports/combined-round2/sealed-v3-apr-jun-2026/grade_apr.json), [June](../reports/combined-round2/sealed-v3-apr-jun-2026/grade_jun_2m.json). DOT=arrival15+/cancel/divert, not departure60. These are archived team grade records read directly, not independent recomputation from original rows. Earlier Apr/Jun rolling-fit lineage and actual receipt qualification remain unverified; no inference of final artifact current accuracy. Top10 definition differs from daily budget below.

## Matched six-hub research, corrected source inputs
Train 104438 (Jan/Apr/Jul/Oct 2025), calibration 26126 (Jan 2026), exposed development 51878 (Feb–Mar 2026), 59 days, 5215 daily review slots, 1124 cancellation and 5584 Material60 events. Historical BTS and archived FAA/IEM data are proxies, not independent original receipt/schedule proof. All Q2 outcomes excluded from fitting/evaluation. None of the following directly measures V3.1.

| Study / candidate | Target | Brier | AUC | AP | ECE | Captures / 5215 |
|---|---|---:|---:|---:|---:|---:|
| Schedule 21 fixed mean | Cancel | .021304 | .582564 | .027830 | .004336 | 175 |
| Schedule 21 fixed mean | M60 | .094993 | .618251 | .154652 | .015142 | 924 |
| Corrected 57/69 slope | Cancel | .020162 | .801075 | .154850 | .017322 | 356 |
| Corrected 57/69 slope | M60 | .081376 | .737559 | .376566 | .016126 | 1364 |
| FAA schedule 45, isotonic | Cancel | .020443 | .754221 | .093299 | .006319 | 293 |
| FAA+origin weather 63 | Cancel | .020649 | .763119 | .104938 | .005379 | 267 |
| FAA+origin/peer weather 76 | Cancel | .020356 | .764640 | .114380 | .003898 | 267 |
| Weather-only fallback 52 | Cancel | .020995 | .671121 | .057217 | .003069 | 227 |
| FAA schedule 45, isotonic | M60 | .084472 | .710665 | .324431 | .010144 | 1302 |
| FAA+origin weather 63 | M60 | .083938 | .713634 | .330574 | .007818 | 1283 |
| FAA+origin/peer weather 76 | M60 | .083849 | .716280 | .334596 | .006356 | 1278 |
| Weather-only fallback 52 | M60 | .091573 | .661394 | .214164 | .008687 | 1023 |

Source: [schedule](../reports/PILOT_MATCHED_RESEARCH_PRODUCT_SCORECARD_2026_12_26.md), [corrected 57/69](../docs/PILOT_CORRECTED_57_69_8FIT_RESULTS.md), [latest weather exact job](https://github.com/HKcode22/ReplitTranvr/actions/runs/52109338120/job/161128435829), [artifact 17977276164](https://github.com/HKcode22/ReplitTranvr/actions/runs/52109338120/artifacts/17977276164) (metadata/log inspected, ZIP not independently downloaded this session). Same-roster cross-study numbers are context, not declared apples-to-apples direct promotion comparisons unless source and exact candidate identities match. Full weather lowers Brier but loses captures vs FAA schedule: -26 cancellation, -24 M60. Paired 95% day intervals for Brier difference [-.000599,.000499] and [-.002222,.000527] cross zero. Thus no universal uplift.

### Simulated all-FAA unavailable — actual matched latest results
| Model | Cancel Brier/AUC/AP/ECE | Cancel catches | M60 Brier/AUC/AP/ECE | M60 catches |
|---|---|---:|---|---:|
| FAA schedule, frozen calibration, FAA masked | .021365/.562459/.027311/.006658 | 176 | .095396/.588349/.140746/.010947 | 847 |
| Full weather, frozen calibration, FAA masked | .021376/.600942/.030054/.003689 | 175 | .094777/.617001/.157217/.014655 | 911 |
| Trained weather-only fallback | .020995/.671121/.057217/.003069 | 227 | .091573/.661394/.214164/.008687 | 1023 |

Fallback gains 51 cancel /176 M60 events at same budget vs masked FAA-only, paired Brier change -.000370 [-.000874,.000090] cancel and -.003823 [-.007822,-.000797] M60. Cancellation interval crosses zero. Useful hypothesis for source-specific fallback, not live or official V3.1 win. Actual outage prevalence unmeasured. Compare CatBoost on same 76/52 inputs, frozen and conditional calibration; no automatic router.

### Source-conditioned full vs specialist (run 52107828974, 8 actual fits)
| Target | Condition | Full global shift Brier / catches | Specialist isotonic Brier / catches |
|---|---|---|---|
| Cancel | origin missing | .021985 /171 | .021394 /176 |
| Cancel | peers missing | .020987 /280 | .020587 /312 |
| Cancel | all FAA missing | .021651 /167 | .021436 /178 |
| M60 | origin missing | .095979 /811 | .094635 /823 |
| M60 | peers missing | .084612 /1301 | .085480 /1271 |
| M60 | all FAA missing | .096670 /843 | .095034 /846 |
Train prevalence Brier .021211 cancel, .096062 M60. Some cancel regimes fail baseline despite improved ranking. No blanket specialist promotion. [Exact workflow](https://github.com/HKcode22/ReplitTranvr/actions/runs/52107828974). Earlier [correlated outage 8-fit](https://github.com/HKcode22/ReplitTranvr/actions/runs/52051364243) mixed M60, improved cancellation catches in all four masks, not universal probability improvement. [Prior detailed audit](../reports/PILOT_MAHID_1110_1114_TECHNICAL_REVIEW_2026_12_27.md).

## Registered historical static models (different composite target)
| Registry release | Validation rows | ROC AUC | Brier | Baseline Brier |
|---|---:|---:|---:|---:|
| 5-month 50009938787 | 23579 | .685357 | .169482 | .183259 |
| 34-month 50011607358 | 52778 | .640245 | .179467 | .185513 |
These are cancellation-or-departure15 retrospective models, not current cancel/M60/DOT heads or a ranking between datasets. Registry exact SHA and source dates above.

## Remaining facts / do not infer
No live prospective Brier/AUC, independent blind-month win, qualified full original feature supply, actual eight-day counts, actual GDS/mailbox commissioning or partner acceptance verified. Nine head weights plus source policy is not a released commercial product. Need actual per-target/horizon full outcome metrics and matched official weights with lawful original matrix; original training durations and sample counts not fully authenticated. 971/971 prior software regression, 604 checkpoints, five exact HEAD workflows green; software CI != accuracy. See [charter](PILOT_EIGHT_DAY_ML_EXECUTION_CHARTER.md) for actions.