# Pilot real-source T2 model readback — eight-fit study

**Readback date:** December 24, 2026 UTC<br>
**Repository:** `HKcode22/ReplitTranvr`, branch `pilot`<br>
**Training run:** [GitHub Actions #51343849462](https://github.com/HKcode22/ReplitTranvr/actions/runs/51343849462), source `3c2257555e1be4e559acdb98985ca2607dd35da3`<br>
**Original aggregate artifact:** [#17671031918](https://github.com/HKcode22/ReplitTranvr/actions/runs/51343849462/artifacts/17671031918)<br>
**Artifact SHA-256:** `a021e4b6004b7daafef262d59645f7870b309ba94bb5b4693e63f41eed33f8d9`

## Decision

The 39-feature fixed mean is the stronger development candidate for the reported 10% review slice. The 53-feature change/interaction mean has worse calibrated Brier, log loss, AUC, average precision and ECE for cancellation and Material60. It catches 12 fewer cancellations and 4 fewer Material60 events at the 10% capacity. Keep both experiment records, leave all registered weights unchanged, and do not promote either result as a TravelPlex model: the source inputs are retrospective FAA/METAR proxies, this was exposed historical development, and no original airline schedule or historical receiver/durable clock was verified.

The 53-feature result is mixed at individual model and capacity level. CatBoost cancellation AP rises from 0.14370 to 0.15192 while its calibrated Brier rises from 0.021209 to 0.022299 and its 10% event capture falls from 318 to 302. On Material60, the 53-feature fixed mean captures 10 more events than the 39-feature mean at 20% review capacity, while its 5% and 10% captures and its calibrated development metrics are worse. These results do not justify a same-cohort follow-up fit.

## What was actually fitted

The completed workflow made eight real `model.fit` calls: LightGBM and CatBoost, each with 39 baseline features and a 53-feature candidate, for separate cancellation and Material60 targets. The 14 additional columns are T6-to-T2 changes and FAA/weather interactions. Fixed 50/50 means are post-fit combinations; they are not extra fits and their weights were not learned from development labels.

| Role | Dates in the report | Scheduled/model rows | Cancellation events | Material60 events |
|---|---|---:|---:|---:|
| Train | 2025 Jan, Apr, Jul, Oct | 104,438 | 1,864 | 10,901 |
| Calibration | 2026 Jan | 26,126 | 1,171 | 3,252 |
| Development | 2026 Feb–Mar | 51,878 | 1,124 | 5,584 |

Both targets use the same scheduled rows in each role. Development has 51,878 known outcomes per target and zero unknown labels in this artifact. The 80,734 April–June 2026 Q2 outcome rows were not fitted or evaluated in this study. The source audit says the July–October 2026 protected holdout was not read.

Across six hubs, the source report accounts for 263,176 eligible BTS schedules and 60 archived IEM METAR airport-month downloads over 10 source months. The FAA audit records 12 feature definitions; the METAR audit records 18. T2/T6 refers to feature horizons formed from the historical archives, not proof that those values were issued, received and durable before a real flight's cutoff.

## Fitted-model development metrics

All values below are from the same February–March development role. `Raw Brier` is before the January calibration shift. Other reported metrics use the separately January-calibrated scores. Fit seconds are actual measured `model.fit` durations; download, join and audit time are excluded.

| Target | Fitted model | Features | Fit rows | Fit seconds | Raw Brier | Calibrated Brier | Log loss | ROC AUC | AP | ECE |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Cancellation | LightGBM baseline | 39 | 104,438 | 2.783 | 0.020845 | 0.021321 | 0.099596 | 0.751655 | 0.098907 | 0.009972 |
| Cancellation | LightGBM + change/interactions | 53 | 104,438 | 3.048 | 0.020962 | 0.021512 | 0.100647 | 0.742707 | 0.089597 | 0.010271 |
| Cancellation | CatBoost baseline | 39 | 104,438 | 29.275 | 0.020079 | 0.021209 | 0.104720 | 0.775807 | 0.143698 | 0.034461 |
| Cancellation | CatBoost + change/interactions | 53 | 104,438 | 29.848 | 0.019945 | 0.022299 | 0.116439 | 0.761091 | 0.151922 | 0.049261 |
| Material60 | LightGBM baseline | 39 | 104,438 | 2.781 | 0.085525 | 0.084600 | 0.304000 | 0.709661 | 0.335374 | 0.016536 |
| Material60 | LightGBM + change/interactions | 53 | 104,438 | 3.062 | 0.085643 | 0.084703 | 0.303808 | 0.710787 | 0.333558 | 0.016331 |
| Material60 | CatBoost baseline | 39 | 104,438 | 26.083 | 0.084045 | 0.083583 | 0.301304 | 0.723886 | 0.359391 | 0.034850 |
| Material60 | CatBoost + change/interactions | 53 | 104,438 | 27.285 | 0.084141 | 0.084708 | 0.306212 | 0.722123 | 0.355341 | 0.046039 |

The eight fit durations sum to 124.166 seconds. The aggregate package retains fit receipts and runner-only model hashes; it does not contain reusable model weights or per-flight predictions.

## Fixed 50/50 means

| Target | Fixed mean | Calibrated Brier | Log loss | ROC AUC | AP | ECE |
|---|---|---:|---:|---:|---:|---:|
| Cancellation | 39-feature LightGBM + CatBoost | 0.020359 | 0.093978 | 0.785727 | 0.137412 | 0.016012 |
| Cancellation | 53-feature LightGBM + CatBoost | 0.020621 | 0.098896 | 0.776287 | 0.136787 | 0.023966 |
| Material60 | 39-feature LightGBM + CatBoost | 0.082920 | 0.297380 | 0.726430 | 0.358656 | 0.020200 |
| Material60 | 53-feature LightGBM + CatBoost | 0.083382 | 0.299306 | 0.725915 | 0.354973 | 0.026385 |

## Full-roster advisor capacity readback

The report ranks all 51,878 scheduled development flights using daily 5%, 10% and 20% review slots. Values are **known events caught / known non-event reviews / known events missed**. The denominator includes all scheduled rows. These are retrospective counts on the development cohort, not prospective workload or customer utility. The prevalence baseline has no useful within-cohort ranking; its capture is close to a uniform draw.

| Target | Daily review capacity | Slots across 59 dates | Train-prevalence baseline | 39-feature mean | 53-feature mean |
|---|---:|---:|---:|---:|---:|
| Cancellation | 5% | 2,625 | 54 / 2,571 / 1,070 | 179 / 2,446 / 945 | 167 / 2,458 / 957 |
| Cancellation | 10% | 5,215 | 112 / 5,103 / 1,012 | 314 / 4,901 / 810 | 302 / 4,913 / 822 |
| Cancellation | 20% | 10,400 | 229 / 10,171 / 895 | 525 / 9,875 / 599 | 509 / 9,891 / 615 |
| Material60 | 5% | 2,625 | 285 / 2,340 / 5,299 | 738 / 1,887 / 4,846 | 733 / 1,892 / 4,851 |
| Material60 | 10% | 5,215 | 561 / 4,654 / 5,023 | 1,335 / 3,880 / 4,249 | 1,331 / 3,884 / 4,253 |
| Material60 | 20% | 10,400 | 1,130 / 9,270 / 4,454 | 2,236 / 8,164 / 3,348 | 2,246 / 8,154 / 3,338 |

At 10% capacity, the individual fitted model event catches are:

| Target | 39 LightGBM | 39 CatBoost | 39 mean | 53 LightGBM | 53 CatBoost | 53 mean | Train prevalence |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cancellation | 280 | 318 | 314 | 263 | 302 | 302 | 112 |
| Material60 | 1,275 | 1,316 | 1,335 | 1,272 | 1,310 | 1,331 | 561 |

## Source qualifications and sparse additions

The archived source audit is useful for historical research. Its qualification boundary is explicit:

| Source fact | Verified | Still unverified |
|---|---|---|
| FAA historical records | Original source rows and sender signatures were processed with ambiguity guards | FAA sender signature is not a receiver receipt; original historical receiver timestamp and airline schedule version are not verified |
| IEM METAR history | 60 airport-month archives were read and hashed; retrospective observations were joined to the common BTS cohort | Historical receiver time and original provider issue/receive/durable receipt are not verified |
| Flight-time data | No future-dated source was used to generate features; q2 outcomes were unused | A source archive alone cannot prove what TravelPlex or an airline possessed before T−2/T−6 |
| Holdout | 2026 July–October source rows were not read | No independent later-period performance result exists in this study |

The 14 additional features have uneven support. The gust-change value was present on 7,728/104,438 train rows, 2,425/26,126 calibration rows and 6,190/51,878 development rows. Latest valid FAA average-delay change was present on 2,207, 240 and 748 rows respectively. The FAA active ground-stop × high-wind interaction was present on only 19 train rows and zero calibration/development rows. Sparse interactions are a concrete reason their apparent model effect can vary by algorithm and review budget.

`customerReady=false` remains the source audit result. Its checksums are:

- BTS cohort: `0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac`
- FAA vector: `1273f1920e30a45f57546af9ddd9b31777405580c9e66b3ec1fd1e81d2bbebef`
- METAR vector: `7decf69786d6a81047783b5bfeb177fdbdf6526f2c5453763ba345ccea6eacd6`

## Where these models sit in the project

| Model family | Location/evidence | Current role |
|---|---|---|
| Combined V1/V2/V3 | `models/combined/` | Saved historical weights with separate DOT, cancellation and Material60 heads. `server/live/scoring.mjs` still loads V2. The V3 T2/T6 heads use inbound aircraft features whose original cutoff-time assignment is not independently verified. |
| Source-evolution eight fits | CI artifact #17671031918 and this report | Real source-backed LightGBM/CatBoost research fits on historical FAA/METAR proxies; aggregate only, no distributable weights, no promotion. |
| Fixed-recency eight fits | CI #51495414834 and [recency scorecard](PILOT_21MONTH_FIXED_RECENCY_45D_RESULTS.md) | Same-cohort weighting study; 45D/90D/180D did not beat uniform at the 10% review budget. Closed for this exposed cohort. |

The 39/53 experiment is not the model currently selected by the runtime. The v2 runtime path passing software tests does not establish a customer-ready, source-qualified prediction. Different targets and horizons remain separate.

## Work completed in this readback

| File or artifact | Work and resulting state |
|---|---|
| CI artifact #17671031918 | Downloaded and checked against its recorded SHA-256; ZIP contents contain aggregate report, fit receipts, FAA audit and METAR audit only. |
| `scripts/verify_pilot_source_evolution_artifact.py` | Executed against the original aggregate; it verified eight fit receipts, source/cohort consistency and full-roster capacity accounting, returning `AGGREGATE_ARTIFACT_CONSISTENCY_VERIFIED_NOT_LIVE`. |
| This report and owner progress indexes | Detailed model metrics, review-capacity counts, source qualifications, file references and decision recorded for owner review. |
| Application source/model weights | No application code or registered weights were modified by this readback. |

## Decision and next required evidence

Do not rerun the same 39/53 feature search or call the exposed development cohort an independent test. The actual next model prerequisite is lawful, flight-linked schedule/status and operating-aircraft assignment evidence with original issue, received and durable timestamps, plus a later untouched outcome cohort. TravelPlex must also approve the intended target, review budget, source rights, traveler consent, hosting and a human-only shadow procedure before a customer trial can start. Until those are met, no model family is promoted and `customerReady=false`.
