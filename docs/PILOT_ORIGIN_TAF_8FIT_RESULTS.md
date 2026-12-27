# Origin TAF eight full matched model fits — December 24 UTC

[Original run #51578246954](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578246954) exact source 22770c2e7e3e856871c52fb839261be887fe1929; [artifact 17765119609](https://github.com/HKcode22/ReplitTranvr/actions/runs/51578246954/artifacts/17765119609) independently downloaded 160147 bytes, SHA256 dffcfd2a41eed1ca015ee0ee8920ee661d6ad710e2f39afa4e72bdcf0ce714e5 matched. Eight actual full fits, 196.29449 summed fit seconds, 112.299s fit/evaluation wall time. Original 263176 cohort, 104438 fit, 26126 Jan calibration, 51878 exposed Feb–Mar development, 80734 Q2 unused; cohort SHA 0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac. Exact prior network vector fingerprint 9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78. TAF vector 25b8d09ad451375a891b98c2df6d6ad37f8ebd4e438e110f5935fc2ce9350b7d.

21 bounded real station-month archive requests, 6086503 bytes, 34714 rows; 28902 admitted, 1003 quarantined issue minutes. Bounded forecast coverage 10696/104438 fit, 3086/26126 calibration, 7792/51878 development (15.02%). 10549 schedule rows had latest issuance quarantine; 35921 non-unambiguous forecast group; 9025 unsafe processed fields; 6081 active unresolved overlays. Prior run #51577713869 failed before BTS download; corrected exact source acquisition and preflight succeeded, preserving unknowns. The original archive is retrospective issue proxy, not verified receiver custody.

| Target / model | Brier | AUC | AP | ECE | Captures / 5215 reviews |
|---|---:|---:|---:|---:|---:|
| Cancel LightGBM 33 | .021032 | .756481 | .099098 | .009652 | 288 |
| Cancel LightGBM 39 | .021016 | .754617 | .097368 | .009355 | 295 |
| Cancel CatBoost 33 | .028609 | .778838 | .142269 | .077695 | 268 |
| Cancel CatBoost 39 | .028824 | .779156 | .139084 | .085780 | 277 |
| Cancel mean 33 | .021734 | .800127 | .145407 | .037337 | 284 |
| Cancel mean 39 | .021850 | .803357 | .141304 | .041534 | 296 |
| Material60 LightGBM 33 | .084658 | .709254 | .334074 | .017334 | 1303 |
| Material60 LightGBM 39 | .084663 | .709267 | .333475 | .017456 | 1293 |
| Material60 CatBoost 33 | .085184 | .726233 | .355479 | .049423 | 1274 |
| Material60 CatBoost 39 | .086852 | .720694 | .354170 | .063041 | 1249 |
| Material60 mean 33 | .083189 | .728057 | .358216 | .025404 | 1350 |
| Material60 mean 39 | .083508 | .726862 | .358685 | .031677 | 1323 |

Cancellation mean +12 captures but Brier/AP/ECE deterioration; paired Brier difference +.000116290 interval [-.000266930,.000417445]. Material60 mean -27 captures and Brier +.000319021 interval [-.000019563,.000622981]. No independent improvement established. Close this ablation; retain source acquisition and parser, no promotion, no repeated identical fit. Existing 57 slope cancellation and 69 slope Material60 remain research challengers. No customer-ready claim or paid data.
