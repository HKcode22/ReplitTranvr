# Eight-day extension and combined corrected FAA/weather fallback research

UTC 2026-12-27T12:34:27.842Z; Pacific Dec 27, 2026, 4:34:27 AM PST; parent 0fab6518c527040aff96718fbe7002ea9b2261aa.

Owner extends prior pilot milestones by eight calendar days: scientific freeze Jan 4 18:00 PST; code/evidence freeze Jan 5 20:00 PST; hard delivery Jan 5 23:59 PST. Current schedule in governance/PILOT_CURRENT_DELIVERY_SCHEDULE.md. Preserve old dates, experiments and artifacts; no change to UV022 or paid experiment controls. Prior exact 969/969 offline, 602 checkpoints, seven workflows green.

## Actual prior research receipt
Material60 source-conditioned job 161123627723 in run 52107828974 SUCCESS; four native fits 104438 train each and native reload parity. On 51878 development flights/5215 review slots, global shift vs reduced specialist isotonic Brier/captures: origin missing .09597851→.09463472 / 811→823; peers missing .08461219→.08548000 / 1301→1271; all FAA missing .09666961→.09503397 / 843→846. Available global shift vs global isotonic .08433488→.08447194 /1299→1302. Cancellation sibling not yet completed at inspection. Do not promote from exposed historical results.

## New experiment
Use exact corrected FAA 45-feature schedule cohort and archived IEM origin (18 features) and peer (13) METAR context. Fit four fixed LightGBM variants per target (45/63/76/52 features), including no-FAA weather fallback. One bounded public historical source reconstruction, two concurrent target workers, native weights + calibration maps and aggregate reports; no raw source vectors uploaded. Compare available inputs and all-FAA-missing stress on same roster, global vs condition calibration, paired day Brier and fixed review capacity. Jan-only calibration, 2025 train, Feb–Mar exposed development. No independent receiver receipt or true historical schedule proof; not full V3 retraining. Source-support floor can HOLD before fitting. New CI pending. No paid ADB, no live state changes, no customer records. Customer readiness remains HOLD.
