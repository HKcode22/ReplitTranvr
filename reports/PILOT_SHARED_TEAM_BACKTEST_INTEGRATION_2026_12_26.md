# Pilot — shared team backtest integration and gaps, December 26 Pacific

**UTC:** 2026-12-27T00:39:10.417Z  
**Pacific:** Dec 26, 2026, 4:39:10 PM PST  
**Parent:** `6190e7a486b6e17fa8ac34379cbfd64251cba9a9`

## Why existing experiments are not the whole shared backtest

Existing V1/V2/V3 rolling-origin archived DOT grade, static 21-month four-learner/fusion, corrected FAA/METAR 57/69, origin/peer METAR, 24 reference/weather fits, 2 portable reproduction fits, and 12-fit corrected early/late fusion are not one identical saved-model per-flight comparison. Some overlap is real; preserve those completed studies rather than repeat them. The actual [saved V2 manifest](../models/combined/v2/manifest.json) and [V3 manifest](../models/combined/v3/manifest.json) explicitly say October 2025–August 2026 fit, September 2026 calibration. The earlier April/June rolling-origin grades must have their own fit/calibration artifacts. Scoring April/June or February/March with the current packaged weights cannot be an unseen-month comparison. Original full teammate feature matrices and rolling-origin fitted weight bytes have not been independently reconstructed in this session. Earlier grader [grade_r2.py](../scripts/combined-round2/grade_r2.py) joins DOT scores and drops duplicate keys, optionally excludes blank eventual tail, and uses evaluation prevalence as prior. This is useful historical evidence but not a full-roster target-correct prospective comparison.

## Actual new integration

[New Python interchange](../scripts/pilot_team_backtest_bridge.py) reuses the exact pinned original portable Material60 artifact (manifest SHA fc92a326213de9b9166f684addd3b0edf2cc5e36b1ffd64936232264f5ac5f0e), reconstructs 51,878 exposed Feb–Mar development flights and exports private local normalized roster and frozen predictions without fitting anything. Full archived replay Brier .09499275351411009 required; unknown critical categories remain abstentions in interchange, distinct from full archived score. No static head may be represented as trained at T24/T6/T2. The new adapter accepts the actual archived teammate Parquet shape (flight_date, carrier, flight, origin, dest, dep_min, p), hashes exact source flight identity using the Node BTS contract, rejects inconsistent clocks/route/date, preserves source number text including leading zeroes, quarantines duplicate peer keys and exports blank abstention for missing roster flights. No eventual-tail selection. Comparison requires byte-pinned roster/predictions, explicit exact target, actual dated model artifact commitment, chronological fit and calibration before evaluation, explicit static versus historical-horizon scope, full roster rows (including abstentions), common support metrics, daily 5/10/20% workload, known false/missed/unknown outcomes, paired day Brier and airport/airline subgroup metrics (minimum 100). It does not authenticate peer manifests, source receipt clocks or live rights. No individual roster or scores uploaded; CI aggregate only. Team can run the same commands locally without new paid source calls. Peer material prediction file and actual rolling-origin artifact manifest are still needed.

## Recommended shared studies and reuse

1. For cross-team model comparison first use the existing target-correct grader and new pinned portable schedule reference on Feb–Mar 2026 exposed research, with *actual* peer weights trained/calibrated strictly earlier; if unavailable, report HOLD, no relabeling current V2/V3. No Q2 use for this six-hub study.
2. For source-rich T2 comparisons use corrected 57/69 evidence (run 51586621069), not the superseded ambiguous FAA results. For candidate ideas use peer METAR cancellation (52028732055), schedule support Material60 (52027779428), corrected unified fusion (52031408658 still in progress).
3. For T6/T24 choose genuinely separately fitted heads with date-specific source input and same eligible roster. A static baseline is a comparator not a dynamic head. Existing day-ahead research held for 14/100 positive calibration observations; do not relax. The team's DOT grade is a separate target.
4. Keep current V2/V3 original bytes and new mixed candidate separate. Freeze candidate, blend weights and thresholds before an independent future trial. No selection on the evaluation fold, no actual final tail leakage, no customer use. Weather stratification and genuine per-horizon peer input/receipt verification remain to implement once authentic matching source evidence is available.

## Local team instructions (no owner configuration)

Download the already trained artifact and rebuild the pinned six-hub cohort using existing source export workflow. Run:
```bash
PYTHONPATH=scripts python scripts/pilot_team_backtest_bridge.py export joint-six-hub-cohort /path/to/portable-material60 private-backtest
PYTHONPATH=scripts python scripts/pilot_team_backtest_bridge.py adapt-peer /path/to/rolling-origin-material-predictions.parquet private-backtest/roster.csv private-backtest/peer-t2.csv
# Team supplies exact historical rolling-origin model SHA, fit/calibration dates, train prevalence,
# roster and prediction hashes, scope HISTORICAL_HORIZON_PROXY, horizonMinutes 120, target material_60.
PYTHONPATH=scripts python scripts/pilot_team_backtest_bridge.py compare private-backtest/roster.csv --horizon 120 --candidate static private-backtest/static-material60.csv private-backtest/static-manifest.json --candidate peer private-backtest/peer-t2.csv /path/to/peer-manifest.json --out private-backtest/compare-t2.json
```
Manifest schema is travnr-team-matched-backtest-interchange-v1. Do not commit private-backtest directory or raw predictions. The new bridge is limited to the pinned six-hub Feb–Mar Material60 cohort; no claim of full cross-team execution until the actual dated peer prediction export is supplied. No actual aircraft/weather source qualification or live accuracy inferred.

## Readiness and verification

Prior research scorecard exact CI #52031849871 and preview #52031849854 SUCCESS. Portable two refits confirmed earlier; 204 reported historical full fits including refits and four separate calibrators. New bridge CI no fitting, actual artifact replay and aggregate validation intended. Corrected unified 12-fit workflow 52031408658 last in progress. Nine P0 real-customer acceptance dependencies remain open, LIVE_CUSTOMER_HOLD. No paid AeroDataBox, private customer data, deployment, main/UV022 changes. No owner action required for this batch. Science freeze Dec 27 18:00 PST; code/evidence freeze Dec 28 20:00 PST; hard delivery Dec 28 23:59 PST.
