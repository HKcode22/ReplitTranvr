# Corrected 57/69-feature challengers — eight actual fits

[Run 51586621069](https://github.com/HKcode22/ReplitTranvr/actions/runs/51586621069), exact source e2ac2cfd84b89e2ff5ceeeacb5b1fccb8625ea90, job 159441505042 SUCCESS. Artifact 17772700191 independently downloaded, 168325 ZIP bytes, SHA256 5a65e55c45ccc9166179cf96fad868f8040c7048fdd337cea06f5fa5eaa58181 matched. Cohort 263176, train 104438, January calibration 26126, exposed Feb–Mar development 51878, Q2 unused. Eight full fits, summed 161.787651s, parallel fit/evaluation wall 92.067911s. Original network vector 9c124d22e102e9d0d05fab3d1ade4ae0a325b8f13718a8893305d08dc15c7b78; corrected 3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec; original expanded destination vector b807acfe5b8ff6e9b6f850d8ceb1b2dd1b34e10dd39c2b348ddc601d141033a6. 5485 train/892 cal/1119 dev affected, all prior fingerprints match. 84 expanded archive station-month requests; no paid calls.

| Target | Ensemble | Brier | AUC | AP | ECE | Captures / 5215 |
|---|---|---|---|---|---|---|
| Cancel | Original intercept | .019832 | .805979 | .155408 | .014369 | 337 |
| Cancel | Original slope | .019778 | .808162 | .164908 | .014755 | 348 |
| Cancel | Corrected intercept | .020018 | .798644 | .148666 | .015150 | 352 |
| Cancel | Corrected slope | .020162 | .801075 | .154850 | .017322 | 356 |
| Material60 | Original intercept | .081556 | .737801 | .375844 | .019577 | 1365 |
| Material60 | Original slope | .081381 | .738877 | .377558 | .020199 | 1380 |
| Material60 | Corrected intercept | .081593 | .736533 | .374410 | .015913 | 1359 |
| Material60 | Corrected slope | .081376 | .737559 | .376566 | .016126 | 1364 |

Paired corrected minus original slope ensemble Brier cancellation +.000384028 [.000247579,.000585474]; Material60 -.000005363 [-.000216478,.000224810]. Descriptive, not prospective. Retain corrected candidates only for historical research; cancellation captures improve but calibration deteriorates, M60 Brier nearly unchanged and ECE improves but fewer captures. Do not restore ambiguous source values or promote. Joint-state prior also used affected source vector; targeted six-fit corrected joint architecture next, no new weather calls. LIVE_CUSTOMER_HOLD.
