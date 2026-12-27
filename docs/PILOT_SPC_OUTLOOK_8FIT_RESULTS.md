# Pilot SPC archived outlook — eight actual matched fits

Observation 2026-12-25T07:34:03.000Z (Dec 24 Pacific); run [51742030337](https://github.com/HKcode22/ReplitTranvr/actions/runs/51742030337), exact head `7a759b3f62433b7eeb0af4adda04b68e80951722`, job 159954931545. [Artifact 17832680408](https://github.com/HKcode22/ReplitTranvr/actions/runs/51742030337/artifacts/17832680408), independently downloaded ZIP 260817 bytes, SHA-256 `252fc67615e7c6a27f0e043e6b21b95070ec9f007fd08cf6654a4083013f9b9d`; all six original IEM SPC archive payload hashes matched original source-preflight.json. Original payload census 7,714 rows, 112 retained distinct positive rows, 1,388,176 bytes. By airport ATL 1359/14, DEN 1199/17, DFW 1822/24, LAX 72/4, ORD 1472/21, STL 1790/32. Receipt is current archive retrieval, NOT historical receipt or flight-linked source permission proof.

## Methods and evidence

Same corrected 33-feature BTS/FAA/network vector and cohort; added three SPC positive archive features (latest applicable severity, age, retained issue count; absence unknown). Historical publication proxy T−2 minus 30 minutes, no actual historical receiver timestamps. Positive candidate support train 9120, Jan calibration 327, exposed development 3111. Actual model fits eight (LightGBM/CatBoost, two featuresets, two targets); each fit 104438 train / 26126 calibration / 51878 development; 59 development days; summed actual fit 202.366196952 s. No Q2 outcomes used for fit or evaluation; no independent holdout. Model SHA values in artifact are runner-only, not independent serialized weights readback. Corrected vector SHA 3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec; SPC vector 8f02ae91046db92f07642b9fe1645ccc1d1ae51f9550da7df2bc051bf9dda288. 

| Target | Candidate | Fit seconds | Dev AUC | AP | Brier | ECE | Captures at 5215 reviews |
|---|---|---:|---:|---:|---:|---:|---:|
| Cancellation | LightGBM 33 | 4.4188 | .757433 | .103194 | .020847 | .009769 | 291 |
| Cancellation | LightGBM 36 | 4.5019 | .765230 | .114592 | .020633 | .009156 | 327 |
| Cancellation | CatBoost 33 | 48.0084 | .776742 | .126142 | .029521 | .081620 | 259 |
| Cancellation | CatBoost 36 | 47.2613 | .778750 | .153418 | .031547 | .096404 | 288 |
| Cancellation | Fixed mean 33 | — | .793451 | .135045 | .021970 | .038564 | 276 |
| Cancellation | Fixed mean 36 | — | .801089 | .159660 | .022095 | .045714 | 325 |
| Material60 | LightGBM 33 | 4.3015 | .707458 | .334058 | .084685 | .018446 | 1285 |
| Material60 | LightGBM 36 | 4.5203 | .709597 | .335326 | .084696 | .018579 | 1300 |
| Material60 | CatBoost 33 | 44.0631 | .720824 | .345289 | .086977 | .059554 | 1245 |
| Material60 | CatBoost 36 | 45.2908 | .726875 | .360161 | .084741 | .047878 | 1301 |
| Material60 | Fixed mean 33 | — | .725004 | .354770 | .083712 | .030452 | 1325 |
| Material60 | Fixed mean 36 | — | .730172 | .361837 | .082913 | .024056 | 1347 |

Fixed mean cancellation: 1124 events, false reviews 4939→4890, missed 848→799; Brier paired difference +.0001248975 (95% descriptive day-block interval [-.000715513,.000711920]); mixed. Material60: 5584 events, false reviews 3890→3868, missed 4259→4237, Brier paired difference -.0007994001 (interval [-.001205206,-.000419678]); encouraging retrospective improvement. Intervals 320 replicates, not prospective. The inherited artifact field catboostMinusNodeBrierPoint is a generic helper label; here arguments are matched 36 minus 33 and not CatBoost versus Node. Archive coverage is sparse (3111/51878 development rows with positive candidates), not validated current forecast access. Do not promote, repeat the completed study, or select on exposed outcomes. No paid data, customer access or new deployment. Preserve all artifacts, model and subgroup metrics and failures; artifact has retention expiry 2027-01-24 UTC. 
