# Pilot — peer METAR network context, matched eight-fit study

**UTC:** 2026-12-27T00:02:23.005Z  
**Pacific:** 12/26/2026, 16:02:23 PST  
**Parent:** `b40bdb47deb6e948f7de822fba417818458860fa`

## Actual preceding work and independent direction

[Reference feature ML #52027779428](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779428) has both schedule and joint jobs running, Python contract tests passed; FAA archive preflight passed in joint; official BTS cohort reconstruction underway at inspection. [Parent offline #52027779365](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779365) SUCCESS. Neither 24 intended fits nor any new peer fits are claimed completed here.

## New experiment and implementation

Use 42 original IEM station-month requests (six known hubs × seven active months), no extra provider, no owner or AeroDataBox dependency. Compare nine static BTS columns + 18 own-origin T120 METAR columns (27) against 40 columns with 13 new peer METAR context fields. Every peer observation is selected relative to the SAME target's UTC scheduled departure minus 120 minutes and 30-minute publication proxy buffer, with maximum three-hour age at the buffered cutoff. Exclude own airport. Preserve missing and conflicting observations; five peers fixed, at least three known values before any min/max/fraction statistic. Coverage counts describe observed archive support, not clear conditions. Cold/moist surface proxy is not icing diagnosis. No identified tail, propagation path, true receipt-time or actual operational schedule version is asserted.

Training Jan/Apr/Jul/Oct 2025, calibration Jan 2026, development Feb–Mar 2026, same exact pinned source cohort. No Q2 outcomes in feature fitting or evaluation; April–June are excluded from active rows. Two concurrent target workers, LightGBM and CatBoost × two variants × cancellation/Material60 = eight intended full fits, or explicit zero-fit support HOLD. Fixed 50/50 ensembles and original all-scheduled advisor capacity, paired day-block descriptive Brier difference, AP, AUC, ECE, matched metrics. No independent assessment/promotion. Aggregate receipt and fit reports only, raw private vectors/weights excluded from upload.

## Boundaries and next proof

Peer weather test is a distinct environmental network context from prior FAA peer-network or destination weather research. Parent independent 24-fit run continues; new run adds eight intended fits without changing its code. Both use existing available-data research design, not paid or real customer tests. All nine end-to-end customer P0 acceptances still separate from retrospective research. No owner configuration needed, no paid calls, no activation or change to main/UV022. Science freeze Sunday Dec 27 18:00 PST; code/evidence freeze Monday Dec 28 20:00 PST; hard delivery Monday Dec 28 23:59 PST. Successor exact CI and fit artifacts pending.
