# Actual official BTS — train-only carrier/route smoothed-rate comparison (Dec 19, 2026)

**Real completed GitHub Actions run:** [50473390738](https://github.com/HKcode22/ReplitTranvr/actions/runs/50473390738), exact experimental head `3b659c15bacf53f4dbd5afcf5db6426b28a9fc61` — **SUCCESS**, independent of older software-only tests. The new code fits a simple train-only carrier→carrier-route smoothed empirical rate for **each of six heads**, without importing postflight outcome fields as predictors. It is a *non-served research benchmark*, not a new approved inference model.

## Frozen data and comparison
Four official January–April 2024 BTS files: 2,240,444 raw rows; sampled composite-eligible population 120,000; January train 29,428, February held separate for logistic intercept calibration 27,654, March development comparison 31,917, April **31,001 sealed rows, never scored**. Each head uses its own applicable observed labels, excluding canceled flights from operated-severity denominators. Smoothed benchmark sees **January training only**, using 200 carrier and 75 carrier-route prior pseudo-counts; it is not calibrated with February. All March Brier scores are same-head matched eligible cohort comparisons. Lower is better.

| Outcome head | Historical logistic Brier | January constant Brier | Jan-only smoothed carrier/route Brier | Simplest observed winner |
| --- | ---: | ---: | ---: | --- |
| Cancellation | **0.008567** | 0.009214 | 0.010138 | Logistic (February intercept calibration) |
| Operated departure delay ≥15 | **0.161260** | 0.164222 | 0.161736 | Logistic |
| Operated departure delay ≥30 | 0.116212 | 0.116192 | **0.115263** | Smoothed rate |
| Operated departure delay ≥60 | 0.065758 | 0.065460 | **0.065245** | Smoothed rate |
| Operated departure delay ≥120 | 0.025710 | **0.025538** | 0.025538 | Constant, marginally |
| Direct material = cancellation OR operated delay ≥60 | 0.073985 | **0.073547** | 0.074474 | Constant |

The smoothed rate has **better Brier than the calibrated logistic for three of six heads** (30/60/120 operated thresholds), but beats the constant only for three heads (15/30/60 operated thresholds). Crucially **neither smoothed carrier/route nor logistic beats the January-only constant for direct material disruption**. No broad model superiority is proven. This shows why adding algorithm complexity without a strong signal can fail.

### What remains unsafe
- This is a **single 2024 March development cohort**, not new prospective or customer data; it cannot be used to tune smoothing strengths or choose a new model based on the April holdout.
- The population was sampled from initially composite-labeled BTS rows. Target-specific full-population cancellation eligibility and source identity/codeshare completeness remain OPEN; direct material scores can reflect this selection.
- The model uses BTS final retrospective schedule fields. No T−24/T−6/T−90 original schedule/status receipts, issued forecast, verified aircraft assignment, real physical gate-out outcome clocks or airline-policy acceptance were supplied.
- No observed TravelPlex review or FlightAware/Cirium competitor record was evaluated. The separately measured 5/10/20% fixed review-capacity result showed only **1.03–1.14×** uniform random expected material-event capture; see [companion report](BTS_2024_FIXED_REVIEW_BUDGET.md).
- **NO PROMOTION:** the pilot website retains its original registered anonymous historical reference and fictional agency UI. A strong green training badge is not customer alert authorization.

### Decision
Do not replace the public reference with any of these six heads. Prioritize (1) correct target-specific source-population coverage, (2) independent predeclared comparison of the already-tested larger 34-month CatBoost reference on matched eligible dates/cohorts, and (3) new permissioned as-of source/POST evidence. Do not spend paid provider credits, deploy a live forecast or expose April outcomes to make the metrics look good. The exact bounded experiment's portable weights remain research-only CI artifacts with their SHA catalog; only aggregate science is committed here.
