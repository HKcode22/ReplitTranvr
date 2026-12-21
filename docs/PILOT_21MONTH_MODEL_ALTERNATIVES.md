# Twenty-one month BTS model alternatives — different data size and different models

**Research implementation, December 21, 2026. Exact original 21-month CI pending.**

This is a deliberate additional experiment rather than only searching 64 models on one week. It reuses the existing full public BTS multi-season pipeline (no duplicate download) and its exact original **21 source months**:

- 2024 January–March: earlier frozen history used to calculate carrier/route/origin rates. These observed later outcomes were available before the 2025 training period; do not rebuild rates from 2025–2026 labels.
- 2025 January–December: train on actual scheduled flights and later cancellation/material-delay labels.
- 2026 January–March: calibrate probabilities using later real outcomes, never fit on April–June.
- 2026 April–June: compare out-of-time *development* performance. These dates have been examined by earlier model studies, so no novel blind test or customer release claim.
- 2026 July–October and protected April 2024: **not read**.

## Actual new engineering

[Long-window experiment script](../scripts/pilot_large_priority_lgbm.py) fits eight genuine LightGBM candidates on the same cohort already used by the repo's existing static and frozen-history CatBoost benchmark. Two distinct labels × two feature choices (static; static + earlier 2024 historical route priors) × two model choices (regularized LGBM and class-balanced LGBM) = **8 additional trained models**.

The script uses categorical dictionaries learned from 2025 training rows only and explicitly treats unknown later categories as missing. Outcome labels cannot enter source predictors. Calibrated and uncalibrated Brier, ROC AUC, average precision, service-date reviewer budgets at 5/10/20%, fit seconds, loss differences and SHA fingerprints are reported in aggregate only. Saved LightGBM weights, per-flight scores, original BTS raw data, customer tickets and travelers never go into the artifact.

## Why this is more informative than just trying more models on one week

The earlier seven-day April FAA/TAF test had only 8,325 training rows, and the event rate collapsed between fit and evaluation. More years capture changes in season, route/carrier frequency and different weather. In particular, train-only historical carrier–route risk rates may help distinguish flights without needing an unqualified live weather or aircraft receipt. **Still, no model is assumed to be better; we only interpret the real paired outputs after the new CI finishes.**

## Evidence expected (not yet claimed)

Existing workflow [`pilot-large-priority.yml`](../.github/workflows/pilot-large-priority.yml) will run original paired CatBoost and this added LightGBM experiment in one runner and publish `large-results/report-lgbm-alternatives.json` and `.md`. It must preserve the same original source SHA, train/calibration/comparison denominators and zero protected future data. The existing source tests and actual future separated period remain independent.

**No paid AeroDataBox, customer email, GDS booking, approved live schedule or model promotion.**


## Initial larger-source CI failure, test correction

[First 21-month candidate-source run #50779565314](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779565314) **FAILED before downloading original months** because a test compared a float32 value exactly against a Python decimal float (`0.029999999329447746 != 0.03`). This is a floating-point unit-test issue, not training-result or leakage evidence. Corrected the assertion to use `assertAlmostEqual(..., places=7)` while preserving train-only categorical source parsing, future unseen categories and all subsequent real-data checks. New original-source CI pending.


## Exact source research completed — updated from pending

The full original **[21-month 12-fit workflow #50779982662 SUCCEEDED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779982662)** at head `de7f47343d39a05c8787b2bbd88dd60449993bba`, 35.8 minutes, artifact [17431086393](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779982662/artifacts/17431086393), now actually downloaded and examined. **1,142,856 train / 285,714 calibration / 285,714 exposed Apr-Jun development**. Cancellation regularized LGBM+history AUC **.73999**, calibrated Brier **.011453**, AP .04077; material .68399, Brier .079509; class-balanced+hist material calibrated Brier .079245 and AP .17206. Original CatBoost+hist cancellation AUC .73210, Brier .011847 and material AUC .67958, Brier .081440. Static baseline 9 vs frozen-history 23 columns. [Detailed full table and limitations](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md). Model fits *and source job* complete, **still retrospective exposed comparison, no live customer-prediction release**.


## New genuinely source-audited feature comparison (source CI pending)

A [new 28-original-calendar/old-schedule-relationship feature ablation](PILOT_21MONTH_SOURCE_FIRST_FEATURE_EXPERIMENT.md) is now integrated into the exact 21-month source workflow, with explicit **BEFORE-FIT source-only feature QA**. It compares four incremental input groups, nine static → 24/37/38/51 columns, and eight additional real source-matched LightGBM fits on the same 1.14M train+285k comparison rows. The old 12 genuine source model metrics are retained, never overwritten. New code CI pending and no improvement declared.
