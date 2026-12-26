# Travnr Pilot — Backup content integrity, recovery limitations, and customer readiness
**UTC:** 2026-12-26T14:40:43.394Z  
**Pacific:** 12/26/2026, 06:40:43 PST  
**Branch:** `pilot`, starting head `2a9f6f1fc94fe5e3491da2e6855ea52ea7bc758f`.

## Starting confirmed state
- Owner Replit Shell fast-forwarded `pilot` to `2a9f6f1`, then passed 916/916 native Node tests and the 567-report checkpoint validation.
- Replit experiment `--check` showed `ready=false`, `AERODATABOX_PROVIDER=apimarket (default)` rather than required `rapidapi`, the paid and original-retention flags false, `LIVE_BACKUP=none`, no local experiment store, and zero recorded experiment units. No actual paid or customer trials are established.
- Previous exact-head GitHub [offline #51962112545](https://github.com/HKcode22/ReplitTranvr/actions/runs/51962112545) SUCCESS on `2a9f6f1fc94fe5e3491da2e6855ea52ea7bc758f`. This does not verify the successor code.

## Verified from source: backup weakness
The prior `backupOnce` shortcut used `file size : rounded mtime` as its only local change identifier. Two different bytes with the same size and mtime could therefore be treated as unchanged without uploading, while the loop reported a successful backup. An upload could also be marked done without checking that the remote object actually contained the submitted bytes. If an earlier local manifest was corrupted, the code silently reset it. These flaws undermine durable experiment evidence and paid-ledger continuity.

## Implementation authored
1. `server/live/experiment.mjs`: use a SHA-256 digest of exact UTF-8 file bytes to decide when a candidate local backup file needs uploading. Legacy size/mtime entries migrate by reuploading, not by trusting old fingerprints.
2. Require a remote `get` after each changed `put`; compare the complete remote body digest before updating the success manifest. Refuse readback failure or changed body.
3. Refuse malformed persisted manifests instead of silently resetting them. Write the new SHA manifest using `.part` and atomic rename; continue not uploading the local manifest itself.
4. `tests/live-experiment.test.mjs`: adversarial same-size/same-mtime overwrite, corrupted/missing remote readback, corrupt local manifest and legacy migration cases.
5. `docs/LIVE_EXPERIMENT_RUNBOOK.md`: document precisely what the new integrity evidence does and does not prove.

## Scope and limitations
- The backup candidate directory allowlist is unchanged. A verified upload is a checked individual object, not an atomic snapshot, account-wide usage proof, or guaranteed absence of unbacked latest reservations after a VM crash.
- All backup candidates, especially frozen input/source facts, require an independent source-rights and expiry review before allowing long-lived remote storage. This change **does not** approve retention or the associated `PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED` flag.
- No actual provider calls, source observations, customer records, model fits, model promotion, Replit deployment, or real storage writes occurred in this engineering batch.

## Model findings retained, not re-tested
Prior independently reconciled 170 historical full fits plus four separate calibration fits remain the total. The latest eight-fit schedule-clock challenger on 51,878 exposed retrospective development flights worsened cancellation Brier (static 0.021268 vs challenger 0.021938) and Material60 Brier (0.095159 vs 0.095291); fixed 10% advisor captures fell 194 to 176 cancellation and 917 to 910 Material60. Scientific decision: **no promotion**. No claim of new model improvement this batch.

## TravelPlex/customer P0 review
| Item | Real evidence | Still needed |
|---|---|---|
| Schedule and operating identity | Code and synthetic tests | Original issued, received and durable real flight versions |
| Airline live status | Adapter and guarded feed | Approved real rights and original observations |
| Inbound aircraft | Original V3 weights, adapter safety | As-of registered/assigned aircraft, predecessor evidence |
| FAA and weather | Real bounded public originals plus historical studies | Actual flight-linked, cutoff-qualified sources |
| Cancellation and Material60 | Retrospective trained and measured models | Independent prospective calibration and operational acceptance |
| Frozen cohort | Scoring, grading and recovery code | Authorized prospectively frozen real cases and later independent labels |
| Itinerary, advisor, privacy | Teammate integration, internal human review | Partner/traveler authorization, approved host, privacy/retention commissioning |
| Customer benefit | None independently measured | Actual consenting advisor review, false-warning and intervention outcomes |

**Release remains `LIVE_CUSTOMER_HOLD`**. New source/ML experiment freeze Sunday December 27 at 18:00 PST, release code/evidence freeze Monday December 28 at 20:00 PST, delivery Monday December 28 at 23:59 PST. The deadline does not authorize unsafe activity.

## Test/evidence boundaries
New SHA/backups tests are authored but **successor CI is pending**. The prior 916-test result is the baseline, not the next code’s result. Preserve previous failures and check exact-head CI after commit. No Replit Shell changes required for this code change; users should not toggle payment or retention approval merely to make `--check` green.
