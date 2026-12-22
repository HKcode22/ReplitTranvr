# Actual full 34-month BTS experiment — can a train-only seasonal prior beat our static model?

**Authentic aggregate source, new fitted calendar prior, no raw flight download.** The original [34-month 20-million-row BTS workflow #50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) [immutable original model evidence](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757/artifacts/17434651430) yielded exact original training/validation counts. This reuses ONLY committed source aggregate month-event counts: 24 months Jan 2024–Dec 2025 train, Jan–Jun 2026 old development grade. July–October 2026 original outcomes **stay sealed**.

## Research experiment protocol

The baseline is **one probability per calendar month**, not an aircraft/flight model. Each month prior uses historical same-month 2024+2025 cancellation/material rates shrunk toward the 24-month global training prevalence. A fixed list of pseudo-count strengths `[0,250,1000,5000,10000,30000,100000,1000000000]` is selected **only** on 2025 rates predicted from 2024. Then both full years form a frozen month forecast for Jan–Jun 2026. Neither training nor hyperparameter choice sees 2026 labels.

Exact monthly Brier is calculated algebraically from `knownRows`, `knownEvents` and the single month probability, not from synthetic individual labels. This cohort and outcome identity is matched to the actual original 8,192-hash static model and its original training-prevalence baseline, enabling a fair Brier comparison **on that existing historical development population only**.

| Target | Known Jan–Jun 2026 flights | Events | 2025-selected prior pseudocount | Global prior Brier | Calendar prior Brier | Original 8,192 feature ML Brier |
|---|---:|---:|---:|---:|---:|---:|
| cancellation | 139,710 | 3,038 | 30000 | 0.021327 | 0.021237 | 0.021137 |
| material_60 | 139,710 | 13,813 | 30000 | 0.089176 | 0.089068 | 0.088460 |

## Real month-by-month source evidence

| Target | 2026 month | Known flights | Observed events | Historical trained month rate | Actual hindsight event rate (not a predictor) |
|---|---|---:|---:|---:|---:|
| cancellation | 2026-01 | 22,021 | 1026 | 2.69% | 4.66% |
| cancellation | 2026-02 | 20,569 | 448 | 1.21% | 2.18% |
| cancellation | 2026-03 | 24,663 | 714 | 1.19% | 2.90% |
| cancellation | 2026-04 | 23,921 | 215 | 1.01% | 0.90% |
| cancellation | 2026-05 | 24,272 | 215 | 1.31% | 0.89% |
| cancellation | 2026-06 | 24,264 | 420 | 1.44% | 1.73% |
| material_60 | 2026-01 | 22,021 | 2588 | 10.03% | 11.75% |
| material_60 | 2026-02 | 20,569 | 1761 | 7.88% | 8.56% |
| material_60 | 2026-03 | 24,663 | 2984 | 8.42% | 12.10% |
| material_60 | 2026-04 | 23,921 | 1713 | 7.88% | 7.16% |
| material_60 | 2026-05 | 24,272 | 1952 | 9.80% | 8.04% |
| material_60 | 2026-06 | 24,264 | 2815 | 10.44% | 11.60% |

**Finding:** The seasonal month-prior model improves the constant global training-rate Brier but remains **worse than** the original nine-feature 8,192-hash flight model on both genuine Jan–Jun 2026 cohorts. Its month-rate signal is valuable as a calibration-drift baseline and seasonality diagnostic, not as a replacement ML model. Shrinkage chosen only on 2024→2025 can also worsen 2026 performance compared with a hindsight-tuned alpha; the hindsight optimum is NOT selected or promoted.

## Scientific boundaries and next experiment

- January–June 2026 was already studied by the team; the result is retrospective/previously exposed. A month-level population event rate cannot rank two individual flights within the month, and it has no verified as-of airline schedule/tail/FAA/TAF source or customer outcome.
- The original main 34-month scan includes **20,002,715 physical rows** but only **800,000 schedule-selected** rows, of which ~563k had training labels per head; do not mislabel scanning as fitting. No new full BTS download and no new LightGBM/CatBoost model fits occurred.
- For future actual model work, separate predictable month/base-rate shift from flight-specific ranking; evaluate group/airport and time drift with true original receive/published/durable clocks on a new date cohort, preserving abstentions and original head labels. 34-month original prior and 8,192 hash score must remain intact for source-matched comparisons.

- No traveler/PNR, paid AeroDataBox, current airline/GDS integration, model-service replacement, automatic policy action or customer-ready claim.
