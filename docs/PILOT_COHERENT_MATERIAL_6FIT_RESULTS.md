# Coherent Material60 conditional six-fit evidence — December 24 UTC

[Original run #51579794923](https://github.com/HKcode22/ReplitTranvr/actions/runs/51579794923), source 0ae80eeaad0fb942b67fd74e7ad45f8cf7ecf7b6. [Artifact 17767155088](https://github.com/HKcode22/ReplitTranvr/actions/runs/51579794923/artifacts/17767155088) independently downloaded 53192 bytes, SHA256 af51846b6b75bf2d72d66fa61f99e49e861ece0f99cb70c5e0a62fbbd601c509 matched. Original same 33-feature network vector SHA 9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78 and source cohort 0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac. Six actual fits, 76.242 summed seconds, 70.222s fit/evaluation wall time. Direct cancellation/Material60 104438 fit, 26126 January calibration, 51878 exposed Feb–Mar development; operated-only conditional 102574 fit, 24955 calibration, 50754 development. Unknowns and cancellations excluded from conditional head. Q2 unused, no independent outcome test, no paid source or model promotion.

| Model | Direct Brier | Composed Brier | Direct AUC | Composed AUC | Direct AP | Composed AP | Direct ECE | Composed ECE | Captures direct → composed / 5215 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| LightGBM | .084658 | .084588 | .709254 | .711968 | .334074 | .335724 | .017334 | .016330 | 1303 → 1300 |
| CatBoost | .085184 | .093286 | .726233 | .725161 | .355479 | .351669 | .049423 | .099253 | 1274 → 1200 |
| Mean | .083189 | .084545 | .728057 | .732350 | .358216 | .363317 | .025404 | .047375 | 1350 → 1312 |

Direct Material60 below cancellation: 1383 LightGBM, 6014 CatBoost, 2404 fixed mean; zero composed violations. Mean composed-minus-direct Brier +.001355800 interval [.000345738,.002339423]; CatBoost +.008101393 interval [.006007082,.010568642]; LightGBM -.000070104 interval [-.000486854,.000454229]. Intervals descriptive paired 59-day bootstrap; not prospective.

Decision: do not promote or repeat conditional composition. Mathematical coherence remains necessary, but the ensemble suffered a calibration and fixed-capacity degradation. Next distinct architecture: one three-state classifier (operated under 60, operated at least 60, cancelled), frozen January-only joint intercept/slope calibration in normalized probability simplex, compare against matched direct heads on identical 33-feature source roster; 6 planned real fits (two learners times two direct heads plus one joint model). Both outcomes remain coherent by construction, no presumed predictive gain. Larger existing 57/69 slope research challengers remain unmodified.
