# Pilot — 24 actual joint-reference and peer-weather full model fits verified

**UTC:** 2026-12-27T00:30:56.051Z  
**Pacific:** Dec 26, 2026, 4:30:56 PM PST  
**Base:** `0c91c4529e8ea5bf69b66db1f4b3bee07a0da140`

## Exact execution evidence

[Joint job 160866695242](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779428/job/160866695242) SUCCESS, 16 actual model-fit receipts, [artifact 17944407792](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779428/artifacts/17944407792) uploaded 270583 bytes. [Peer METAR job 160869764553](https://github.com/HKcode22/ReplitTranvr/actions/runs/52028732055/job/160869764553) SUCCESS, eight actual model-fit receipts, [artifact 17944576688](https://github.com/HKcode22/ReplitTranvr/actions/runs/52028732055/artifacts/17944576688) 125753 bytes. All 24 fit receipts and final aggregate values independently read from actual job logs in this session; artifact upload IDs/sizes are log-reported, not independent ZIP byte readback. 202 recent reported full fits (178 previously reported +24 newly verified), four separate earlier calibrators; no new independent prospective measurement.

Each candidate: 104438 known training rows (2025), 26126 January calibration, 51878 February–March exposed development, 59 days, 5215 daily top-10% review positions, 1124 cancellation and 5584 Material60 events. No Q2 evaluation. Fixed equal LightGBM/CatBoost means, no learned stacking weights.

## Joint-reference: 16 actual fits

39 BTS/FAA/METAR baseline, 51 with train-only schedule support, 45 with relative weather, 57 both. Legacy FAA plan values predate ambiguity correction (5485/892/1119 affected train/cal/dev rows); diagnostic only, not corrected source certification.

| Target | Ensemble | Brier | AUC | AP | ECE | Captures/5215 |
|---|---|---:|---:|---:|---:|---:|
| cancellation | MEAN_BASE | 0.020359 | 0.785727 | 0.137412 | 0.016012 | 314 |
| cancellation | MEAN_SUPPORT | 0.020206 | 0.792282 | 0.136827 | 0.013767 | 304 |
| cancellation | MEAN_RELATIVE_WX | 0.020095 | 0.789527 | 0.136329 | 0.009304 | 312 |
| cancellation | MEAN_BOTH | 0.020104 | 0.794799 | 0.134378 | 0.007078 | 300 |
| material_60 | MEAN_BASE | 0.082920 | 0.726430 | 0.358656 | 0.020200 | 1335 |
| material_60 | MEAN_SUPPORT | 0.082755 | 0.730131 | 0.360328 | 0.020947 | 1340 |
| material_60 | MEAN_RELATIVE_WX | 0.083132 | 0.725989 | 0.353973 | 0.019535 | 1296 |
| material_60 | MEAN_BOTH | 0.082863 | 0.729413 | 0.356016 | 0.016921 | 1321 |

| Target | Challenger minus baseline | Brier difference | Paired 95% day-block interval |
|---|---|---:|---|
| cancellation | MEAN_SUPPORT | -0.000154 | [-0.000289, -0.000039] |
| cancellation | MEAN_RELATIVE_WX | -0.000264 | [-0.000498, -0.000057] |
| cancellation | MEAN_BOTH | -0.000256 | [-0.000591, 0.000140] |
| material_60 | MEAN_SUPPORT | -0.000164 | [-0.000393, 0.000035] |
| material_60 | MEAN_RELATIVE_WX | 0.000212 | [-0.000106, 0.000473] |
| material_60 | MEAN_BOTH | -0.000057 | [-0.000373, 0.000180] |

Cancellation relative weather best Brier but two fewer captures; both improves AUC/ECE but 14 fewer captures. M60 schedule support modestly promising, +5 captures and lower Brier, interval crosses zero. Relative weather alone worsens M60 Brier and loses 39 captures. No automatic model promotion or repeated exposed selection. New corrected unified early/late fusion study uses mandatory ambiguity quarantine instead.

## Peer weather: eight actual fits

27 own-origin METAR/BTS vs 40 with 13 peer-hub contextual features; 42 original IEM station-month requests, no paid data. Same target departure-relative cutoff, own hub excluded, three peers minimum per statistic, unknown not clear, no inference of actual inbound aircraft.

| Target | Ensemble | Brier | AUC | AP | ECE | Captures/5215 |
|---|---|---:|---:|---:|---:|---:|
| cancellation | MEAN_BASE | 0.020952 | 0.727957 | 0.071820 | 0.010481 | 248 |
| cancellation | MEAN_PEER_WX | 0.020585 | 0.746236 | 0.086855 | 0.002970 | 253 |
| material_60 | MEAN_BASE | 0.090209 | 0.687197 | 0.247679 | 0.014397 | 1107 |
| material_60 | MEAN_PEER_WX | 0.090334 | 0.688451 | 0.250282 | 0.021799 | 1090 |

| Target | Challenger minus baseline | Brier difference | Paired 95% day-block interval |
|---|---|---:|---|
| cancellation | MEAN_PEER_WX | -0.000367 | [-0.000585, -0.000185] |
| material_60 | MEAN_PEER_WX | 0.000125 | [-0.000587, 0.000659] |

Cancellation signal: five more captures, lower Brier/ECE, higher AUC/AP. Material60 deteriorated: 17 fewer captures, higher Brier/ECE; interval crosses zero. Preserve target-specific cancellation challenger, do not promote peer M60. None independently validated.

## Product/readiness and next execution

Existing research API/HTML scorecard receives exact peer and joint schedule-support comparisons, complete joint variants above (not a cherry-picked final winner). The source caveat is explicit. [Unified team and all nine P0 release dependencies](PILOT_UNIFIED_TEAM_MODEL_PROGRESS_AND_READINESS_2026_12_26.md) remain open for actual customer acceptance. Corrected unified fusion [12-fit CI 52031408658](https://github.com/HKcode22/ReplitTranvr/actions/runs/52031408658) in progress; portable Material60 [two refit CI 52030409705](https://github.com/HKcode22/ReplitTranvr/actions/runs/52030409705) pending last inspection. Parent exact offline [52031408554](https://github.com/HKcode22/ReplitTranvr/actions/runs/52031408554) and registered preview [52031408694](https://github.com/HKcode22/ReplitTranvr/actions/runs/52031408694) SUCCESS. Research freeze Dec 27 18:00 PST, code/evidence freeze Dec 28 20:00 PST, delivery Dec 28 23:59 PST. LIVE_CUSTOMER_HOLD; no routine owner action, no paid AeroDataBox, private records, main or UV022 modification. New exact successor CI pending. Detailed progress status/handoff pointers may lag this immutable report.

## Direct actual fit receipts

```
2026-12-27T00:23:11.4539014Z ACTUAL_ML_FIT material_60 LightGBM_BASE 104438 3.165370813999971
2026-12-27T00:23:11.5539635Z ACTUAL_ML_FIT cancellation LightGBM_BASE 104438 3.1633266680000816
2026-12-27T00:23:17.4391715Z ACTUAL_ML_FIT material_60 LightGBM_SUPPORT 104438 3.793819794000001
2026-12-27T00:23:17.7317020Z ACTUAL_ML_FIT cancellation LightGBM_SUPPORT 104438 3.8998404499998287
2026-12-27T00:23:23.2780163Z ACTUAL_ML_FIT material_60 LightGBM_RELATIVE_WX 104438 3.6237979229999837
2026-12-27T00:23:23.4855797Z ACTUAL_ML_FIT cancellation LightGBM_RELATIVE_WX 104438 3.531179847999965
2026-12-27T00:23:29.6999699Z ACTUAL_ML_FIT material_60 LightGBM_BOTH 104438 4.213280701000031
2026-12-27T00:23:29.9791259Z ACTUAL_ML_FIT cancellation LightGBM_BOTH 104438 4.2732426889999715
2026-12-27T00:23:58.8160034Z ACTUAL_ML_FIT material_60 CatBoost_BASE 104438 28.376058038999872
2026-12-27T00:24:01.4343754Z ACTUAL_ML_FIT cancellation CatBoost_BASE 104438 30.689363945999958
2026-12-27T00:24:28.6417414Z ACTUAL_ML_FIT material_60 CatBoost_SUPPORT 104438 29.083383813000182
2026-12-27T00:24:33.2689150Z ACTUAL_ML_FIT cancellation CatBoost_SUPPORT 104438 31.20800469599999
2026-12-27T00:24:58.7099315Z ACTUAL_ML_FIT material_60 CatBoost_RELATIVE_WX 104438 29.317545020999887
2026-12-27T00:25:05.0275336Z ACTUAL_ML_FIT cancellation CatBoost_RELATIVE_WX 104438 31.01218698699995
2026-12-27T00:25:29.7430016Z ACTUAL_ML_FIT material_60 CatBoost_BOTH 104438 30.319342389999974
2026-12-27T00:25:35.7702706Z ACTUAL_ML_FIT cancellation CatBoost_BOTH 104438 30.277109476000078
2026-12-27T00:22:37.2053296Z ACTUAL_ML_FIT material_60 LightGBM_BASE 104438 3.535051489000125
2026-12-27T00:22:37.5630913Z ACTUAL_ML_FIT cancellation LightGBM_BASE 104438 3.7106162140000833
2026-12-27T00:22:45.6319424Z ACTUAL_ML_FIT material_60 LightGBM_PEER_WX 104438 4.035518449999927
2026-12-27T00:22:46.1566316Z ACTUAL_ML_FIT cancellation LightGBM_PEER_WX 104438 4.19879043800006
2026-12-27T00:23:28.8584370Z ACTUAL_ML_FIT material_60 CatBoost_BASE 104438 42.06051656599993
2026-12-27T00:23:31.1954453Z ACTUAL_ML_FIT cancellation CatBoost_BASE 104438 44.02490805899993
2026-12-27T00:24:14.3942114Z ACTUAL_ML_FIT material_60 CatBoost_PEER_WX 104438 44.439158160000034
2026-12-27T00:24:17.3033118Z ACTUAL_ML_FIT cancellation CatBoost_PEER_WX 104438 45.34855586999993
```
