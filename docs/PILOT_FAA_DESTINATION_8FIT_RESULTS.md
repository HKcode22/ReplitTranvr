# Route-specific destination FAA: eight actual matched fits, December 24 UTC

[Run #51573399133](https://github.com/HKcode22/ReplitTranvr/actions/runs/51573399133), source 52899cdd304b71d0695d2a536b672fbbd118c218, [original artifact 17764635513](https://github.com/HKcode22/ReplitTranvr/actions/runs/51573399133/artifacts/17764635513), 156727 bytes, independently downloaded and SHA256 matched adac2efd1c1b42e55e8a9ddbe26e2e1e0b6d7f070c40db4caf71c5cf9644f6ff. Eight actual fits, 198.698 summed fit seconds, two concurrent target workers; source vector prep 23.135s, fit/evaluation wall 113.166s. Original cohort 263176 rows, 104438 actual fitting rows per model, 26126 January calibration, 51878 February–March exposed development, 80734 unused Q2 rows. Cohort SHA 0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac. Original FAA events/plans fingerprints and private vector SHA retained in original report.

| Target/model | Features | Brier | AUC | AP | ECE | Captures / 5215 reviews |
|---|---:|---:|---:|---:|---:|---:|
| Cancellation LGBM base |33|.021032|.756481|.099098|.009652|288|
| Cancellation LGBM dest |41|.020876|.760190|.104739|.009312|309|
| Cancellation CatBoost base |33|.028609|.778838|.142269|.077695|268|
| Cancellation CatBoost dest |41|.029192|.780532|.133776|.085509|275|
| Cancellation mean base |33|.021734|.800127|.145407|.037337|284|
| Cancellation mean dest |41|.021903|.805115|.142014|.041258|301|
| Material60 LGBM base |33|.084658|.709254|.334074|.017334|1303|
| Material60 LGBM dest |41|.084504|.710681|.336410|.017082|1302|
| Material60 CatBoost base |33|.085184|.726233|.355479|.049423|1274|
| Material60 CatBoost dest |41|.084636|.724543|.353779|.042060|1261|
| Material60 mean base |33|.083189|.728057|.358216|.025404|1350|
| Material60 mean dest |41|.082751|.729902|.360608|.020065|1309|

Only 846/51878 development flights had retained destination notice features (1.63%); train 3016/104438 and calibration 451/26126. On 1124 cancellation events the ensemble captured 17 more but AP/Brier/ECE worsened; paired mean Brier difference +.000168972, 95% descriptive interval [-.000097808,.000396646]. On 5584 Material60 events the ensemble caught 41 fewer, while Brier improved by -.000437470, interval [-.000770529,-.000076078]. False reviews 4931→4914 and 3865→3906 respectively; unknown outcomes zero within this specific cohort. Cancellation LightGBM improved across reported metrics but no independent confirmation and not a win over the stronger existing 57-feature slope challenger. Model-specific timings, SHA and per-airport/carrier/month results in original aggregate artifact. No model weights uploaded. No prospective source receipts, actual arrival, Q2 fitting/evaluation, paid request or promotion.

Decision: mixed; close this direction on exposed cohort, retain diagnostic only. Next new hypothesis: forecast segments issued before cutoff may add information unavailable from retained FAA notices, using the identical 33-column network baseline, 6 new origin TAF features, fixed 50/50 ensembles, eight planned fits. Three known IEM stations over seven active months (21 bounded requests, source audit before BTS acquisition). Forecast groups only; no Observation group, unbounded/active overlays, future issuance, expired or malformed source, unknown as missing. Strict source limitations and exact cohort fingerprint. This is retrospective research, not genuine customer source qualification.
