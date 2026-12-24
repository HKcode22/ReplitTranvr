# Original destination METAR and earlier-source context — 12 measured fits

## Immutable provenance

- Exact source commit: `8dfce2d81c53084fd68922328cb101e5fe40dbad`.
- [Successful run 51551000883](https://github.com/HKcode22/ReplitTranvr/actions/runs/51551000883), job 159322779327, [artifact 17753314942](https://github.com/HKcode22/ReplitTranvr/actions/runs/51551000883/artifacts/17753314942).
- Independently downloaded ZIP (228651 bytes), SHA256 `4e803a514df9b9b62d3f4dc69ef0f855152a92c281352c8ee13ca471a5b6fc38` agrees with API/upload log; report.json SHA256 `887e76d89cadf4b83004bd43e2e8722a8087d24e167a4c67cc5526ce45493480`. Original aggregate reports and partial fit receipts inspected; model bytes were runner-only, not independently retrievable.
- BTS cohort SHA256 `0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac`; FAA vector `1273f1920e30a45f57546af9ddd9b31777405580c9e66b3ec1fd1e81d2bbebef`; origin METAR vector `7decf69786d6a81047783b5bfeb177fdbdf6526f2c5453763ba345ccea6eacd6`; destination vector `b0530dd40dabaf654de623f81409e79ca30ae579307465390bbb27681ff8991a`.
- 263176 original schedules; 104438 train (Jan/Apr/Jul/Oct 2025), 26126 calibration (Jan 2026), 51878 exposed development (Feb–Mar 2026), per target all known. Q2 not fit/scored. 1124 cancellation and 5584 Material60 development events; 59 service days; 5215 review slots at 10% daily budget. Actual fit sum 190.723896 s; concurrent two-target wall stage 107.63228 s.
- Historical archive proxies only, no authenticated original airline or provider receive-time evidence, no independent holdout, no promotion.

## Matched measurements

All at T−2. AP is average precision; ECE is expected calibration error. Each individual fitted model has 104438 training rows, and the mean is a fixed 50/50 combination, not another fit.

| Target | Algorithm | Features | Fit seconds | Brier | AUC | AP | ECE | Captures/5215 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Cancellation | LightGBM | 39 | 2.821 | .021321 | .751655 | .098907 | .009972 | 280 |
| Cancellation | LightGBM | 57 | 2.984 | .021194 | .752676 | .102385 | .009614 | 279 |
| Cancellation | LightGBM | 69 | 3.926 | .021060 | .751960 | .099362 | .008729 | 262 |
| Cancellation | CatBoost | 39 | 29.154 | .021209 | .775807 | .143698 | .034461 | 318 |
| Cancellation | CatBoost | 57 | 29.891 | .020084 | .764477 | .148431 | .020259 | 316 |
| Cancellation | CatBoost | 69 | 29.120 | .020154 | .767497 | .147950 | .022048 | 287 |
| Cancellation | Mean | 39 | — | .020359 | .785727 | .137412 | .016012 | 314 |
| Cancellation | Mean | 57 | — | .019995 | .781804 | .137412 | .009731 | 299 |
| Cancellation | Mean | 69 | — | .020034 | .784732 | .137361 | .011389 | 292 |
| Material60 | LightGBM | 39 | 2.835 | .084600 | .709661 | .335374 | .016536 | 1275 |
| Material60 | LightGBM | 57 | 2.985 | .084251 | .712679 | .339094 | .016014 | 1279 |
| Material60 | LightGBM | 69 | 3.721 | .084238 | .712609 | .339835 | .014865 | 1291 |
| Material60 | CatBoost | 39 | 26.881 | .083583 | .723886 | .359391 | .034850 | 1316 |
| Material60 | CatBoost | 57 | 27.728 | .083551 | .725122 | .357522 | .032365 | 1313 |
| Material60 | CatBoost | 69 | 28.679 | .083265 | .726447 | .359522 | .029557 | 1290 |
| Material60 | Mean | 39 | — | .082920 | .726430 | .358656 | .020200 | 1335 |
| Material60 | Mean | 57 | — | .082786 | .728061 | .359882 | .018583 | 1322 |
| Material60 | Mean | 69 | — | .082747 | .728360 | .360352 | .017576 | 1340 |

Known false reviews = 5215 minus captures; missed known events = target event count minus captures. No unknown development outcomes in this comparison. The original report contains per-model hashes, 5/10/20% workloads, reliability and subgroup metrics, and paired uncertainty.

## Decision and next hypothesis

Cancellation: mixed; 57/69 CatBoost lower Brier/ECE and higher AP but lower AUC and fewer 10% captures. Keep 39-column incumbent; no promotion. Material60: 69 mean improves all displayed point metrics and +5 captures vs same 39 mean, but paired 59-day Brier difference -0.0001728, descriptive 95% interval [-0.0003851,0.0000790]; not conclusive. Preserve as a challenger, not a release. Destination observations present on 4990/51878 development schedules (9.62%); missing 46888. Supported subgroup fixed mean AUC cancellation .792265→.821752, Material60 .689286→.709352; these are selected source-coverage subgroups, not independent proof.

The next distinct information hypothesis is broader destination coverage. Fixed domestic IEM station allowlist, top up to 12 additional destinations by training-only scheduled counts, at most 84 extra station-month requests across four training and three calibration/development months. Both 57-feature candidates keep identical columns and same flights, two algorithms and two targets (eight actual fits planned); no Q2 or protected outcome selection. Source missing stays unknown; evaluation on same exposed development is diagnostic only. Do not repeat the completed 12-fit line. No paid data or customer use.
