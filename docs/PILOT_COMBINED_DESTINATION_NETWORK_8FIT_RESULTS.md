# Combined expanded destination weather and peer FAA network — eight actual fits and calibration results

## Original evidence and matched denominator

- [GitHub Actions run 51564060023](https://github.com/HKcode22/ReplitTranvr/actions/runs/51564060023), job 159366106950, SUCCESS; source commit `1b1a8c337cf0861e7f17340b7c018e3c30600e56`.
- [Artifact 17760379239](https://github.com/HKcode22/ReplitTranvr/actions/runs/51564060023/artifacts/17760379239), 169864 ZIP bytes, independently downloaded SHA256 `097b7f63611f7b1f503402a513ca17bc5ea069bbaf2a66f2a27d6465d08466b2` matches recorded digest. Report at combined-network-results/report.json, SHA256 `4fbfaf136aa097b2289922c4c348b466ad644581ee778e8bdb1f38314d689e8f`.
- Exact cohort SHA256 `0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac`, 263176 original schedules, 104438 known fit rows/model, 26126 known January calibration, 51878 known February–March exposed development, 5215 review slots at 10% daily capacity. 59 development days, cancellation 1124 events, Material60 5584. No Q2 outcome use.
- Previous expanded destination vector SHA256 `b807acfe5b8ff6e9b6f850d8ceb1b2dd1b34e10dd39c2b348ddc601d141033a6`, network vector SHA256 `9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78`, both exact matches. 84 extra station-month public archive requests required to reconstruct previously aggregate-only evidence. Source stage 568.733 s, eight fits summed approximately 222.696 s, two target workers fit/evaluation wall 128.719 s. No new paid source.
- Both calibration variants use the same fitted base models: intercept-only and bounded positive-slope logistic calibration (penalty 0.001, epsilon 1e-6) fitted on January only; no development label fit. Fixed 0.5/0.5 learner averaging, no fitted ensemble weights. Eight actual models, not sixteen model fits.

## Cancellation — all matched results

| Model | Features | Calibration | AUC | AP | Brier | ECE | Captures/5215 |
|---|---:|---|---:|---:|---:|---:|---:|
| LightGBM |57|Intercept|.774522|.118255|.020953|.008952|318|
| LightGBM |57|Slope|.774522|.118255|.020283|.002487|318|
| LightGBM |69|Intercept|.787151|.130961|.020940|.007670|324|
| LightGBM |69|Slope|.787151|.130961|.020239|.004998|324|
| CatBoost |57|Intercept|.794836|.160068|.020263|.028023|321|
| CatBoost |57|Slope|.794836|.160068|.021464|.026128|321|
| CatBoost |69|Intercept|.809124|.153623|.021708|.035614|323|
| CatBoost |69|Slope|.809124|.153623|.026546|.038194|323|
| Mean |57|Intercept|.805979|.155408|.019832|.014369|337|
| Mean |57|Slope|.808162|.164908|.019778|.014755|348|
| Mean |69|Intercept|.822957|.159314|.020256|.018652|348|
| Mean |69|Slope|.824881|.163786|.021016|.021589|353|

## Material60 — all matched results

| Model | Features | Calibration | AUC | AP | Brier | ECE | Captures/5215 |
|---|---:|---|---:|---:|---:|---:|---:|
| LightGBM |57|Intercept|.717137|.347181|.083639|.016143|1320|
| LightGBM |57|Slope|.717137|.347181|.083737|.010288|1320|
| LightGBM |69|Intercept|.720368|.352575|.083207|.015202|1329|
| LightGBM |69|Slope|.720368|.352575|.083226|.011043|1329|
| CatBoost |57|Intercept|.730733|.369323|.083025|.037687|1332|
| CatBoost |57|Slope|.730733|.369323|.082973|.035047|1332|
| CatBoost |69|Intercept|.736731|.374809|.082196|.033503|1346|
| CatBoost |69|Slope|.736731|.374809|.082438|.030990|1346|
| Mean |57|Intercept|.733101|.370355|.082128|.022162|1359|
| Mean |57|Slope|.734039|.372259|.082046|.024313|1357|
| Mean |69|Intercept|.737801|.375844|.081556|.019577|1365|
| Mean |69|Slope|.738877|.377558|.081381|.020199|1380|

## Calibration and paired evidence

Individual-model positive slope preserves ordering (and actual measured captures here); separate component transformations can change ordering of their mean. Cancellation slopes LGBM 57/69 .715773/.745257, CatBoost 1.463473/1.547353. Material60 slopes LGBM .836940/.867973, CatBoost 1.207126/1.272077. January positives 1171 cancellation and 3252 Material60. Fit seconds by cancellation LGBM57 5.869, LGBM69 8.247, Cat57 49.117, Cat69 49.542; Material60 LGBM57 5.948, LGBM69 7.342, Cat57 46.770, Cat69 49.861.

Paired 59-day, 320-replicate descriptive bootstrap, Brier difference network minus expanded: cancellation mean intercept +.000424081 [-.000238775,.001234961]; mean slope +.001238330 [-.000052291,.003034538]. CatBoost network intercept +.001444534 [.000134152,.003311631], slope +.005082303 [.000310145,.010780801]. Cancellation LGBM slope minus intercept for 57 -.000670227 [-.001157782,-.000188026], 69 -.000701796 [-.001309697,-.000131315]. Cancellation CatBoost69 slope minus intercept +.004838717 [.000314368,.010152212]. Mean57 slope minus intercept -.000053514 [-.000648062,.000305950], mean69 +.000760736 [-.000223500,.001814115].

Material60 mean network minus expanded intercept -.000571917 [-.001223444,-.000091664], slope -.000665237 [-.001456733,-.000043510]. Material60 mean69 slope minus intercept -.000175340 [-.000502272,.000062337], includes zero; slope alone not proven better. Legacy paired helper field name catboostMinusNodeBrierPoint is generic here; actual ordered comparisons are as stated by caller, not literal algorithm names.

## Decisions — research only

Preserve cancellation 57 mean slope as balanced challenger: 348 vs 318 older 39 CatBoost captures, lower Brier than 69 mean slope; 69 slope 353 captures but worse Brier/ECE. Preserve 69 mean slope Material60 as leading recent challenger (1380 vs 1335 prior 39 mean; Brier .081381). Do not replace approved research references or auto-promote. No independent holdout, verified historical receiver clock, genuine airline as-of schedule, customer permissions, prospective outcomes or acceptance. Reused exposed cohort and multiple experiments mean these intervals are descriptive, not confirmatory. customerReady=false; LIVE_CUSTOMER_HOLD.
