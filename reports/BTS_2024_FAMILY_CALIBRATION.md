# REAL bounded 2024 BTS three-family calibration experiment — December 19, 2026

**Actual CI SUCCESS:** [GitHub 50468181401](https://github.com/HKcode22/ReplitTranvr/actions/runs/50468181401), executable source commit dbbddd960e0c705dece1529edd85ecf69d6cb995, downloadable [model/report artifact 17301319409](https://github.com/HKcode22/ReplitTranvr/actions/runs/50468181401/artifacts/17301319409).

## Design and honest denominator
- Same four official monthly BTS archives Jan–Apr 2024; 2,240,444 raw rows parsed; 120,000 deterministic composite-eligible records sampled.
- Independent January model fit: **29,428**; February intercept-only calibration: **27,654**; March development comparison: **31,917**; April heldout: **31,001** rows with all outcomes SEALED.
- Six schedule-only logistic heads across exactly three outcome families: cancellation, four conditional-on-operated delay thresholds, and direct cancellation-or-operated >=60-minute material event.
- Calibration estimated only a single shared-intercept adjustment per head on February labels. It did not tune using March evaluation labels, choose a new decision threshold, use heldout April, or change AUC ranking.
- Model file SHA256 c9193c6b7bd53a89e699cf04da341ad9aef27f41d9cf8df16518eed28e96d91c; report SHA256 89c5879084d7e62b6b13c461187c21d3fdd0428e11178e25df88748da5912956. SHA matching verifies local artifact consistency, not vendor signing.

## March 2024 actual measured development metrics

| Prediction head | Calibrated model Brier ↓ | January-only constant Brier ↓ | ROC AUC ↑ | AP ↑ | Compared to constant |
|---|---:|---:|---:|---:|---|
| Cancellation | **0.008567** | 0.009214 | 0.4609 | 0.00726 | better Brier, but worse-than-random AUC |
| Operated >=15 min | **0.161260** | 0.164222 | 0.6333 | 0.28763 | better Brier |
| Operated >=30 min | 0.116212 | **0.116192** | 0.6031 | 0.17573 | slightly worse Brier |
| Operated >=60 min | 0.065758 | **0.065460** | 0.5840 | 0.08988 | worse Brier |
| Operated >=120 min | 0.025710 | **0.025538** | 0.5551 | 0.02948 | worse Brier |
| Direct material cancel or operated >=60 | 0.073985 | **0.073547** | 0.5335 | 0.08224 | worse Brier |

Two heads outperform a January constant predictor in Brier, **four do not**. Cancellation AUC remains below 0.5. Any blanket claim that the calibrated models are accurate or significantly better would be false. The initial uncalibrated Jan–Feb fit in [the earlier report](BTS_2024_FAMILY_MODEL_FIRST_RUN.md) has a different fit population and is NOT a valid paired estimate of the isolated benefit of calibration. The new run also stores true within-run March uncalibrated metrics for a legitimate comparison.

## Material-event action budget — ranking is weak
- 31,917 March event-qualified rows; 2,492 material disruptions (cancel or reported operated delay>=60).
- Fixed top ceiling(10%) per calendar day: 3,207 advisor reviews; captured **275**, missed **2,217**, false flags **2,932**.
- Event recall **11.04%**, precision **8.57%**. These are historical development results, not live advisor intervention outcomes, and do not demonstrate good operational alert value.

## Decision and next evidence required
**NO PROMOTION.** The new model weights are real and independently scored by a Node CLI (with unknown route abstention), but the historical evaluation does not support customer alerts. The present pilot website continues to serve its previously registered historical baseline. No T−24/T−6/T−90 original source receipts, future operating-leg identity, real same-leg gate-out labels, independent untouched prospective calibration or approved Travelport access were established. Do not publish the old hamza-live deployment or create credentials to make this training work.

Next model work should concentrate on a predeclared same-cohort benchmark using existing stronger 34-month CatBoost/LightGBM research, then genuinely new prospective receipt/label validation. Do not optimize on March or unseal April repeatedly to find a pleasing metric. Sunday demonstration scope is the verified historical anonymous model and entirely fictional agency intake.
