# Six-hour FAA/SPC historical model comparison — measured result

Exact training commit `82029ab721a9d1955b3f81638a1eef9ba67c9131`, [ML CI #51775747170](https://github.com/HKcode22/ReplitTranvr/actions/runs/51775747170), SUCCESS. All eight actual full fits used 104,438 training rows (four necessary T120 comparator refits, four T360 fits); 26,126 calibration and 51,878 exposed development rows, both targets. [Original result ZIP 17845152952](https://github.com/HKcode22/ReplitTranvr/actions/runs/51775747170/artifacts/17845152952), 168,024 bytes, independently read and SHA-256 verified: `94bd57740b9774f049ca2a1eeccef011411e1e71846bfe22aa00fffc1101928a`. All eight partial/full receipt matches verified; prior original archive 17832680408 ZIP SHA-256, manifest and all six airport payload hashes independently matched. Runner-only weight hashes are receipts, not model files independently rehashed here. T120 comparator exactly reproduced per workflow gate.

| Fixed equal mean | T120 | T360 |
|---|---:|---:|
| Cancellation ROC AUC | 0.801089 | 0.793918 |
| Cancellation AP | 0.159660 | 0.130801 |
| Cancellation Brier | 0.022095 | 0.023525 |
| Cancellation ECE | 0.045714 | 0.054679 |
| Cancellation captures at 5215 reviews | 325 | 293 |
| Material60 ROC AUC | 0.730172 | 0.710459 |
| Material60 AP | 0.361837 | 0.312766 |
| Material60 Brier | 0.082913 | 0.087685 |
| Material60 ECE | 0.024056 | 0.038654 |
| Material60 captures at 5215 reviews | 1347 | 1247 |

Paired development-day bootstrap T360 minus T120 mean Brier: cancellation +0.001430 (95% descriptive interval +0.000630 to +0.002314), Material60 +0.004772 (+0.003153 to +0.007006), 59 date blocks, 320 replicates. Coverage floors passed; positive SPC train/calibration/development T120 9120/327/3111, T360 8713/328/3005. Changed feature rows 103467/26126/51878. The inherited paired-report field name is catboostMinusNodeBrierPoint even for mean; interpreted by actual variant pairing, not by that generic key.

Decision: no promotion and no additional search over horizon buffers on this exposed cohort. Preserve distinct six-hour research capability and negative result. Earlier decision time has less information; deterioration is a horizon trade-off, not proof that no useful six-hour model can exist. Independent receiver clocks, airline schedule identity, commercial rights and actual prospective outcome evidence remain absent. No qualified predictions or customer readiness. 146 recent actual full fits total (including comparator refits) and four separate prior calibrators.
