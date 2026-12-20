# Travnr pilot ML scorecard — beginner guide and actual model evidence

**As of December 19, 2026 Pacific.** Branch: `pilot`. Historical US domestic research, not an operational forecast. This document is the readable entry point; [training map](ML_TRAINING_MAP.md) is the file/CI index, [model registry](../models/REGISTRY.json) contains the original registered hashes, and [research plan](../governance/PILOT_RESEARCH_PLAN.md) governs leakage and acceptance.

## 1. Executive summary: what is actually running?

One registered historical logistic-regression model powers the anonymous website. Two original historical composite artifacts are listed in the registry. Zero models are approved for live customer alerts. A registered research artifact is not a production release.

The current website uses [run 50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358), whose target is cancellation OR reported departure delay >=15 minutes. Its validation ROC AUC is **0.64025**, Brier **0.17947** versus constant **0.18551** (3.26% relative Brier reduction). This is modest historical discrimination, not 64% classification accuracy or validated T-minus performance.

The model processed 20,002,715 official BTS records, 34 monthly CSVs (Jan 2024–Oct 2026), 9,050,262,428 CSV bytes; capped sample 300,000 = 210,674 training + 52,778 validation + 36,548 reserved. Fit Jan 2024–Dec 2025, validation Jan–Jun 2026, reserved Jul–Oct 2026. Earlier work exposed some later dates, so the reserved partition is not pristine across the project. No current weather/aircraft/booking feed; training support not recorded for this older artifact.

Runtime: Replit `pilot-artifacts/runs/50011607358/model.json` and manifest, verified by scripts/start-demo.sh and scripts/verify-model.mjs; server/demo-server.mjs serves anonymous historical scores. `npm run demo:public` may correctly report PILOT_ALREADY_RUNNING. No PostgreSQL writes, no raw dataset in Git. Artifact retention is temporary; registry metadata is durable, binary/weights preservation beyond retention remains open.

## 2. How many models?

Count separately, rather than adding model targets, algorithm types, versions and training runs together.

| Scope | Count | What it means |
|---|---:|---|
| Models actually served by website | 1 | Original composite logistic research model |
| Registered original composite artifacts | 2 | Five-month and 34-month historical versions; includes served model |
| Outcome families in current research | 3 | Cancellation, conditional delay severity, direct material disruption |
| Binary classifier heads per complete research bundle | 6 | Cancellation, operated >=15/30/60/120 min, cancellation OR operated >=60 min |
| Fitted quantile regression outputs per Node research bundle | 3 | q10, q50, q90 of reported delay minutes conditional on flight operating |
| Latest nested size comparison | 12 binary fits + 6 quantile fits | Two bundles each with six heads and three quantile regressors; includes simple reference models separately |
| Verified CatBoost seasonal comparison | 12 fitted CBM files | Six January-only and six seasonally expanded CatBoost heads; separate experiment |
| Algorithm families investigated | Logistic regression, histogram gradient boosting, CatBoost, LightGBM, quantile regression | Algorithm families are not artifact counts; constant and empirical-rate baselines are comparators |

This is a scoped inventory, not an exhaustive lifetime count of all repeated fits, hyperparameter candidates, prior experiments or surviving files. The three quantiles are independent fitted weight vectors in the Node bundle, not three additional live services. The cancellation and operated-delay models are not mutually interchangeable. No missing outcome is treated as an on-time flight.

## 3. Latest real training: increasing January fit size

