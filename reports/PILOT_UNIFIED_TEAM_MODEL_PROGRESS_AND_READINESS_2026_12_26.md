# Travnr pilot — unified team model, measured improvements and delivery readiness

**UTC:** 2026-12-27T00:26:49.934Z  
**Pacific:** Dec 26, 2026, 4:26:49 PM PST  
**Parent:** `2bb340854f65890f679bbc72e71024375e40fa37`  
**Scope:** One shared pilot effort. No paid AeroDataBox activation, no customer or traveler records, no change to main or UV022.

## Executive decision

Preserve all three contributors' existing work: HKcode22 historical BTS/ML, statistical evaluation and source qualification; raya-media operating-model foundations and itinerary ingestion; mahidbma combined model, operational features and advisor serving. Contributions overlap and are not exclusive ownership boundaries. Continue the shared model direction with source-specific ablation and no duplicate unreviewed V2/V3 replacement. The goal is a real source-backed product, not a fictional delivery. Historical research has improved materially in selected comparisons but cannot certify a live customer model. Current release decision LIVE_CUSTOMER_HOLD.

## Original combined model evidence

The [team governance](../governance/TEAM_COMBINED_MODEL_DIRECTION.md) and [V3 audit](../docs/PILOT_COMBINED_V3_INBOUND_AUDIT.md) identify combined V1/V2 (PRs 1097/1098) and V3 (PR 1102), nine serialized heads (DOT, cancellation, Material60 at T24/T6/T2). V3 T24 artifacts are byte-identical to V2; distinct T90 saved team head absent. Original [V2 grade](../reports/combined-round2/sealed-apr-jun-2026/grade.json) April T2 all flights 597919: DOT AUC .808971→.831062, Brier .117707→.112090, top-decile precision .782245→.808469. Archived V2→V3 no-blank-tail DOT precision April T2 80.4→82.9%, April T6 58.9→65.5%, June T2 91.6→93.2%, June T6 72.8→78.8%. These are retrospective claims from saved peer grades on examined dates, not newly rerun full-source original training or a guarantee of live performance. DOT is arrival-delay15/cancel/divert, not departure material60. Full original peer training matrices/receipt clocks remain unavailable; final BTS tail risks hindsight leakage. Real stored weight proof and 40-row parity are not population accuracy. No direct claim that any newer static/FAA challenger beats V2 or V3 on identical inputs.

## Actual independently conducted historical feature work

Same 104438 fit rows, 26126 January 2026 calibration, 51878 exposed Feb-Mar 2026 evaluation, 59 days, 5215 review positions; 1124 cancellation events and 5584 Material60 events. Q2 outcomes unused in these comparisons.

| Study and head | Brier | AUC | Captured events | Decision |
|---|---:|---:|---:|---|
| 9→21 schedule cancellation | .021268→.021304 | .5759→.5826 | 194→175 | Reject promotion; capture and calibration worsen |
| 9→21 schedule Material60 | .095159→.094993 | .6120→.6183 | 917→924 | Research challenger, modest gain |
| Legacy 57→69 source Material60 | .082046→.081381 | .7340→.7389 | 1357→1380 | Historical source diagnostic; superseded source correction |
| Corrected 57 cancellation slope vs legacy | .019778→.020162 | .808162→.801075 | 348→356 | Correct source, worse Brier; no promotion |
| Corrected 69 M60 slope vs legacy | .081381→.081376 | .738877→.737559 | 1380→1364 | Nearly unchanged Brier, ECE improves .020199→.016126; capture worsens |

The correction affects 5485 training, 892 calibration and 1119 development rows; only ambiguous FAA plan values quarantined, cannot restore to improve metrics. [Corrected eight-fit evidence](../docs/PILOT_CORRECTED_57_69_8FIT_RESULTS.md), run 51586621069 artifact 17772700191, independently previously downloaded/hashed. [Legacy comparison](../docs/PILOT_COMBINED_DESTINATION_NETWORK_8FIT_RESULTS.md). Schedule [job](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779428/job/160866695065) eight verified fits, artifact 17942693603 reported; no independent ZIP download in this session. Note comparison across separate experiments is descriptive, not a paired confidence claim. T90 distinct historical research passed 8 fits, mixed; T24 source support only 14/100 calibration positives, no fit. Origin TAF coverage only 15.02% dev; its 8-fit comparison worsened Material60. Preserve failures. No independent confirmation by repeated exposed testing.

## New actual implementation — one unified research path, no duplication of original V2/V3

