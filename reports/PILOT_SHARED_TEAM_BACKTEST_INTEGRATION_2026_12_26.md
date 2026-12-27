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

## Follow-up — actual fusion and saved-model readback, December 26 Pacific

Starting pilot SHA: `6c36befa87addd811b72762113c67531f67b9388`. The [exact saved-weight export](https://github.com/HKcode22/ReplitTranvr/actions/runs/52032756931) succeeded with 51,878 roster rows, 51,739 scored, 139 abstentions, archived full-replay Brier 0.09499275351411009, and zero refits. The earlier in-progress statement for unified fusion is superseded by [completed run #52031408658](https://github.com/HKcode22/ReplitTranvr/actions/runs/52031408658), SHA `0c91c4529e8ea5bf69b66db1f4b3bee07a0da140`. Independently downloaded and read both target reports from [artifact #17945700052](https://github.com/HKcode22/ReplitTranvr/actions/runs/52031408658/artifacts/17945700052). The exact run logged six fitted models per target, 104,438 fit rows per model, 26,126 calibration flights, and 51,878 development flights across 59 days. These are 12 additional actual historical fits over the last board total of 204, including that total's portable reproduction fits. Four separate calibrators remain tracked outside the fit count. The late blend averages existing scores and uses no additional fit.

### Same-cohort model metrics and advisor workload

All rows at the fixed 10% daily review budget use 5,215 review slots. The exposed six-hub cohort has 1,124 cancellations and 5,584 Material60 events, with zero unknown outcome labels in these heads.

| Target | Candidate | Brier | ROC AUC | Average precision | ECE | Caught | False reviews | Missed |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Cancellation | Schedule | .021304 | .582564 | .027830 | .004336 | 175 | 5,040 | 949 |
| Cancellation | Corrected FAA | .021970 | .793451 | .135045 | .038564 | 276 | 4,939 | 848 |
| Cancellation | Early fusion | .022033 | .793274 | .137394 | .040488 | 277 | 4,938 | 847 |
| Cancellation | Late fusion | .020415 | .787960 | .131130 | .022451 | 279 | 4,936 | 845 |
| Material60 | Schedule | .094993 | .618251 | .154652 | .015142 | 924 | 4,291 | 4,660 |
| Material60 | Corrected FAA | .083712 | .725004 | .354770 | .030452 | 1,325 | 3,890 | 4,259 |
| Material60 | Early fusion | .083875 | .730762 | .361223 | .038713 | 1,342 | 3,873 | 4,242 |
| Material60 | Late fusion | .086716 | .718172 | .335025 | .035293 | 1,293 | 3,922 | 4,291 |

Cancellation late fusion gained three captures against corrected FAA and had a paired Brier difference of −.001555 (descriptive 95% day-block interval −.002860 to −.000296), with lower AUC and average precision. Material60 late fusion lost 32 captures and worsened Brier by .003004 (interval .001239 to .005513). Material60 early fusion gained 17 captures and had worse ECE, with the Brier interval crossing zero. Retain these target-specific research results and the corrected FAA posting-time treatment. Hold model promotion for independent, prediction-time evaluation.

The team chat's 984 cancellation and 5,444 Material60 event counts refer to a different reported denominator. No matched per-flight export for that comparison was verified in this batch. Partner comparison still needs the actual dated target-specific peer outputs, original same-flight matching and model/fit/calibration commitments. The two current packaged V2/V3 training periods overlap the reported comparison months.

### Peer interchange reliability and CI

A regression using an actual Parquet file reproduced the old adapter abort on an otherwise valid mixed-date export. The adapter now checks that each input date is a valid unzoned midnight, counts and excludes days outside the frozen comparison before building identities, and retains every roster row in the output. The outside-date count is a subset of outside-roster rows. The regression covers both bounds, a foreign in-window flight, exact leading-zero identity, duplicate quarantine, abstentions and rejection of malformed clocks without an output file. Three local focused tests passed. Ordinary bridge push CI checks the interchange only. Manual dispatch retains the full saved-weight replay for a future reason to repeat it.

### TravelPlex and customer delivery

**LIVE_CUSTOMER_HOLD.** Internal offline engineering and the existing registered research preview are verified. Readiness remains open on all nine real acceptance dependencies in the [unified P0 table](PILOT_UNIFIED_TEAM_MODEL_PROGRESS_AND_READINESS_2026_12_26.md). These include lawful operating schedule/status and original aircraft identity, per-flight prediction-time FAA/weather receipts, a qualified frozen candidate and future independent labels, TravelPlex approval and traveler consent, approved private hosting and source rights, and advisor utility in an actual human-supervised trial. The interchange repair requires no Replit or owner operation. The owner/partner decision needed for a real trial is actual agency authorization and consent for the proposed four or five travelers, plus approval of the private hosting and data-use scope. A real utility evaluation requires actual enrolled predictions and matured outcomes. No paid calls, partner records, customer contact, live deployment or release-model changes in this batch.

Science freeze Dec 27 at 6 PM PST. Code/evidence freeze Dec 28 at 8 PM PST. Hard delivery Dec 28 at 11:59 PM PST.

## Follow-up — peer claim audit and v3.1 draft, December 26 Pacific

The exact Feb–Mar 2026 peer prediction exports, comparison roster and rolling-origin fitting manifests were not found in the accessible comparison records. Checked the pilot tree, the original saved model PR and its surviving teammate source branch, GitHub research artifacts including the aggregate-only shared backtest, and the available exact-title search. The task connector requires reauthentication. The aggregate-only export confirms the independent static reference, but it contains no per-flight peer scores. An actual same-flight replay of Mahid's reported comparison is still blocked by the missing private exports and dated model evidence.

| Reported T2 outcome | Mahid's combined | Hamza comparator | What remains to verify |
|---|---:|---:|---|
| Cancellation | 642/984 (65.2%) | 307/984 (31.2%) | Exact eligible flight identities, cancellation targets and equal workload |
| Cancelled or departure 60+ minutes late | 2,812/5,444 (51.7%) | 1,334/5,444 (24.5%) | Same roster, departure delay target, exact candidate and threshold/workload |
| Hub, carrier, weather, aircraft and blend claims | Reported wins/no added blend value | Per-flight evidence unavailable | Fixed subgroup definitions, origin counts, missingness and matched per-variant scores |

The separate verified pilot fusion run has 1,124 and 5,584 events. It cannot reproduce the reported comparison's lower denominators by assumption. The [original V3 model PR](https://github.com/HKcode22/ReplitTranvr/pull/1102) also reports different grades. The packaged V3 model's Oct 2025–Aug 2026 fit and Sep 2026 calibration overlap the claimed development period. Earlier separately fitted and calibrated rolling-origin models could support the underlying comparison. The fit and result files must establish that distinction. Without them, neither the reported win nor the claim that no other team feature adds value is verified.

[Draft PR #1108](https://github.com/HKcode22/ReplitTranvr/pull/1108) adds an isolated V3.1 FAA plan scoring candidate for review. It reuses the original saved V3 weights and keeps existing schedule, original tail and inbound status proof conditions. The three origin/destination/inbound plan fields require eligible inputs. Unclear clocks or conflicting plan levels leave those features unknown, rather than treating ambiguity as a positive plan signal. Three focused regressions passed with the actual saved V3 weights. The pinned public archive census reproduced 1,603 conflicting same-signature airport groups: STL 0, ORD 88, ATL 606, DEN 847, DFW 37, LAX 25. That is source integrity evidence, with zero new model fits and zero newly verified head-to-head accuracy metrics. No paid calls, live integration, or model release. The draft remains open for owner review.

### Deadline handoff

| Area | What advanced | Status before deadline |
|---|---|---|
| Model evaluation | Corrected historical fusion artifact and chronological evidence verified. Exact peer results and same-flight subgroup evidence still required. | Research only |
| FAA source reliability | Conflict census reproduced. Additive V3.1 scorer and saved-weight parity tests prepared. | Candidate review |
| Operating flight and aircraft | Existing source-clock guard retained for original operating identity and inbound assignment/status. | Actual rights and independent flight-clock evidence required |
| TravelPlex intake and hosting | Existing internal preview and tests remain usable for research. | Agency approval, approved private hosting and traveler consent required |
| Advisor/customer acceptance | Verified historical experiments quantify false reviews and misses on exposed rosters. | Actual human-supervised trial, independent mature labels and advisor utility remain open |

**LIVE_CUSTOMER_HOLD.** No Replit action is needed for this package. For the head-to-head run, share the original comparison link or attach the authorized private exports with the roster, date/model manifests, pre/post-FAA scores and fixed workload. Use authenticated source custody and aggregate output only. Genuine trial acceptance remains contingent on the actual TravelPlex and traveler permissions and results. Science freeze Dec 27 at 6 PM PST. Code/evidence freeze Dec 28 at 8 PM PST. Hard delivery Dec 28 at 11:59 PM PST.
