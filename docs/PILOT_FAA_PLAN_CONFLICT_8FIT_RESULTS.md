# FAA planning-signature conflict — verified eight-fit correction

[Run #51582294408](https://github.com/HKcode22/ReplitTranvr/actions/runs/51582294408) SUCCESS at `12585251152d3da9b42005791c43172caf0b8123`, job 159427084132. Artifact 17768085560, 154018 ZIP bytes, independently downloaded and SHA256 matched `1f7b603efce52a6fcdc6661fa3703ba34bb565c439e58e22698349c4bc9fc65c`. Original cohort 263176 flights; each target 104438 train, 26126 January calibration, 51878 exposed Feb–Mar development, Q2 unused. Old vector SHA `9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78`; corrected SHA `3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec`. Eight full fits, 112.380630s evaluation wall time.

25225 FAA events, 59555 planning rows; conflicting signature timestamps STL 0, ORD 88, ATL 606, DEN 847, DFW 37, LAX 25 (1603 total). Latest level/age quarantined, no older fallback. Changed train 5485, cal 892, dev 1119. Same origin FAA inputs affect stronger 57/69-feature challengers.

| Target | Model | Brier old → corrected | AUC old → corrected | AP old → corrected | ECE old → corrected | Captures / 5215 |
|---|---|---|---|---|---|---|
| Cancel | LightGBM | .021032 → .020847 | .756481 → .757433 | .099098 → .103194 | .009652 → .009769 | 288 → 291 |
| Cancel | CatBoost | .028609 → .029521 | .778838 → .776742 | .142269 → .126142 | .077695 → .081620 | 268 → 259 |
| Cancel | Mean | .021734 → .021970 | .800127 → .793451 | .145407 → .135045 | .037337 → .038564 | 284 → 276 |
| Material60 | LightGBM | .084658 → .084685 | .709254 → .707458 | .334074 → .334058 | .017334 → .018446 | 1303 → 1285 |
| Material60 | CatBoost | .085184 → .086977 | .726233 → .720824 | .355479 → .345289 | .049423 → .059554 | 1274 → 1245 |
| Material60 | Mean | .083189 → .083712 | .728057 → .725004 | .358216 → .354770 | .025404 → .030452 | 1350 → 1325 |

Paired 59-day bootstrap corrected minus original Brier cancellation mean +.000235900 [+.000034770,+.000498313]; Material60 +.000523484 [+.000278349,+.000767067]. Descriptive exposed dev, not independent test. Keep quarantine; no model promotion. Target-specific corrected 57/69 source ablation is new; no claim of predictive benefit before its actual fits. Historical signature is not authenticated receiver clock. LIVE_CUSTOMER_HOLD.
