# UV022 I415/T412 — independent horizon, signed-source automation and receipt-grain protection
**Recorded:** 2026-12-19 20:22 PST. **Repository:** `HKcode22/ReplitTranvr`. **Only authorized branch:** `phase6b/uv022-clean-restart`.

## Verified predecessor
I414/T411 exact HEAD `e506a24cbf3c303a7ec6875e46d409338768039c`. [CI #50579208566](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579208566) completed successfully for Node (951 pass, 4 skip, 0 fail), disposable PostgreSQL 16, authentic prior-production PostgreSQL 16 SQL contracts, and original complete-main offline integration. This is predecessor evidence, not automatic evidence of the new I415 code.

## Actual I415 engineering
1. Extend the already existing complete-main coverage verifier from **12 to 15** structural source/worker anchors. Three previously unchecked original-main workflows are essential for reliable end-to-end independent operation: 
   - `.github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml` — original cadence, real separately signed T24 witness, owner-enable conditions and actual native worker.
   - `.github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml` — original signed SOURCE/POST read-only parent and stored-source child dispatcher. This does NOT authorize paid SOURCE.
   - `.github/workflows/phase6-nonpaid-source-day-prepare-publish.yml` — original separately reviewed nonpaid signed-day preparation/publication and original native executable.
   No new cron, provider, DB, GitHub owner, scheduler, or application workflow is introduced.
2. The existing shared post-mutation receipt projection allowed the `verified` field to be a boolean for a genuine single scientific member. It also allowed this same boolean alongside aggregate `selected` or `processed` counters, bypassing aggregate `verified<=processed` reasoning. Reject that wrong-grain aggregate receipt as `LANE_RESULT_INVALID_NO_REPLAY`; preserve a valid independent per-member `verified:true`. The same one path feeds bounded and continuous operators, so this protects SOURCE/PRE/POST/retention without an extra consumer or replay.
3. T412 regression asserts every missing or dormant inherited owner workflow is structurally refused and reports no scheduler/actor installation; separately asserts contradictory aggregate `verified` booleans never cause a second mutation.

## Real relay operational observation (read-only; separate protected startup stage B)
External existing `TravnrClockRelay` `ROLLING_ROOT` job [#50580038466](https://github.com/HKcode22/TravnrClockRelay/actions/runs/50580038466), job 156070937338, failed around 2026-12-20 04:18:36 UTC with `HOLD_INDEPENDENT_WAKE_TARGET_MAIN_DRIFT`. The protected job's `TRAVNR_APPROVED_TARGET_MAIN_SHA` was `7c17d960b1188ae5ef48dc0cb3021007d9402016`. A separate read-only GitHub branch and ref query reported actual `HKcode22/ReplitTranvr` main equal to this SHA, so **genuine main drift is NOT established**. The current unchanged external relay implementation groups HTTP non-2xx (including auth/scope failure) and true response SHA mismatch into the same hold. Root cause requires an authorized owner's read-only authenticated target GET status and relay credential-scope verification; **never alter code pin, weaken guard, force a replay or change external relay from UV022**. Existing distinct PRIMARY_BACKSTOP [#50580115262](https://github.com/HKcode22/TravnrClockRelay/actions/runs/50580115262) succeeded, but does not establish ROLLING_ROOT health or scientific operations.

## Required evidence stages
A. New I415 exact-head CI (Node, disposable PG16, authentic PG16 and complete-main) must pass before software acceptance.
B. Authorized owner must independently read protected role/catalog, signed code/calendar/rights, applicable STOP/budget, actual GitHub enabled workflow/relay execution and no-replay/rollback on main. The observed rolling relay hold remains open; do not treat a static automation check as current liveness.
C. Only lawful future real collection can produce new SOURCE originals, independently read-back T24/T6/T90 PRE and POST, rights-approved Packet A/B, 6 FIDS/4 NOAA/2 ADS-B/4 history authentic as-of observations, physical gate-out outcomes, timely density and prospective scientific yield. Missing stage-C observations are **not** stage-A engineering blockers.

## Governance and change scope
I415/T412, W215/H215, S044 continuation, and the Repair/Release register are updated with the four exact Git blob SHA pins in `CURRENT_GOVERNANCE/MANIFEST.json`. No change to main, pilot, paid collection, actual PostgreSQL, production roles, external clock, provider or scientific approvals. No false signed authority or source receipt created.
