# SPC January-only logit stack — completed 4 full fits and 4 calibrators

[Actual CI 51756207334](https://github.com/HKcode22/ReplitTranvr/actions/runs/51756207334) at `cb49e8836b4bcb5562137d5ab0ff226b42eca197`, job 160000457611. Artifact [17837452778](https://github.com/HKcode22/ReplitTranvr/actions/runs/51756207334/artifacts/17837452778), 156280 ZIP bytes, independently checked SHA-256 `298f61cb76b5641349785a8104a4cfcfcb533acd0aff2d9aaa92a385f5c677b7`. All four partial-fit receipt records agree with per-target and aggregate report: model runner hash, rows and seconds. Source-audit separate file matches report; verified exact previous ZIP 17832680408 SHA-256 252fc67615e7c6a27f0e043e6b21b95070ec9f007fd08cf6654a4083013f9b9d, original manifest and six airport payload hashes match new audit. No new SPC requests. Original cohort, corrected FAA vector and origin SPC vector fingerprints matched. Exact prior fixed mean Brier and 10% captures reproduced. 104438 train, 26126 Jan calibration, 51878 exposed Feb–Mar development, 59 days. 99.193582319 summed base learner fit seconds, 58.027615541 parallel fit/evaluation wall seconds. Four full baseline refits and four additional calibrator fits (not eight new full learners); 122 recent full fits cumulative. No independent holdout.

| Target | Method | ROC AUC | AP | Brier | ECE | Known captures at 5215 slots |
|---|---|---:|---:|---:|---:|---:|
| Cancellation | Fixed mean | .801089 | .159660 | .022095 | .045714 | 325 |
| Cancellation | Raw mean slope | .799491 | .159618 | .022162 | .047176 | 326 |
| Cancellation | Nonnegative logit stack | .800364 | .159173 | .031977 | .086236 | 317 |
| Cancellation | Train prevalence constant | .500000 | .021666 | .021211 | .003818 | 112 |
| Material60 | Fixed mean | .730172 | .361837 | .082913 | .024056 | 1347 |
| Material60 | Raw mean slope | .729991 | .361744 | .082891 | .023930 | 1348 |
| Material60 | Nonnegative logit stack | .731474 | .364169 | .083824 | .038123 | 1329 |
| Material60 | Train prevalence constant | .500000 | .107637 | .096062 | .003259 | 561 |

Stack paired Brier increase cancellation +.009882418 (descriptive day bootstrap [.005752779,.015353631]), Material60 +.000911022 ([-.000039469,.001728807]); 320 replicates, exposed outcomes only. Slope paired intervals include zero for both. Cancellation Jan prevalence 1171/26126 (4.482%) vs Feb–Mar 1124/51878 (2.167%); Material60 3252/26126 (12.447%) vs 5584/51878 (10.764%). Stack favors CatBoost (cancel slopes .129617/1.108202, M60 .196693/.895166); increased overconfidence and lower 10% capture. Cancellation Brier worse than constant despite meaningful ranking. No evidence of a deployable calibration improvement. Close this individual direction; do not rerun or select on exposed development. Separate ranking from probability calibration; future independent source-qualified prospective evaluation required. No inference of general superiority from this result, no Q2 outcomes, no historical receiver proof, no model promotion. Model weights runner-only hash, not independently retained; raw predictions not uploaded. Artifact expires January 24 2027. Preserve this negative result and prior baseline.
