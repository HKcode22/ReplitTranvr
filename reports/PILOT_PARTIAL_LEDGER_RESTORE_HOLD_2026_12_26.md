# Travnr Pilot — Partial paid-ledger restore and spend-custody protection
**UTC:** 2026-12-26T14:42:37.785Z  
**Pacific:** 12/26/2026, 06:42:37 PST  
**Branch:** pilot, starting exact HEAD `70e366635a71757588da9deddc03c9b825d4f0aa`.

## Starting verified evidence
Prior [offline #51962667673](https://github.com/HKcode22/ReplitTranvr/actions/runs/51962667673) passed 919/919 Node tests with canonical checkpoint; the original matched teammate advisor workflow and public preview also passed at that prior head. No live provider calls or customer records were used.

Owner Replit previously verified a safe fast-forward and 916/916 tests, but the `--check` readiness output was `ready=false`: provider default was `apimarket` instead of `rapidapi`, both paid and original-retention authorizations were false, `LIVE_BACKUP=none` and local recorded experimental spend was zero. The new code does not activate those flags or call the provider.

## Reproduced source-level failure mode
`readExperimentState` could accept a persisted state with `scores/`, `frozen/` or `provider-originals/` remaining while `ledger/units-*.json` was gone or rewritten to zero. `unitsSpent` returned zero and the paid cap could be misinterpreted as having unused capacity. `restoreIfEmpty` also skipped Object Storage reconciliation when either the ledger or score directory existed, including a score-only partial local restore.

## Implementation
- `server/live/experiment.mjs`: before admitting persisted state, inspect the restricted local paid-evidence folder families. If actual retained paid evidence is present with zero recorded reservations, refuse with `LIVE_EXPERIMENT_LEDGER_REFUSED` and require operator/provider reconciliation.
- Same file: a local `scores/` directory and missing `ledger/` must refuse remote restore immediately rather than implicitly accepting a partial paid snapshot.
- Existing SHA-256 remote readback, total unit cap, one-worker lease and retention behavior remain unchanged.
- `tests/live-experiment.test.mjs`: exercised missing and zero unit ledger with frozen scores; refused restore without contacting bucket; original provider receipt missing ledger; positive matching charged ledger; and valid ledger-only pre-score reservations.
- `docs/LIVE_EXPERIMENT_RUNBOOK.md`: exact operator and evidence boundary.

## Customer P0, P1 and scientific boundaries
Historical total remains 170 independently reconciled full fits plus four calibration fits. The latest eight-fit clock features worsened retrospective development Brier and advisor captures; no model change/promotion or prospectively measured uplift occurred. P0 flight-original schedule/status, as-of aircraft, real receipt-qualified FAA and weather, frozen independent cohort, TravelPlex permission, licensed source storage, approved host and measured advisor utility remain unaccepted. This patch improves evidence custody and budget reliability, not model performance. Existing positive and negative teammate contributions are preserved.

**Release decision: LIVE_CUSTOMER_HOLD.** No paid API calls, real traveler data, customer emails, deployment or database work. New native exact-head CI is pending. Sunday December 27 18:00 PST science freeze, Monday December 28 20:00 PST code freeze, Monday December 28 23:59 PST hard delivery.
