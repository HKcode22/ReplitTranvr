# Travnr pilot — E07 early/late January subfold: verified negative outcome
**Evidence completed:** December 29, 2026 Pacific. **Scope:** original Jan2026 *retrospective* BTS model scores only, not a release validation.

## Exact pinned evidence and real fit counts
- Research/source replay: [GitHub Actions #52658641618](https://github.com/HKcode22/ReplitTranvr/actions/runs/52658641618), original run code `1ba663622d94c66be06acefa6aac9caa44321d7f`, **SUCCESS**, artifact **18202822126** `pilot-e07-faa-regime-calibration`. Reviewed original `report.json` and `source-receipts.json`.
- Before any fit, the workflow checked E06 original pinned model weights, January–March original BTS and derived receipts, FAA state, exact feature/population/metrics replay. The archived E07 full-January analysis remains separate.
- Prespecified earlier role: January 1–20 (17,005 selected scheduled flights). Later role: January 21–31 (9,121) over **11** service days. These roles were frozen before the run; no Feb–Mar development outcomes were used to fit/select either subfold calibrator and no protected April2024 labels opened.
- Realized counts: **two newly fitted early-January calibrator optimizations**, both for Material60; cancellation **zero** additional fits because the original 100-positive minimum was unmet. Previously verified **four full-January calibration fits**, hence this workflow's `newJanuaryCalibrationFits=4`, `newJanuarySubfoldCalibrationFits=2`, `totalNewJanuaryCalibrationOptimizerFits=6`. **Zero new native base-model fits**, two original E06 native weights reused.

## Empirical event-rate shift and support refusal

| Target | Jan 1–20, 17,005 rows | Jan 21–31, 9,121 rows | January subfold result |
|---|---:|---:|---|
| Cancellation | 87 events, **0.512%** | 1,084 events, **11.884%** | `RETROSPECTIVE_JANUARY_SUBFOLD_SUPPORT_HOLD`, 0 extra fits; `EARLY_JANUARY_MIN_CLASS_100_NOT_MET` |
| Material60 | 1,276 events, **7.504%** | 1,976 events, **21.664%** | `RETROSPECTIVE_JANUARY_WITHIN_MONTH_STABILITY_ONLY`, 2 extra fits |

**Interpretation:** Cancellation prevalence increased more than 20× between these fixed date windows in the selected retrospective cohort, and Material60 nearly 3×. The event-rate shift is observed in this cohort; **its cause was not established by this experiment**. It could reflect weather/operational changes, source/selection effects or other causes. Do not invent a causal explanation.

### Material60: prespecified later-January stability comparison

| Frozen earlier-January calibration | Brier (lower better) | ECE (lower better) | ROC AUC |
|---|---:|---:|---:|
| Global logit intercept reference | **0.1525002039** | **0.1167433024** | 0.75786676 |
| Platt-logit (new early calibration fit) | 0.1564394162 | 0.1196787391 | 0.75786676 |
| Monotone beta (new early calibration fit) | 0.1566905534 | 0.1202330531 | 0.75786676 |

The late-January paired 11-service-day historical Brier differences (candidate minus global) were **+0.003939** for Platt, descriptive 95% day-bootstrap interval **[+0.000671, +0.008245]**, and **+0.004190** for beta, interval **[+0.000693, +0.008777]**. Both are worse on the fixed later-January retrospective cohort. Despite intervals above zero, these are **not independent prospective outcome intervals** or a general proof that the methods cannot work in another cohort. AUC/AP were unchanged in this in-month comparison as expected for monotone transformations.

## Decision and next work

- **No calibration promotion, threshold change, source router activation or live flight risk release.** Keep original V3.1 incumbent shadow; protect cancelled/unknown and no-score handling.
- Preserve the negative result and original 100/20-class thresholds. Do not backfill a cancellation fit by lowering support or moving the split after seeing events.
- For a later useful deployment evaluation, require genuine as-issued original flight/source/label publication/receipt clocks, full supported season/year panels, and time-valid future observations with subgroup coverage and advisor workload. January flight date ordering alone is not label-publication-safe.
- E09 source-regime case-mix audit from the *earlier full-January* E07 artifact is a separate analysis. Neither analysis qualifies live FAA input clocks or partner release.
- **Scoped E07 experiment implementation, support-census refusal and supported Material60 negative comparison are FINISHED and verified; broader E07/live predictive validity remains open.**
