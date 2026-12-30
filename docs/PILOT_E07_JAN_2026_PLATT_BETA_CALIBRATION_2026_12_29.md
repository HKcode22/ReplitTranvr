# Travnr pilot — E07 January-only monotone calibration experiment (December 29, 2026 PST)

**Research result:** completed source-backed historical replay; **four real calibration optimizer fits**, **zero new LightGBM base-model fits**; **no model promotion** or live efficacy claim.

## Exact reproducible evidence

- Training/weights: two previously immutable, native E06 COMPACT LightGBM heads, archived artifact 18061402008, ZIP SHA-256 `e77a5df7880552be9d9f98583b9d9f40a5a71f72164659221c3e267f2ed7f947`. Original source/derived receipt comparison passed.
- Execution: [successful GitHub Actions research #52656048587](https://github.com/HKcode22/ReplitTranvr/actions/runs/52656048587) on study code commit `e8d2d109ef43a26d3be072206219ff05564f97c7`, artifact **18200559187** (`pilot-e07-faa-regime-calibration`). Downloaded and read `report.json` and `source-receipts.json`.
- Calibration role **January 2026 only:** 26,126 selected scheduled known rows, 1,171 cancellation events, 3,252 Material60 events. No February/March labels used in fitting, optimizer selection or changing L2 release.
- Retrospective exposed development role **February–March 2026 only:** 51,878 selected scheduled rows, 1,124 cancellation events, 5,584 Material60 events, 59 distinct calendar date blocks; development identity SHA-256 `563c1c7da4496722749bfd5e623ab8881b4e51f28f5b542a504f7f8df12fc086`.
- Platt-logit and monotone beta **two fixed, bounded monotone calibration families for each target**, fixed L2 penalty 0.002, trained by L-BFGS-B. Global January intercept and pre-existing natural FAA-support regime-shrink baselines replayed alongside. Original holdout/source and native weights unchanged.
- Explicit machine-source flags: `newJanuaryCalibrationFits=4`, `newBaseModelFits=0`, `reusedModelWeights=2`, `exactOriginalSourceAndDerivedCsvVerified=true`, `historicalFullRosterHashIndependentlyRecomputed=false`, `calibrationCandidateSelectionUsedDevelopment=false`, `independentHoldoutEvaluated=false`, `promotionAllowed=false`, `customerReady=false`. Original FAA notice-feature support **does not certify live outage/source health**. Protected April24 data unopened.

## Matched retrospective results (lower Brier/log loss/ECE is better)

| Target | Prespecified calibration | Brier | ECE | ROC AUC | Log loss | Captures at 5,215 reviews |
|---|---|---:|---:|---:|---:|---:|
| Cancellation | GLOBAL reference | 0.01963431 | 0.00321432 | 0.791731 | 0.08826064 | 345 |
| Cancellation | PLATT_LOGIT | **0.01960612** | 0.00092113 | 0.791731 | **0.08800265** | 345 |
| Cancellation | BETA_MONOTONE | 0.01960955 | **0.00089553** | 0.791731 | 0.08802377 | 345 |
| Cancellation | REGIME_SHRUNK | 0.02005130 | 0.00516356 | 0.793127 | 0.08892256 | 350 |
| Material60 | GLOBAL reference | 0.08410842 | 0.01302081 | 0.728124 | 0.29932312 | 1,310 |
| Material60 | PLATT_LOGIT | **0.08411184 (worse)** | 0.01220948 | 0.728124 | 0.29924002 | 1,310 |
| Material60 | BETA_MONOTONE | 0.08407198 | 0.01257063 | 0.728124 | 0.29919552 | 1,310 |
| Material60 | REGIME_SHRUNK | 0.08395175 | 0.00993086 | 0.728003 | 0.29885811 | 1,290 |

The repeated 10% review budget is **5,215 review slots on the same 51,878 retrospectively exposed schedules**. Positive monotone calibrators preserve ranking and hence capture and AUC; regime-specific adjustments alter ranking but are not justified by the retrospective result as a new serving policy. Changes in ECE do not imply genuine operational benefit, particularly with sparse high-probability bins.

## Paired uncertainty (59 service-date blocks, 320 bootstrap replicates)

| Target | Candidate minus global Brier | Descriptive 95% paired interval | Interpretation |
|---|---:|---|---|
| Cancellation | Platt −0.00002820 | [−0.00031247, +0.00027623] | Crosses zero |
| Cancellation | Beta −0.00002476 | [−0.00028716, +0.00025623] | Crosses zero |
| Material60 | Platt +0.00000342 | [−0.00006954, +0.00009539] | Crosses zero, point worse |
| Material60 | Beta −0.00003644 | [−0.00010492, +0.00003978] | Crosses zero |

**Decision: retain original serving/shadow model unchanged.** There is no robust paired Brier improvement, no increase in cancellation or Material60 capture under the fixed global ranking, no independently matured prospective outcomes, and no qualified current original airline T−24/T−6/T−2 timestamps. These were honest finite research experiments; the small cancellation ECE reductions can guide later independently designed calibration investigations, not justify release, hyperparameter fishing on exposed February–March, or altering original model weights.

## Software and customer boundary

The E07 workflow includes source receipt/role guards and adversarial tests; no paid AeroDataBox or real traveler/PNR, no automatic booking/alerts, no new model promotion, no edits to `main` or UV022. This is one scientific subtask closed; E07 prospective operational calibration, L1 authorization/consent/rights and L2 predictive validation remain separate OPEN/HOLD. Safe synthetic L0 research-preview was independently verified in [CI #52656344977](https://github.com/HKcode22/ReplitTranvr/actions/runs/52656344977).
