# T24 FAA group ablation and cadence repair — December 25

## Verified prior results
Independent artifact readback #51866425482 SUCCESS. Fixed ensembles on 51,878 exposed development records: cancellation static/FAA AUC .575867/.645880, AP .026897/.037346, Brier .021268/.021541, ECE .001108/.007102; Material60 AUC .612011/.642003, AP .151978/.180006, Brier .095159/.094742, ECE .014513/.028675. Fixed 5,215 daily review slots: cancellation 194/168 captures of 1,124; Material60 917/883 of 5,584. Both paired Brier intervals cross zero: cancel [-.00015317,.00069946], material [-.00246873,.00152331]. Mixed, no promotion. 154 prior historical fits and four calibrators.

## New research hypothesis
Do airport-specific retained FAA notices or peer-airport network notices explain the mixed discrimination/capacity tradeoff? Explanatory post-development analysis, not independent confirmatory validation. Predeclare origin-only and peer-only group variants, both with exact same 9 static fields; both use fixed original archive digests, same 104438/26126/51878 role population, T1440 +30min historical issue buffer, no outcome-based source selection, minimum 100 positive rows and two distinct positive vectors in EACH role for BOTH groups, no Q2/protected outcome, no thresholds tuned, no paid sources. Two targets concurrently, fixed LightGBM/CatBoost and mean, up to eight new fits. Paired Brier and all-scheduled 10% capacity; no promotion. Prior comparison preserved. If one group lacks support, report hold not a fit. This study follows observed mixed results, so it is explicitly exploratory.

## Scheduler
Previous loop waited 15 minutes AFTER processing, which can systematically miss narrow freeze slots. New code computes next fixed start slot, skips elapsed ticks, no catch-up paid bursts, no overlap, stops on clock reversal/overflow and any reported cycle error or thrown failure; operator review before restart. Native isolated Node 22.16.0 test 3/3 passed; full CLI wiring native CI pending. The 15-minute freeze interval is unchanged, no backdating. Fixed cadence improves but cannot guarantee every horizon; durable host, scheduler admission, shared budget, actual source clocks and full prospective cohort remain uncommissioned. No paid activity or Replit deployment here.

## Completed group study (December 25 Pacific)

#51867113191 exact head 5e60e18daffde5c6dac28cd89f13193ed16b4055 succeeded. Eight full fits on 104438 rows each; 162 cumulative full historical fits. Origin positive notice rows train/cal/dev 33811/5128/10093; peer 79827/14195/26550. Both passed independent gates. Exposed development 51878 rows, 1124 cancellations, 5584 Material60, 5215 review slots.

| Target | Origin AUC / AP / Brier / ECE / captures | Peer AUC / AP / Brier / ECE / captures |
|---|---|---|
| Cancellation | .605041 / .031599 / .02153824 / .007206 / 191 | .649553 / .035082 / .02137667 / .001927 / 176 |
| Material60 | .620301 / .160958 / .09634483 / .032160 / 861 | .636638 / .171874 / .09544862 / .037153 / 879 |

Peer minus origin Brier intervals: cancellation [-.00059642,.00025440], Material60 [-.00250246,.00055246]. Both cross zero. Schedule-only still catches 194/917 at fixed capacity; combined FAA 168/883. Peer improves global ranking but not cancellation review utility relative to origin/static; no promotion. Do not retune against the repeatedly exposed development cohort as if independent. Next prioritize real as-of feature parity and prospective evidence rather than duplicate fits.
