# Multiple research experiments — how we are trying to improve flight predictions

**Pilot 5B · December 21, 2026 · Status: engineering implementation pending exact-source CI.**

## Problem we are solving
The verified original-source April 1–7 experiment trained 16 LightGBM reference models but revealed weak ranking: T−6 material AUC ~0.518, cancellation AUC ~0.503. T−6 material correctly selected 31 events in 428 potential advisor reviews, with 397 known false reviews; static-only caught 22. Real original training dates were Apr 1–4, calibration Apr 5 and evaluation Apr 6–7. These outcomes have already been inspected and **cannot count as a fresh blind test** for any new model we develop.

## Four different algorithms tested on the exact same original labeled flights

| Candidate | What changes | Scientific reason |
|---|---|---|
| `LOGREG_L2` | Strongly regularized logistic regression, train-only feature normalization | Simple stable linear baseline; may avoid memorizing noise |
| `LOGREG_BALANCED` | Same as above but larger penalty for rare disruption cases | Explicit rare-event recall experiment; probabilities may become miscalibrated |
| `LGBM_REGULARIZED` | Very shallow heavily regularized decision trees | Reduce overfit to one unusually disrupted April week |
| `EXTRA_TREES` | Averaged randomized trees with large minimum leaf size | Nonlinear ensemble using a different induction method |

For each algorithm, four source choices are compared: **schedule only**, **schedule+FAA only**, **schedule+TAF weather only**, and **schedule+FAA+TAF**. Each candidate learns two separate labels (**cancellation** and **cancellation OR departure delay≥60m**) at both **T−6h** and **T−2h**. That is **4 ×4 ×2 ×2 =64 genuinely fitted research candidates**. Each candidate uses the same train/calibrate/evaluation dates, target labels and scheduled-flight denominator.

## What will be measured

Aggregate-only GitHub artifact `algorithm-ablation-64-candidates.json` and human-readable `.md`: actual fit seconds, train/validation/evaluation sizes, encoded feature counts, ROC AUC, average precision, Brier scores, validation-only isotonic calibration, top 5/10/20% daily review capture and false-alert count, and top train-fitted feature names where available. It also includes both previously fitted LightGBM reference metrics for the same actual flights.

**No per-flight rows, raw provider records or model weights are uploaded.** The actual original BTS/FAA/IEM data are processed only inside the existing source CI runner.

## How results will be used

A candidate may be *selected for diagnosis* using the April 5 validation Brier score, but the April 6–7 results are already exposed and **cannot justify promoting a model**. Try original-source feature ablations to discover whether FAA vs issued TAF signals are informative, then validate the most sensible candidate on truly later disjoint monthly/seasonal records and prospective prediction-time receipts. Existing original Mahid/Claude v2/v3 model weights remain untouched.

**This does not activate a paid flight API, real TravelPlex customer communications or booking.** A genuinely useful model should outperform simple constant/static baselines, capture more disruptions under a realistic advisor workload and work reliably on future verified as-of data.


## First exact-head synthetic data contract CI failure and repair

Original [full-source workflow #50778852882](https://github.com/HKcode22/ReplitTranvr/actions/runs/50778852882) **failed early** on the new negative test, before downloading or fitting real data. When deliberately handed an incomplete reference report, our new `sweep()` raised an unhelpful Python `KeyError` instead of the explicit `PILOT_ALTERNATIVE_MODEL_RESEARCH_REFUSED` error required by the negative test. Updated the schema guard to use safe `.get()` and a clear source/chronology mismatch diagnosis. We did **not** weaken the original data/source identity, split, customer-ready or aggregate-privacy rules. New CI must pass before any real candidate accuracy can be claimed.


## Separate, larger time-period experiment

The original 7-day 64-experiment FAA/TAF source comparison is complemented by a [new 21-month multi-season eight-LightGBM-candidate trial](PILOT_21MONTH_MODEL_ALTERNATIVES.md), reusing original public 2024 Jan-Mar frozen historical rates, 2025 training, 2026 Jan-Mar calibration, and April-Jun *already-exposed* later evaluation. Original CatBoost static/frozen-history results remain in the same existing workflow. No claim of improvement or customer readiness before actual CI output.


## REAL 64 candidate results — PASSED, but improvement not reliably customer-ready

Genuine exact-source [CI #50779070366](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366) **PASSED**, [64-candidate original machine-readable artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366/artifacts/17428552401). [Complete all-64-feature-set algorithm metric table and explanations](PILOT_REAL_64_MODEL_RESULTS.md) is now permanent. Comparing on the same 4,266 retrospective evaluation rows, the T−6 ExtraTrees+FAA+TAF candidate captured **47 of 256 material disruptions** in **428 daily top-10% hypothetical advisor reviews**, versus original source LightGBM 31, but **381 reviews were false** and ROC AUC was only **0.506**. At T−2 for material, ExtraTrees captured **41** vs original 25. Cancellation ExtraTrees T−2 AUC **0.691** with only **52 total positive test events** and **5 of 428 reviews** true cancellations, essentially random review yield. **T−6 validation-only Brier selection actually chose a different shallow LightGBM candidate**, demonstrating no validated single best. Metrics on already inspected April dates are only research suggestions for independent longer study, not approval to use any model in production.
