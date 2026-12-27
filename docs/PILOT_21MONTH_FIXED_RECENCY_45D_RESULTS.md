# 21-month fixed-recency study: measured results and decision

**Disposition: research-only; fixed-recency weighting remains unpromoted.** The predeclared `HALF_LIFE_45D` challenger underperformed the uniform-weight control on both targets, including lower event capture at the fixed daily 10% review budget. On cancellation, all weighted policies captured fewer events at 5%, 10%, and 20%. Material60 capture was mixed at 5%/20% for 180D, while every weighted policy captured fewer events at 10%. This study closes the bounded weighting question on its exposed cohort; do not run another half-life sweep on the same outcomes.

## Provenance and verification

- Source-backed workflow: [GitHub Actions #51495414834](https://github.com/HKcode22/ReplitTranvr/actions/runs/51495414834), successful at source commit `158b69d617dd1d80531f1e2a59e7b2e35c32ff47`.
- Aggregate artifact: [#17732462637](https://github.com/HKcode22/ReplitTranvr/actions/runs/51495414834/artifacts/17732462637), containing `report.json` and `label-census.json`; ZIP SHA-256 `a93ce3ce923abe462b83d771358535c17674d230ae836bbf01304e9ee499ccbc`.
- `report.json` SHA-256 `a3b26f2f7de69c5bed2c959fc08b022bf44c3dd6b1ca86d573add91cf9a076eb`; `label-census.json` SHA-256 `94acbe46f881c47f30ce4a9ad7fe63b91563935120578b32c1646cf5cf6d4372`; source-manifest SHA-256 `c7312e71e8a61ef79e21008afe1e94193d6cc296959e25b48077b1a4007fb385`.
- The local aggregate auditor independently checked the downloaded artifact against the exact code/report/census digests and returned `PINNED_AGGREGATE_CONSISTENT_NOT_LIVE`.
- The artifact retains aggregate metrics and label census only. It does **not** contain per-flight predictions, raw logits, or fitted weight files. The readback verifies the pinned aggregate and its cross-artifact arithmetic; it cannot independently rescore individual flights or recreate model metrics from raw predictions.

## Fixed protocol and cohort

The study used 21 official public BTS months: January–March 2024, January–December 2025, and January–June 2026. It selected up to 95,238 scheduled rows per month before outcome eligibility (1,999,998 selected rows total), with equal month caps rather than population-proportional sampling. The existing 23-column feature set and matched schedule cohort were held fixed. Four training-date-only weighting policies (`UNIFORM`, 45D, 90D, 180D) were fit for each of cancellation and Material60: eight real `model.fit` calls. The 2026 January–March labels were used for calibration; April–June comparison outcomes were already exposed development data and were not used to select a model. No protected holdout outcomes were read or exported. The eight fits report 130.7600 seconds combined measured fitting time.

| Target and partition | Scheduled | Known labels | Positive events | Unknown labels |
|---|---:|---:|---:|---:|
| Cancellation train (2025) | 1,142,856 | 1,142,856 | 16,931 | 0 |
| Cancellation calibration (2026 Jan–Mar) | 285,714 | 285,714 | 9,344 | 0 |
| Cancellation comparison (2026 Apr–Jun, exposed) | 285,714 | 285,714 | 3,292 | 0 |
| Material60 train (2025) | 1,142,856 | 1,142,855 | 106,517 | 1 |
| Material60 calibration (2026 Jan–Mar) | 285,714 | 285,713 | 31,213 | 1 |
| Material60 comparison (2026 Apr–Jun, exposed) | 285,714 | 285,713 | 25,375 | 1 |

## Calibrated comparison metrics

All metrics below are from the aggregate report on the exposed April–June comparison set. Brier, AUC, average precision (AP), and expected calibration error (ECE) use known labels. Event captures use daily top-10% review capacity computed from **all scheduled flights**, including unknown outcomes. Across 91 days this yielded 28,608 review slots per target; the Material60 unknown row was not treated as a negative.

| Target | Policy | Calibrated Brier | ROC AUC | AP | ECE | Known events caught at 10% |
|---|---|---:|---:|---:|---:|---:|
| Cancellation | UNIFORM | 0.01145284 | 0.739991 | 0.040773 | 0.009316 | **1,126** |
| Cancellation | 45D | 0.01168454 | 0.705714 | 0.028940 | 0.011051 | 838 |
| Cancellation | 90D | 0.01148510 | 0.731483 | 0.038266 | 0.009957 | 1,026 |
| Cancellation | 180D | 0.01143455 | 0.736432 | 0.040554 | 0.009202 | 1,057 |
| Material60 | UNIFORM | 0.07950909 | 0.683987 | 0.170431 | 0.033192 | **5,350** |
| Material60 | 45D | 0.07985943 | 0.673456 | 0.160651 | 0.030756 | 4,963 |
| Material60 | 90D | 0.07937411 | 0.681579 | 0.168227 | 0.031180 | 5,296 |
| Material60 | 180D | 0.07939009 | 0.683202 | 0.169943 | 0.031950 | 5,349 |

At 10% capacity, every weighted policy caught fewer known events than UNIFORM. Relative to UNIFORM, 45D lost 288 cancellation events and 387 Material60 events; 90D lost 100 and 54; 180D lost 69 and 1. The 45D challenger also had worse Brier, AUC, and AP on both targets.

The prespecified 5% and 20% review tiers show the threshold sensitivity directly. Each number is a known-event count from daily top-k review; the slots are summed across the 91 comparison days using all scheduled rows.

| Target | Policy | Events caught at 5% (14,328 slots) | Events caught at 10% (28,608 slots) | Events caught at 20% (57,179 slots) |
|---|---|---:|---:|---:|
| Cancellation | UNIFORM | **655** | **1,126** | **1,747** |
| Cancellation | 45D | 461 | 838 | 1,406 |
| Cancellation | 90D | 590 | 1,026 | 1,603 |
| Cancellation | 180D | 647 | 1,057 | 1,689 |
| Material60 | UNIFORM | 2,842 | **5,350** | 9,493 |
| Material60 | 45D | 2,605 | 4,963 | 9,207 |
| Material60 | 90D | 2,757 | 5,296 | 9,486 |
| Material60 | 180D | **2,874** | 5,349 | **9,520** |

180D caught 32 more Material60 events than UNIFORM at 5% and 27 more at 20%, but one fewer at 10%. That threshold-sensitive result sits beside slightly lower calibrated Material60 Brier and slightly lower AUC/AP than UNIFORM; it is not a stable or prospective utility demonstration.

## Paired-day uncertainty and interpretation

The report includes 320 paired-day bootstrap replicates over 91 exposed development days. These intervals are descriptive and not prospective confidence bounds.

| Target | Weighted policy vs UNIFORM | Brier delta | Descriptive 95% interval |
|---|---|---:|---:|
| Cancellation | 45D | +0.0002317 | [+0.0001214, +0.0003593] |
| Cancellation | 90D | +0.0000323 | [−0.0000258, +0.0000925] |
| Cancellation | 180D | −0.0000183 | [−0.0000478, +0.0000114] |
| Material60 | 45D | +0.0003503 | [−0.0001218, +0.0007960] |
| Material60 | 90D | −0.0001350 | [−0.0003380, +0.0000464] |
| Material60 | 180D | −0.0001190 | [−0.0002242, −0.0000219] |

The 180D Material60 Brier interval is below zero, but its point estimate improved by only 0.000119 and it caught one fewer event than UNIFORM. That is not evidence of a useful reviewer-policy gain or prospective benefit. The remaining weighted comparisons are mixed or worse, and all weighted policies have lower event capture. The comparison period was already exposed during earlier research, so it cannot serve as an independent test set.

## Decision and remaining gates

- Close this fixed-recency weighting line on the current exposed cohort. Do not select or promote a weighted policy and do not refit this cohort for another half-life search.
- Keep the existing research reference unchanged; this result does not authorize a new operational model.
- `customerReady=false`. The result supplies no signed airline source receipts, flight-specific T−2/T−6 as-of evidence, customer permission/consent, human policy authorization, or independent future outcomes.
- Further model claims require genuinely new, authorized, prospectively timestamped data and a precommitted evaluation untouched by model selection.
