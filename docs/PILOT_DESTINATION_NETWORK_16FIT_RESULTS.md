# December 24 — expanded destination METAR and cross-hub FAA measured evidence

Both exact GitHub artifact ZIP digests independently checked against downloaded bytes; aggregate reports read directly. Original cohort 263176, 104438 fit/model, 26126 Jan calibration, 51878 Feb-Mar development, 59 days, 5215 daily-budgeted reviews (10%), 1124 cancellations and 5584 Material60 events, zero unknown development outcomes in these studies. Shared original cohort SHA256 0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac. No Q2 fit/evaluation, independent holdout, live proof or promotion.

## Destination expansion
[Run 51556743640](https://github.com/HKcode22/ReplitTranvr/actions/runs/51556743640), job 159341714068, exact 632690f6977f522ff74bf5083a31f98666f164ba, [artifact 17757179621](https://github.com/HKcode22/ReplitTranvr/actions/runs/51556743640/artifacts/17757179621), ZIP SHA256 5c175e6228a20f0b847537ef3d0ac5498d57dc343fc715e644fd3eb248fc74f3, report SHA256 17c3e9c8ff5ce13dd28dca8a8bd04efce71503087e399ab3446071eec4d66f0e. 84 extra IEM station-month requests; actual source stage 625.330 s; eight fits summed 150.724 s, wall fit/evaluation stage 84.525 s. 12 additional stations selected from 2025 schedules: LAS PHX LGA SEA MCO SFO IAH BOS EWR MIA DCA MSP. Development coverage 4990 to 16427 (+11437), train 10665 to 33489, calibration 2536 to 8441. Expanded vector SHA256 b807acfe5b8ff6e9b6f850d8ceb1b2dd1b34e10dd39c2b348ddc601d141033a6.

| Target | Algorithm | Variant | AUC | AP | Brier | ECE | Captures/5215 |
|---|---|---|---:|---:|---:|---:|---:|
| Cancel | LightGBM | Restricted | .752676 | .102385 | .021194 | .009614 | 279 |
| Cancel | LightGBM | Expanded | .774522 | .118255 | .020953 | .008952 | 318 |
| Cancel | CatBoost | Restricted | .764477 | .148431 | .020084 | .020259 | 316 |
| Cancel | CatBoost | Expanded | .794836 | .160068 | .020263 | .028023 | 321 |
| Cancel | Mean | Restricted | .781804 | .137412 | .019995 | .009731 | 299 |
| Cancel | Mean | Expanded | .805979 | .155408 | .019832 | .014369 | 337 |
| M60 | LightGBM | Restricted | .712679 | .339094 | .084251 | .016014 | 1279 |
| M60 | LightGBM | Expanded | .717137 | .347181 | .083639 | .016143 | 1320 |
| M60 | CatBoost | Restricted | .725122 | .357522 | .083551 | .032365 | 1313 |
| M60 | CatBoost | Expanded | .730733 | .369323 | .083025 | .037687 | 1332 |
| M60 | Mean | Restricted | .728061 | .359882 | .082786 | .018583 | 1322 |
| M60 | Mean | Expanded | .733101 | .370355 | .082128 | .022162 | 1359 |

Mean Brier differences (expanded minus restricted) cancellation -.000163771 descriptive 95% [-.000716858,.000230716], Material60 -.000657409 [-.0016223239,.0000120112]. Both include zero. Expanded mean strongest observed capture on this exposed cohort (337 vs 318 prior 39 CatBoost; 1359 vs 1335 prior 39 mean), mixed ECE. Preserve candidate, no automatic promotion.

## FAA cross-hub
[Run 51559295738](https://github.com/HKcode22/ReplitTranvr/actions/runs/51559295738), job 159350260164, exact a8c5c03d1e2eae1858de9b12df7a2419718214d4, [artifact 17758128612](https://github.com/HKcode22/ReplitTranvr/actions/runs/51559295738/artifacts/17758128612), ZIP SHA256 23caff86e27ed33c7bd5c7227ac715031f45a49acfff2f231ff2a34eade9e758, report SHA256 53efb8b1e33d963b7ed2598409c0902e10d3b81085abfd47e438d0a915bb2577. 26644/51878 development schedules have retained peer notices; 79675 train and 14034 calibration. Zero extra weather requests. Source stage 19.339 s, summed fit 188.533 s, fit/evaluation wall 108.597 s. Vector SHA256 9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78.

| Target | Algorithm | Variant | AUC | AP | Brier | ECE | Captures/5215 |
|---|---|---|---:|---:|---:|---:|---:|
| Cancel | LightGBM | Origin | .747669 | .092219 | .021276 | .011371 | 304 |
| Cancel | LightGBM | Network | .756481 | .099098 | .021032 | .009652 | 288 |
| Cancel | CatBoost | Origin | .753398 | .109056 | .030929 | .095249 | 291 |
| Cancel | CatBoost | Network | .778838 | .142269 | .028609 | .077695 | 268 |
| Cancel | Mean | Origin | .767961 | .115965 | .022677 | .045322 | 300 |
| Cancel | Mean | Network | .800127 | .145407 | .021734 | .037337 | 284 |
| M60 | LightGBM | Origin | .705600 | .330797 | .084986 | .018721 | 1271 |
| M60 | LightGBM | Network | .709254 | .334074 | .084658 | .017334 | 1303 |
| M60 | CatBoost | Origin | .717112 | .345092 | .086306 | .054658 | 1243 |
| M60 | CatBoost | Network | .726233 | .355479 | .085184 | .049423 | 1274 |
| M60 | Mean | Origin | .722737 | .350941 | .083640 | .025433 | 1307 |
| M60 | Mean | Network | .728057 | .358216 | .083189 | .025404 | 1350 |

Material60 CatBoost paired Brier -.001121779 [-.002028616,-.000173403]; descriptive only. Cancellation higher AUC but fewer fixed-budget captures across every learner/ensemble at 10%; no replacement. Distinct next hypothesis: combined expanded 57 vs expanded+network 69 (not earlier-context 69), eight actual fits plus no-extra-fit positive-slope calibration comparisons from January only. Exact source vectors reconstructed because earlier artifacts were aggregate-only. No additional paid data. Previous studies complete, no independent test or commercial approval.
