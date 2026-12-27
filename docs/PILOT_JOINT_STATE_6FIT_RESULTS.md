# Joint three-state architecture — verified six full fits

[Run #51582869554](https://github.com/HKcode22/ReplitTranvr/actions/runs/51582869554) SUCCESS at `28969dd6c265088b9405b38070eeefbfe230fb4b`, job 159429011610. Artifact 17767958403, 44581 ZIP bytes, independently downloaded SHA256 `a306338170156090ef3fb36eb665c7e9aacf52539c00434e077f73a8a18e633d` matched GitHub. Six actual fits, 184.685244s fit/evaluation wall time. Original 33-feature network vector `9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78`, 104438 train, 26126 Jan calibration, 51878 exposed Feb–Mar development; Q2 unused. Three classes (<60, operated >=60, cancelled) counts train 93537/9037/1864, cal 22874/2081/1171, dev 46294/4460/1124. All six full fits use 104438 train rows; LightGBM 4.602/4.412/11.818s, CatBoost 41.242/30.888/106.879s.

| Target | Ensemble | Brier | AUC | AP | ECE | Captures / 5215 |
|---|---|---|---|---|---|---|
| Cancel | Direct | .021734 | .800127 | .145407 | .037337 | 284 |
| Cancel | Joint raw | .020116 | .812860 | .148628 | .007242 | 351 |
| Cancel | Joint calibrated | .022864 | .813790 | .145459 | .051653 | 351 |
| Material60 | Direct | .083189 | .728057 | .358216 | .025404 | 1350 |
| Material60 | Joint raw | .083518 | .729522 | .359440 | .013600 | 1322 |
| Material60 | Joint calibrated | .087237 | .731480 | .359111 | .067923 | 1304 |

All joint raw and calibrated nested probability violations zero; direct LightGBM 1383, CatBoost 6014, ensemble 2404. Cancel LightGBM calibrated joint Brier .020211 (paired -.000821155 [-.001377566,-.000350845]), captures 298 vs 288; CatBoost calibrated Brier .032761, captures 342 vs 268. Mean joint-calibrated vs direct Brier cancel +.001129739 [.000562567,.001598916], M60 +.004048343 [.002738227,.005207322]. Descriptive exposed development intervals only. Retain architecture as research, reject calibrated ensemble promotion; raw cancellation ranking promising but post-result variant selection not independent evidence. Both source input baseline and stronger prior candidates affected by measured FAA plan conflict. Do not promote or repeat this experiment. No real customer acceptance, paid acquisition or independent receiver clock. LIVE_CUSTOMER_HOLD.