Owner completed the Replit experiment at code 678008ef6c8e15206e2cbd51923898c3a7989d39. Independently reproduced by [GitHub run 50565725611, job 156026108005 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50565725611) at code 3830544e1015d380056f8f0fa2b5c89c31f0dbfe. [Download both real models, reports and comparison](https://github.com/HKcode22/ReplitTranvr/actions/runs/50565725611/artifacts/17341680058) (temporary artifact, expires Jan 19, 2027). See owner-local /tmp/travnr-pilot-ml.V4NbQB/experiment if still present; not durable storage. Owner log and CI independently agree on fit counts, coverage and material metrics.

Official Jan–Apr 2024 BTS: 2,240,444 source rows. One 240,000 schedule-first sample; smaller fit is an identity-hash-selected subset of the expanded fit. All nontraining identities fixed. February independently fits only the binary intercept corrections; March is exposed development, not final test. April outcomes remain sealed. Quantile models fit January only.

| Partition | Smaller fit | Expanded fit |
|---|---:|---:|
| January fit | 30,000 | 58,523 |
| February calibration | 55,258 | 55,258 |
| March development | 63,667 | 63,667 |
| April sealed | 62,552 | 62,552 |

### Expanded fit: six actual classifier results

Brier and log loss lower is better; AUC and AP higher is better. AP should be compared with prevalence. All-member known-label metrics below are not coverage-qualified-only metrics. 63,667 for cancellation/material; 63,141 for operated heads.

| Head | Events | ROC AUC | AP | Log loss | Brier | Train constant Brier | Beat constant? |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cancellation | 526 | .49757 | .00786 | .05414 | .008380 | .009038 | Yes |
| Operated >=15 | 13,244 | .61806 | .27889 | .52042 | .166059 | .166250 | Yes |
| Operated >=30 | 8,790 | .59153 | .17735 | .42083 | .121907 | .120107 | No |
| Operated >=60 | 4,699 | .55615 | .08692 | .28142 | .070171 | .069023 | No |
| Operated >=120 | 1,874 | .52241 | .03168 | .14373 | .029132 | .028841 | No |
| Material cancel OR >=60 | 5,225 | .54170 | .09015 | .30459 | .077530 | .076802 | No |

Both bundles fail the existing all-six baseline gate; each beats its own train constant on 2/6 heads. Cancellation AUC is effectively chance despite lower Brier: matching a rare base rate is not the same as ranking cancellations.

### What increasing the training data changed

| Measure | Smaller | Expanded |
|---|---:|---:|
| All-six training support | 30,892 / 63,667 (48.52%) | 45,811 / 63,667 (71.95%) |
| Unsupported schedules | 32,775 | 17,856 |
| Material AUC | .52494 | .54170 |
| Material Brier | .077385 | .077530 |
| Own train constant Brier | .076714 | .076802 |
| Material log loss | .304639 | .304586 |
| 10% daily review: events captured | 698 / 5,225 | 705 / 5,225 |
| 10% daily review: false reviews | 5,681 | 5,674 |
| 10% daily review: missed events | 4,527 | 4,520 |

Coverage improved 23.43 percentage points, 14,919 additional supported schedules, not 71.95% accuracy. Probability quality did not consistently improve. At expanded 10% quota: 6,379 reviews, recall 13.49%, precision 11.05%; baseline rate ranking on the same expanded supported pool captured 497. Between the smaller/expanded model the supported pools differ, even though the overall scheduled denominator and daily quota match. This does not demonstrate superiority against FlightAware. At 5/20% daily quotas the expanded model captured 386/1,358 events, respectively.

### Delay minutes: quantile regression, not a classifier

On the same 63,141 known-operated March flights, with canceled flights excluded:

| Quantile | Expanded pinball loss (minutes) | Train-only empirical reference | Actual cumulative coverage |
|---|---:|---:|---:|
| q10 | 2.31672 | 2.31593 | 7.14% |
| q50 | 9.48349 | 9.45918 | 43.32% |
| q90 | 10.73990 | 10.92087 | 86.83% |

At q50 pinball = half absolute error, so expanded median MAE = **18.96697 minutes**, versus empirical reference **18.91836 minutes**, slightly worse. Smaller fit median MAE = 18.96044 minutes. RMSE in minutes cannot be reconstructed from these aggregate losses; it requires per-row squared residuals. The new audit adds explicit median MAE, RMSE, mean signed error and inclusive q10–q90 interval coverage/width for model and baseline; empirical values must be recorded from the new source CI before claiming them. 398 raw crossings occurred in the expanded model before sorting the three predicted quantiles. Quantile coverage mismatch remains; this is not a calibrated prediction interval or an actual gate-out time forecast.

## 4. Other real ML benchmarks (different experiments; do not rank across different cohorts)

- [One-million-record shared comparison](https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105): 704,018 fit, 83,307 calibration reserve, 90,629 development. CatBoost base composite Brier .163130 / AUC .705194. Rich schedule feature additions did not automatically help; frozen historical rates had small matched gains.
- [Seasonal CatBoost six-head report](../reports/BTS_2023_FOUR_SEASON_CATBOOST_MATCHED_MARCH.md): 31,917 March schedules, seasonal material Brier .072046 vs own constant .071983, AUC .54658; 413/2,492 material disruptions captured at 10% review. [CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739). All six improved against original CatBoost but material fails own constant.
- [May/June composition and calibration](../reports/BTS_2024_SEASONAL_PROBABILITY_COHERENCE.md): 120k historical observations, composed risk Brier .096462 vs .096651 constant; log loss .345214 vs .343357 and ECE .041902 vs .009321 constant. Mixed result, no release. [CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787).
- [Conditional quantile training](../reports/BTS_2024_OPERATED_QUANTILE_REGRESSION.md) and [other algorithm/CI links](ML_TRAINING_MAP.md).

## 5. Metric dictionary (what to look at first)

| Metric | Meaning | Desired direction |
|---|---|---|
| Brier | mean (probability - actual binary label)^2 | Lower; compare train-only baseline on identical rows |
| Log loss | penalizes wrong probabilities, especially confident wrong ones | Lower |
| ROC AUC | probability a random positive ranks above a random negative, ties half | Higher; .5 chance, 1 perfect |
| AP | average precision across recall levels, useful rare events | Higher; reference prevalence |
| Precision | actual events / flagged or reviewed cases | Higher at agreed workload |
| Recall | captured events / all known events including unsupported cases | Higher at agreed workload |
| Accuracy | fraction correctly classified at fixed threshold | Can mislead with rare cancellations; not sufficient |
| Calibration / ECE | agreement between probabilities and actual frequency / weighted bin mismatch | More reliable / lower ECE |
| Coverage | proportion meeting training support; report missingness | Higher with validated support, not weaker checks |
| MAE | mean absolute minute error for numeric delay predictions | Lower |
| RMSE | square root of mean squared minute error; larger misses matter more | Lower; not a percentage |
| Mean signed error | mean predicted minus actual minutes | Near zero, but opposing errors can cancel |
| Pinball | quantile-specific loss (q50 = half MAE) | Lower on same operated rows |
| Interval coverage and width | fraction within predicted q10–q90, and interval width | Near 80% with informative width; inclusive ties matter |

Binary probability RMSE is sqrt(Brier) and dimensionless, not delay-minute RMSE. For material expanded this is about .27844 vs constant .27713. Do not use R² or plain accuracy as the primary success measure for rare binary outcomes. F1 combines precision/recall at a specified threshold; useful only with stated workload/threshold and event prevalence.

## 6. Training versus calibration, validation and test

Training estimates weights from earlier rows. Calibration adjusts probabilities on separate later data. Development validation compares candidates and informs engineering; repeatedly inspected validation is not an untouched final test. Test means an independent reserved cohort used only after model and thresholds are frozen. None of the displayed results proves a live future prediction. Real issue-time schedules/weather/assigned aircraft must have qualified receipts; final BTS records cannot provide those by themselves.

## 7. Backend file map and how to inspect

- scripts/download_bts.py: official CSV downloads and manifest. server/ml/model.mjs: normalize, clean, date split and baseline logistic weights.
- server/ml/family-training.mjs and scripts/train-family-research.mjs: six-head fits, calibration, evaluation. server/ml/quantile-regression.mjs: delay-minute quantile regressors and error audit.
- scripts/compare-nested-fit.mjs: fixed member training-size comparison; server/ml/support-coverage.mjs: route/airport/carrier support. scripts/compare_rich_models.py, scripts/compare_models.py, scripts/separate_targets.py: Python challenger studies.
- models/REGISTRY.json and scripts/verify-model.mjs: registered original artifact checks. New research artifacts are not silently served.
- Replit: `npm test` tests code, not real model accuracy; `npm run preview:check` tests HTTP; `npm run sunday:check` tests synthetic demo and registered artifact. Actual model CI and downloadable files are linked above. Read the JSON reports for complete metrics.

## 8. Scientific and product decision

The baseline is a usable demonstration, not sufficiently validated for live alerts. The larger fit solves part of coverage, not material probability quality or rare cancellation ranking. Next: stronger training-only historical aggregate/seasonal features and matched non-linear candidates; calibrate independently, compare full-cohort probabilities and fixed workload, preserve negative results and uncertainty. Record fresh independent assessment, then actual permissioned prospective issue-time evaluation and paired advisor value. No model should be promoted solely because software CI passes or the website opens. Keep the current working demo stable. No main/UV022, paid data, PII, production DB or booking changes.

## Dataset size clarification and full visible run inventory
The 2,240,444 figure was raw Jan-Apr 2024 source records, not a 2m sample. The served 34-month run used a 300k sample; the 34-month challenger used a 1m sample (704,018 fitting). The 240k nested fit used 58,523 January fit rows. Different experiments, not inconsistent totals. No verified prior 2m sample is established in the reviewed reports. [Full GitHub run snapshot](ML_RUN_HISTORY.md) includes 314 observed branch run IDs, statuses, elapsed times and exact commits; distinguish training workflows from evaluations and tests. It does not count each model fit within a workflow or local executions.

**New actual regression evidence:** [50571437927](https://github.com/HKcode22/ReplitTranvr/actions/runs/50571437927), job 156044069997, passed with 31,647 operated March development observations (different cohort from 240k nested study). Learned median MAE **18.21753 min**, RMSE **56.88471 min**, mean signed error **-14.68491 min**; empirical comparator MAE 18.16842, RMSE 56.59483, bias -13.48734. Inclusive q10–q90 interval coverage 80.807% / width 45.081 min versus 83.556% / 59.118 min baseline. No fresh test or release.

**New predeclared 2m-scale priority study:** [workflow](../.github/workflows/pilot-large-priority.yml), cap 1,999,998 schedule-first sampled rows before sampled dedup, 21 months. Jan-Mar 2024 reference only (~285,714); Jan-Dec 2025 fitting (~1,142,856); Jan-Mar 2026 calibration (~285,714); Apr-Jun 2026 exposed comparison (~285,714). Counts are design caps, not results. Train four CatBoost models (cancellation/material, each with/without frozen historical rates) on identical per-target members, independent intercept calibration, constant/reference baseline, Brier/log loss/AUC/AP/ECE, fixed review and paired day-block uncertainty. Exclude April 2024 and July-Oct 2026 entirely. Model quality and execution pending; neither live model readiness nor new source rights implied. Raw flight CSVs remain out of Git.

**Independent dynamic-feature research:** the bounded pre-cutoff IEM METAR/ASOS observation proxy study ([workflow](../.github/workflows/pilot-metar-history.yml)) tests whether early observed origin weather adds material-event skill relative to the same static schedule cohort at three airports. This is distinct from the unresolved TAF validity study and not proof of actual receipt, departure-time weather, or live T−6 prediction. Actual results pending.


## Real first weather study completed — December 19 Pacific
[50572916143, job 156048748405 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572916143), exact code `24937f3540ab1dd239ff0b2de74f17eac66c6b96`. IEM ASOS historical observations (12 station-month acquisitions, STL/ORD/ATL). 23,596 fit, 12,018 calibration, 13,017 April 2026 historical development; 1,308 material events. All sampled schedules had a matched proxy observation under the fixed buffered cutoff; three required fields complete for all 13,017 evaluation rows. Not original receipt proof. Same evaluation members and February-independent (here January 2026) intercept calibration protocol. Lower Brier/log loss/ECE is better.

| Metric | Static CatBoost | Weather-added CatBoost | Train constant |
|---|---:|---:|---:|
| Brier | .100095 | .088362 | .091339 |
| ROC AUC | .648371 | .676181 | .500000 |
| Average precision | .163389 | .180853 | .100484 |
| Log loss | .346567 | .313417 | .330633 |
| ECE | .080170 | .029801 | .030852 |
| Captures at matched 10% daily quota (1,288 reviews) | 247 | 262 | 139 |
| Recall | 18.88% | 20.03% | 10.63% |
| Precision | 19.18% | 20.34% | 10.79% |

Paired day-bootstrap Brier difference weather minus static = -.0117333, descriptive 95% interval [-.015709,-.007076], 30 days. Weather beats the constant on Brier and log loss, but 1,046 material events remain missed at 10% quota and there are 1,026 false reviews. These are exposed historical development results for three airports, not live qualification or an incumbent comparison. Static vs weather Brier reduction 11.72%; relative to constant 3.26%. Observed workflow duration ~6m11s; weather retrieval plus both fits and metrics ~74s (not isolated pure fitting time). Source data is IEM ASOS/METAR, not ADB, and historical archived records do not prove arrival before the original real-world decision time.

## Next predeclared seasonal weather trend comparison
Reuse the same pipeline; fit Jan/Apr/Jul/Oct 2025, calibrate Jan–Mar 2026, compare Apr–Jun 2026. STL/ORD/ATL only; all three candidates have identical known-label members: static, latest pre-cutoff observation, and latest plus recent pre-cutoff weather trends. Fixed cutoff = schedule minus six hours minus 30 min assumed availability lag, prior three-hour window only. Trend count/span, min visibility, max wind/gust, first-to-last temperature/visibility/wind change; unknown values stay missing, no fallback on ambiguous latest observation. Reports monthly metrics, missingness and per-model fit seconds, and paired Brier difference against latest observation. Does not use later observations or holdout data. No outcome-directed model selection or live release. New real CI pending.

## Grouped training workflow navigation
[ML_TRAINING_CI.md](ML_TRAINING_CI.md) groups 40 visible training/ablation workflow attempts by experiment with exact SHA, status, elapsed run time and direct verified priority job links. Related non-fitting runs are separate. Not a count of trained models.

**Schedule-pressure study:** reuse the ten-month weather cohort and compare static, latest weather, trends, and trends plus five full-source scheduled departure-count features. Count unique schedule identities at STL/ORD/ATL independent of outcomes; compare on same known-label members, separate calibration, paired Brier and daily review. Final published schedules can contain later revisions, so this is a retrospective schedule-demand proxy, not real congestion or qualified issue-time data. Adjacent hour counts clipped at local midnight. New empirical results pending.

## New priority-target calibration and rare-event experiment
Fixed ten-month three-airport seasonal cohort. Material candidates retain the previously declared intercept-only results; additionally compare raw probabilities and a bounded positive-slope logistic calibrator (slope 0.05–5, intercept -20–20, fixed 0.001 slope penalty, at least 20 events/non-events). Fitted using only Jan–Mar 2026 calibration, never Apr–Jun evaluation labels. Calibration can correct overconfidence, but monotone recalibration alone cannot improve raw ranking apart from clipping/ties. The separate cancellation task compares static, all combined weather/pressure features and the same combined features with training-only sqrt imbalance positive weights capped at 12; identical known-label members, no resampling, unweighted later calibration. Four material fits and three cancellation fits, same source acquisition. Reports raw/intercept/slope metrics, paired day uncertainty, rare-event AP, review workload, explicit missingness and exact model hashes. No automatic selection or release. Source CI pending.

## Completed ten-month seasonal weather experiment
[50574096702 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50574096702), [job 156052453011](https://github.com/HKcode22/ReplitTranvr/actions/runs/50574096702/job/156052453011), exact code a41087c4deac0e6bce08145e384c39949634fefa. 48,072 fit, 36,795 calibration, 38,725 Apr–Jun 2026 exposed development, 4,005 material events. Matched 3,827 reviews at 10% daily capacity.

| Candidate | Brier | AUC | AP | ECE | Captures | Fit seconds |
|---|---:|---:|---:|---:|---:|---:|
| Constant | .092730 | .500000 | .103422 | .002219 | 397 | — |
| Static | .091712 | .612076 | .150850 | .014036 | 647 | 5.77 |
| Latest weather | .089552 | .680287 | .197089 | .017394 | 796 | 6.51 |
| Weather trends | .090154 | .663476 | .198952 | .023633 | 795 | 6.68 |

Latest weather vs static Brier difference -.002161, descriptive paired 95% interval [-.004479,-.000116]. Trends vs latest +.000602, interval [-.000688,.001542]; no overall improvement established. Latest weather captures 149 more events at same quota but misses 3,209; precision 20.80%, recall 19.88%. Constant is better calibrated by ECE; do not assert universal improvement. No actual receipts or customer readiness.

## New matched historical risk × weather study
Separate Jan–Mar 2024 reference, capped 285,714 sampled records, same seasonal fit/calibration/development cohort as above. Four CatBoost fits (static, history, latest weather, history+latest weather), fixed reference smoothing and support counts; no target-population labels used for historical features. Compare raw/intercept/slope calibration, matched Brier, AUC, AP, ECE, daily budget, month-level results and paired uncertainty. Latest observations rather than trends chosen for the primary hypothesis based on exposed development; not a pristine test. New source results pending; no live release.

## New weather-conditioned numerical delay experiment
[Workflow](../.github/workflows/pilot-weather-severity.yml) uses the same ten seasonal source months, STL/ORD/ATL and schedule-first sampling; only known noncancelled finite consistent BTS departure-delay minutes enter this separate regression task. No cancel-to-zero conversion. Eight real planned CatBoost regression fits: static vs latest observed weather, each with conditional mean (RMSE loss) and q10/q50/q90 (pinball). Mean RMSE/MAE/bias, median MAE, quantile loss, crossing, observed coverage, calibrated interval width, monthly errors, paired day-bootstrap RMSE differences and actual model reload parity. Train-only empirical mean/quantiles are matched comparators. Jan–Mar 2026 calibration only: nonnegative split-conformal interval widening at nominal 80%; exchangeability is not assured in a drifting temporal population, so no future coverage guarantee. April–June 2026 exposed development, protected months excluded. No live release or measured new RMSE claim until source CI.

## Independent historical model artifact readback (new)
[Readback workflow](../.github/workflows/pilot-weather-readback.yml) downloads exactly the prior completed seasonal [50574096702](https://github.com/HKcode22/ReplitTranvr/actions/runs/50574096702) three fitted CatBoost files and report. It independently hashes every model, validates source fingerprint metadata, matched events/denominators, reliability bins, paired-day Brier differences, and fixed 5/10/20% review accounting. It emits a small audit JSON with hard-coded NO CUSTOMER RELEASE status. This does not verify source bytes of IEM historical archives, forecast receipt, genuine issued schedules, independent future outcomes or business utility. No large training rerun.

## Independent weather model readback and monthly check
[50576218981, job 156059088985 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576218981) downloaded actual prior seasonal CatBoost models and checked SHA-256 files, reported source metadata, matched denominators, probability calibration bins, paired Brier and fixed review accounting without retraining. [JSON artifact 17346030437](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576218981/artifacts/17346030437). The extended audit additionally reconciles each exposed April–June monthly Brier/log loss with aggregate metrics and reports whether latest weather improves Brier month-by-month. Source receipts and untouched future validation are still outstanding.

## Source-backed larger CatBoost study — actual completed results and drift
[Actual 50572726947, job 156048154799 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572726947), [four fitted models/report artifact 17345835775](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572726947/artifacts/17345835775). Training = 1,142,856 scheduled Jan–Dec 2025 flights; separate 285,714 Jan–Mar 2026 calibration and 285,714 Apr–Jun 2026 development records (material each one fewer). Original source Jan–Mar 2024 supplied frozen history; no protected outcomes.

| Head/candidate | AUC | AP | Brier | Own train constant Brier | 10%-daily captures |
|---|---:|---:|---:|---:|---:|
| Cancellation static | .71046 | .02985 | .012163 | .011400 | 918/3,292 |
| Cancellation frozen history | .73210 | .03280 | .011847 | .011400 | 994/3,292 |
| Material static | .67709 | .16604 | .082261 | .080944 | 5,036/25,375 |
| Material frozen history | .67958 | .16723 | .081440 | .080944 | 5,096/25,375 |

Frozen history improves matched Brier, AUC and review captures relative to static, but **both targets still fail their own train-constant Brier**. Cancellation calibration prevalence 9,344/285,714 = 3.270%, April–June development 3,292/285,714 = 1.152%; material 31,213/285,713 = 10.925% versus 25,375/285,713 = 8.881%. The stark probability-base-rate drift may explain much of the Brier weakness, not model ranking alone. This is a hypothesis, not proven cause. At 10% review budget, frozen-history cancellation precision 3.48% and recall 30.19%; material precision 17.86% and recall 20.08%; false reviews remain high.

[New source-pinned recalibration workflow](../.github/workflows/pilot-large-recalibration.yml) reuses the **actual four saved CBM files without retraining**, downloads only the prior reference/calibration/exposed-development months, proves their official SHA and identical sampler/features, reproduces original raw and intercept-only Brier and then compares calibration-only positive-slope logistic correction. It never reads 2025 training or protected holdout outcomes, cannot improve intrinsic AUC, and cannot approve a customer release. No calibrated improvement claimed until actual result.

## Actual separate cancellation and calibration results (seven fitted CatBoost models)
[50575244747, job 156056047310 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50575244747), [actual seven fitted models artifact 17345961383](https://github.com/HKcode22/ReplitTranvr/actions/runs/50575244747/artifacts/17345961383). Same 48,072 seasonal training, 36,795 calibration and 38,725 Apr–Jun 2026 exposed comparison records for all targets; 718 cancellations. The unweighted combined cancellation model improves AUC **.70663** versus static **.52862**, average precision **.08326** versus **.02586**; intercept-only cancellation Brier **.017669** beats train constant **.018202**, whereas weighted model Brier **.017982** and slope AUC **.64174** are worse than unweighted. At 10%-daily quota, unweighted combined catches **194/718** cancellations versus static 123; precision 5.07%, recall 27.02% and 3,633 false reviews. This remains far from reliable customer alerts.

Material-disruption weather proxy Brier .089552 after intercept-only calibration; slope/intercept calibration reaches .089243, a development improvement but cannot boost intrinsic ranking. Both calendar selection and hyperparameters were already exposed in development, so no automatic promotion or independent future acceptance. [Independent seven-CBM readback workflow](../.github/workflows/pilot-cancellation-readback.yml) verifies all model SHA-256, separate cancellation outcome, 5/10/20% review and paired Brier claims against the actual previous source artifact, no extra training.

## Actual historical-risk × weather factorial: quality and review tradeoff
[50575579019, job 156057091394 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50575579019), [original four fitted CBMs artifact 17346047015](https://github.com/HKcode22/ReplitTranvr/actions/runs/50575579019/artifacts/17346047015). Identical 48,072 fit / 36,795 calibration / 38,725 April–June 2026 development flights, 4,005 material events. Historic frozen 2024 carrier/route risks alone Brier .090795/AUC .63654 vs static .091712/.61208. Weather alone Brier **.089552**, AUC **.68029**, average precision .19709, **796** captured at 3,827 fixed review slots. History+weather Brier **.091317** (worse), AUC .66984 (worse), AP .20235 (better), **826** captured (30 more). Paired day Brier difference combined minus weather +.001765; interval [+0.000033,+0.003266]. Slope+intercept Brier combined .089947 vs weather .089243 (also worse). No winner across all metrics; preserve negative findings and no release.

**New calibration-only blend research:** the prior weather and combined CBM weights are independently loaded with original hashes, source fingerprints and raw-score parity. Fixed five-weight grid chosen strictly from Jan–Feb 2026 calibration-only Brier; separate March checkpoint, then already-exposed Apr–Jun assessment by month, origin and same review capacity. No training refit, protected holdout, model registry change, customer predictions or automatic promotion. Exact new CI pending.

## Large two-million-scale model calibration-only source re-evaluation — actual result
[50576605401, job 156060287709 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576605401), [readback calibration artifact 17346490464](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576605401/artifacts/17346490464). Verified original four CatBoost model files SHA and reproduced their raw/intercept Brier on original identical 285,714 calibration and 285,714 Apr–Jun development flights, **without refitting**. Fixed bounded positive-slope calibration fitted strictly on earlier January–March 2026 calibration dates. Matched retrospective results:

| Target/model | Original intercept-only Brier | New slope/intercept Brier | Own train-only constant Brier | AUC (unchanged) |
|---|---:|---:|---:|---:|
| Cancellation static | .012163 | .011619 | **.011400** | .71046 |
| Cancellation frozen history | .011847 | .011576 | **.011400** | .73210 |
| Material static | .082261 | .079543 | .080944 | .67709 |
| Material frozen history | .081440 | **.079338** | .080944 | .67958 |

**Material frozen-history now beats its train constant** on Brier by .001607; cancellation **still fails** constant, and calibration-only changes do not increase ranking. Paired Brier slope-minus-intercept material history -.002102, descriptive 95% interval [-.002753,-.001402]. These are already-exposed development labels and final BTS schedules, not independent prospectively issued flight predictions. No serving promotion, customer acceptance, or waiver/policy certification.

## Eight-source CatBoost numerical delay training: observed source-backed results

The repaired historical experiment [CI 50576685579](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576685579), [job 156060549791](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576685579/job/156060549791) **PASSED** and fitted/reloaded eight CatBoost models; [actual model/report artifact 17346610397](https://github.com/HKcode22/ReplitTranvr/actions/runs/50576685579/artifacts/17346610397). Its 2026 Apr–Jun development population has 38,007 *known operated* departure-delay minutes, not cancellations (718 canceled/unknown comparison members excluded); 47,282 known operated training and 35,615 calibration. This cohort is different from other historical studies with ~56.88 min RMSE, so do not compare their RMSE directly.

| Same-cohort *conditional operated departure delay* | MAE minutes ↓ | RMSE minutes ↓ | Signed error minutes |
|---|---:|---:|---:|
| Train-only mean | 26.586 | 53.735 | +0.539 |
| Static-schedule CatBoost mean | 25.238 | 53.025 | −0.183 |
| Latest observed-weather CatBoost mean | **23.947** | **52.556** | −1.766 |

Paired weather minus static RMSE = −0.469 minutes, 91-day descriptive bootstrap 95% interval [−0.695,−0.265]; versus train-only mean −1.179 minutes [−1.468,−0.918]. Mean forecast RMSE improvement does not imply actionable disruption warnings. For the calibrated 80% operated delay q10–q90 interval, weather achieved **82.05%** observed coverage and **52.60-minute** mean interval width; static 80.65% and 55.77-minute width, train-only 82.28% and 59.00-minute width. Weather q10–q90 raw predictions crossed in 501 of 38,007 rows and were ordered before evaluation. Median MAE: weather 20.094, static **19.980** minutes (static slightly better).

An additional independent eight-CatBoost-file SHA and monthly error reconciliation workflow is at [pilot-severity-readback.yml](../.github/workflows/pilot-severity-readback.yml). Its success is separate from the training job. Historical IEM observations are not authenticated prediction-time receipts; conditional delay excludes cancellation, and independent prospective performance is not established. No customer model promotion.

## Independent eight-regressor source readback and month-level risk
[50578333205 — PASSED independent artifact readback](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578333205), [job 156065669798](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578333205/job/156065669798), [verified eight-CBM JSON 17345733668](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578333205/artifacts/17345733668). Verified eight actual saved-model SHA-256 files and mathematically reconciled paired RMSE, MAE, signed error, all three development months, quantile median pinball and interval widening. Latest monthly report explicitly records static, weather and train-mean RMSE without promoting any model. Historical weather RMSE: Apr 49.456, May 52.756, Jun 55.356 minutes; static Apr 49.865, May 53.211, Jun 55.896. Accuracy worsens into June although weather improves every reported month on this exposed evaluation cohort. This is not independent prospective evidence.


## Source-verified weather+history half-blend — genuine mixed result, still NO GO

[Actual source CI 50577310250 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50577310250), originally triggered by `ac2bef098770330c2bfe5318208b78c6d6771a00`, selected the 50/50 blend from **January–February** calibration only. On identical **38,725 April–June 2026** exposed weather-research rows with 4,005 material events, blended Brier **.088878** vs weather **.089204**, frozen combined **.089017**; log loss .314276 vs weather .314852. The paired 91-date 95% bootstrap interval for blended-minus-weather Brier **[−.000884,+.000131] includes zero**. At 10% daily review capacity: weather captured **796**, combined **826**, blend **820**, all out of 4,005. An improved Brier does NOT imply improved capture; no customer-ready as-of forecast. [Full immutable evidence and failure-aware assessment](../reports/BTS_2026_FROZEN_WEATHER_HISTORY_BLEND.md). The existing demo model was not changed.


## Genuine February-frozen probability-shrinkage improvement — source-backed, research only

**[Official BTS 50578842727 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578842727)** at `48748332edaab9b9ab2030a83ab022649543ec11`, artifact 17346847525, model JSON unchanged SHA `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf`. A fixed five-alpha candidate was fitted on February 2024 Brier, AFTER the existing February intercept fit. On **31,917 March source-backed schedules**, material Brier **.074250→.072877** versus original January-only constant **.073544**, with log loss improvement **.0157405** versus original. The **separate shrinkage candidate** improves to 5/6 against its train-only reference while the unchanged raw-model `familyResearchAdmission` gate stays at **2/6**; both all-six gates FAIL; the operated >=60 conditional head narrowly **fails** by 0.000000238. This does **not** change ranking, actual 10%-review capture (343/2,492 on all-schedule support-constrained proxy) or the public demo. The February in-sample score is doubly fitted (intercept plus alpha), March is historically exposed, April sealed and no T-minus source receipts or future outcomes qualified. **Research verified, customer NO GO.** [Full exact-hash quantitative source card](../reports/BTS_2024_FROZEN_CALIBRATION_SHRINKAGE.md).


## Real date-block uncertainty on frozen February shrinkage — no customer release

[Bounded same-source six-family run 50579561292 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579561292), source SHA `2b4b16a7d22648b3f993d6bab53c0c2132f99dce`, re-read **unchanged** model SHA and new report artifact hash, computed 320 31-service-date-block bootstrap draws per target. March material frozen risk **−0.001373 paired Brier against unchanged model (95% descriptive interval [−0.001769,−0.000968])**, but the meaningful original Jan-train-only constant comparator is **−0.000668 ([−0.001762,+0.000442]), crossing zero**. Thus measurable better Brier against its own old model, **not** evidenced reliable improvement over a naive base-rate warning or any advisor capture. Other targets: operated ≥15 both contrasts exclude zero; ≥30, ≥60 and ≥120 constant-baseline intervals cross zero, and cancellation was unchanged by shrinkage. The original model all-six admission remains 2/6; frozen postprocessor candidate 5/6 point estimates, not 6/6. [Six-head paired actual source table and cautious interpretation](../reports/BTS_2024_FROZEN_CALIBRATION_SHRINKAGE.md). Archived March labels are previously exposed; no genuine as-of T-minus, fresh future verification or partner release.
