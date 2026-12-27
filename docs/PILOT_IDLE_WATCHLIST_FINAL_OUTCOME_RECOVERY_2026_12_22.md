# Pilot grading recovery when no flights remain active — 2026-12-23T06:24:25.458Z

**Branch:** `pilot`; original source parent `ec90b04e5791735d58118518f5afc47473480756`. All tests run with synthetic fake sources.

## An operationally important coverage defect

The live cycle returned immediately when the active watchlist was empty. It called `gradeAll()` but skipped `finalPulls()`. This is particularly likely once a scheduled flight has left the active lookahead window, its trip has been removed, or the temporary synthetic watchlist is empty. The frozen prediction may still have a pending outcome whose proper final airport-board receipt arrives hours later. Without a final pull, it could be silently censored as `no-outcome` after three days. This understates the observed label denominator and makes apparent ML calibration, advisor captures and review capacity unreliable.

A second, smaller defect: `status/last-cycle.json` was written **before** grading and could permanently report `graded=0` even if a label was graded in that very cycle.

## Actual engineering

- Empty-active cycles now call `gradeAll` first, using existing board receipts to populate pending eligible frozen flights. If a pending flight has a scheduled arrival more than three hours old and has not been finally pulled, `finalPulls` fetches only its destination airport's required final board, then `gradeAll` again to grade the original score from that new source.
- When there are no pending due frozen scores, the idle cycle performs **no paid source requests** and only the local aggregate computation. Existing grading registration, source timing/identity rules and no-replay model hashes remain unchanged.
- `status/last-cycle.json` now contains the final result after grade operations.
- Two source-free integration tests: genuine synthetic 2-hour score frozen on a watched itinerary, watchlist removed eight hours later, later board retrieved and **same original frozen record graded**, no duplicate paid calls on repeated idle cycles; and an empty store/no watchlist has no API activity.
- The old score remains research-only; `qualifiedLivePrediction=false`; previous team weights and history are preserved.

## Why this matters for TravelPlex

A predictive ML experiment cannot report successful real-world ranking if most outcomes silently disappear when flights stop being watched. This change repairs outcome collection continuity for already-frozen predictions. It **does not** establish original BTS truth, commercial source rights, traveler permission, model improvement or readiness. Prospective label completeness and denominators should still be reported separately, and the protected deployment has not been commissioned.

## Prior exact-head evidence

`ec90b04e5791735d58118518f5afc47473480756` [offline #51265042155](https://github.com/HKcode22/ReplitTranvr/actions/runs/51265042155) **542 passed, 0 failed** and [Mahid + Almurtada synthetic advisor #51265042149](https://github.com/HKcode22/ReplitTranvr/actions/runs/51265042149) **90 passed, 0 failed**. Exact-head CI for this new change must be verified after push.
