# Corrected joint three-state architecture — six actual full fits

[Run 51702664042](https://github.com/HKcode22/ReplitTranvr/actions/runs/51702664042) SUCCESS at source `050b15fdb95e68165089683db95f778e86719e2f`, job 159827561247. Original artifact 17816392111, 44772 bytes, independently downloaded and SHA256 matched `b99e4e2015b1343f872bbecb8576045fd6780bd4e5dbacefcc05dcdac6b341ef`. Original cohort SHA `0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac`; corrected source vector `3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec`. 104438 training, 26126 January calibration, 51878 exposed February–March development. Correction affected 5485 train/892 cal/1119 dev. Q2 unused, no independent holdout. Six full fits, 152.547424s fitting/evaluation wall time.

| Target | Ensemble | Brier | AUC | AP | ECE | Captures / 5215 |
|---|---|---|---|---|---|---|
| Cancel | Direct | .021970 | .793451 | .135045 | .038564 | 276 |
| Cancel | Joint raw | .020001 | .812606 | .148181 | .005914 | 338 |
| Cancel | Joint calibrated | .023877 | .811969 | .144325 | .058149 | 345 |
| Material60 | Direct | .083712 | .725004 | .354770 | .030452 | 1325 |
| Material60 | Joint raw | .083283 | .729259 | .360409 | .011152 | 1326 |
| Material60 | Joint calibrated | .088390 | .729719 | .359248 | .075535 | 1296 |

Nested violations direct LightGBM 1036, CatBoost 4646, ensemble 1763. Both joint variants zero for all learners. Paired 59-day descriptive bootstrap calibrated joint minus direct Brier cancellation +.001907408 [.001102603,.002685390], Material60 +.004677638 [.003127513,.006057069]. Raw joint cancellation shows promising retrospective ranking and probability metrics, but fitted January calibration is worse. Raw selection after seeing development is not independent promotion evidence. Retain coherent architecture as research, no automatic promotion, no repeat of this completed experiment. Stronger corrected 57/69 separate target candidates remain research comparators, not one coherent deployed model. No real customer data, paid calls, independent receiver clock or qualified outcomes. LIVE_CUSTOMER_HOLD.