New `scripts/pilot_unified_faa_schedule_fusion.py` uses byte-verified teammate FAA event/plan Parquet (25225/59555 rows), exact preserved corrected 33-feature origin/peer network vector, and outcome-free HKcode22 12-field training schedule reference. Same pinned 263176 original BTS population, active 182442; four 2025 months fit, January 2026 calibration, Feb-Mar development. Test three predeclared feature architectures: 21 schedule, 33 corrected FAA, 45 early fusion. Within each, fixed equal LightGBM/CatBoost; late fusion equal-weight average of schedule and FAA ensemble scores (no extra model fits or learned weights). This isolates whether merging features or predictions is better, rather than blindly concatenating or overwriting peer artifacts. Twelve intended full fits across two parallel targets; previous job schedule comparison is a reproducibility reference, not double-counted as newly completed. Full row and exact vector SHA, 5485/892/1119 correction census, Brier/AUC/AP/ECE, paired day-block uncertainty and equal daily advisor workload, constant training prevalence comparator. No new operational FAA, NOAA/IEM, ADB requests; only public BTS reconstruction. No actual full fits claimed until exact workflow results. Not a direct saved V2/V3 comparison. Current joint 16-fit workflow uses legacy plan vector and must be treated as a diagnostic; do not certify it as corrected source-qualified. Current peer weather 8 fits and portable M60 two refits are separate.

The existing product research scorecard now explicitly labels legacy uncorrected results and adds corrected 57/69 target-specific evidence, with an explicit source-integrity decision even where capture decreases. New regression test verifies exact deltas and no automatic promotion. Actual V2/V3 runtime, preserved teammate artifacts, paid supervisor and configuration untouched.

## P0 release acceptance — not a percentage estimate

| P0 | Engineering progress and evidence | Required actual closure |
|---|---|---|
| P0.1 Schedule/identity | Anonymous strict itinerary/schedule handling and version binding tested; BTS historical research | Independently received real operating schedule, revision/identity and rights |
| P0.2 Airline operational status | Shared status adapter and source-clock gates implemented | Actual qualified status observations and source completeness |
| P0.3 Inbound aircraft | V3 archived weights and historical grade, assignment checks | Independently issued original as-of assigned tail and predecessor status; safe fallback |
| P0.4 Prediction-time weather/FAA | Real bounded public NOAA/FAA originals, actual archive fits, correction census | Flight-linked original issue/receipt/validity and representative live feature coverage |
| P0.5 Cancellation/Material60 | Actual fits, fixed-calibration metrics, research scorecard, portable candidate in CI | Matched prediction-time trained/qualified model and frozen candidate evaluation |
| P0.6 Independent prospective evaluation | Freeze/grade and outcome contracts implemented; prior exposed dates not independent | Fresh matured labels, same-flight incumbent comparison, per-head/horizon precision/calibration |
| P0.7 TravelPlex integration | Local real HTTP service and synthetic itinerary/advisor regression green | Authorized real anonymous/consented itinerary, GDS workflow and partner validation |
| P0.8 Privacy/security/hosting | Internal auth/data-minimization and regression evidence | Real commissioned partner-approved hosting, permissions, retention, incident controls |
| P0.9 Advisor trial | Fixed daily workload metrics, human review software | Actual advisor trial, utility/false warnings, agreed acceptance and customer authorization |

No nine P0s certified end-to-end. This is not a claim that nothing is implemented. P1 feature engineering materially advanced, model research mixed, monitoring and reliability software tested; real deployment SLO/partner outcome still unmeasured. Internal verified historical research service is distinct from approved customer use.

## Deadlines and execution

Science freeze Sunday Dec 27 18:00 PST; code/evidence freeze Monday Dec 28 20:00 PST; hard TravelPlex delivery Monday Dec 28 23:59 PST (Dec 29 07:59 UTC). Exact parent [offline #52030409644](https://github.com/HKcode22/ReplitTranvr/actions/runs/52030409644) SUCCESS (count not re-read in this session); prior exact product [#52029652222](https://github.com/HKcode22/ReplitTranvr/actions/runs/52029652222) 925/925 and [#52029652153](https://github.com/HKcode22/ReplitTranvr/actions/runs/52029652153) registered preview SUCCESS. 178 previously reported completed historical full fits plus four calibrators, 24 ongoing intended plus two reproducibility refits, 12 newly configured; no invented results. Do not confuse fits, ensembles, software tests or checkpoints with customer acceptance. No routine owner command required for this batch. Paid source activation/rights/budget/Replit settings remain separate teammate responsibilities; no private conversation quoted here. Actual eight-day test cannot mature before hard delivery if started now; do not claim future test completion by deadline.

**New exact-head CI and measured new fusion metrics: pending.**
