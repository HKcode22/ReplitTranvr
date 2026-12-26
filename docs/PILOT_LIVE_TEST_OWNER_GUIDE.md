# Live test explained — owner/team guide (December 25, 2026)

**Current disposition: synthetic smoke test GO; real paid loop HOLD; external advisor messaging HOLD; customer release LIVE_CUSTOMER_HOLD.** Mahid's proposal to compare forecasts with real future flights is scientifically appropriate. His two commands do not perform that experiment: --dry-run injects made-up flight/weather, fake provider, fake clock and memory store. It exits after one cycle and discards data. It can prove local code/model loading, one fixture's T2 freeze, chain and advisor rendering; it cannot prove actual API access, source entitlement, correct real flight identity, actual model accuracy, T24/T6/T90 capture, durable storage or hosting.

## Architecture and files

| Stage | Code | Purpose |
|---|---|---|
| Entry | scripts/live-feed.mjs | Mode dispatch, paid/rights/email gates, local lease, interval, status |
| Watch | server/booking/store.mjs; server/live/feed.mjs | Private booking index or schedule-only watchlist; US domestic and lookahead filtering |
| Sources | server/live/aerodatabox.mjs; normalize.mjs; source-receipt.mjs | Airline board/status/history/aircraft, original response and clocks, budget reserve |
| Public weather | server/live/weather.mjs; faa.mjs; nws.mjs | NOAA METAR/TAF, FAA notices, IEM warnings/SPC |
| Features | server/live/inputs.mjs; server/ml/combined/features.mjs | As-of feature calculation; unqualified sources/missingness |
| Models | server/live/scoring.mjs; server/ml/combined/combined-model.mjs; models/combined/v2/manifest.json | V2 nine LightGBM components, three targets at 24/6/2 h; new research fits are not automatically loaded |
| Freeze | scoring.mjs; store.mjs | One immutable hash-chained prediction per admitted booked version/horizon |
| Advisor | alerts.mjs; server/advisor-server.mjs; server/booking/rules-engine.mjs | Research-only review and manual policy workflow; no ticket changes/outbound messages |
| Outcomes | feed.mjs; normalize.mjs; grading.mjs; frozen-review-capacity.mjs | Later provider proxy labels, abstention/censoring, coverage and descriptive Brier/AUC |
| Storage | store.mjs; lease.mjs | Local private files and local exclusive lock only; no distributed quota or durable-host proof |

## Safe shell verification (no real provider calls)

Do not blindly commit dirty Repl files. They may contain private data/configuration or unrelated work. From the existing Git checkout, inspect only git status; fetch pilot; use an isolated detached worktree for testing (not engineering delivery). Do not use reset/clean/stash or alter the existing checkout.

```bash
(
 set -Eeuo pipefail
 set +x
 umask 077
 git status --short
 git fetch origin pilot
 ROOT=$(mktemp -d)
 git worktree add --detach "$ROOT/pilot" origin/pilot
 cd "$ROOT/pilot"
 git rev-parse HEAD
 node --version
 env -u AERODATABOX_API_KEY PILOT_LIVE_PAID_AUTHORIZED=NO PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED=NO PILOT_ADVISOR_EMAIL_SEND_AUTHORIZED=NO ALERT_EMAIL_MODE=shadow node scripts/live-feed.mjs --dry-run
)
```

Expected receipt fields: SYNTHETIC_ONLY, passed true, model version travnr-combined-v2, nine components, horizons [24,6,2], exact saved-model artifact-set digest, watched/scored/frozen one each, chain ok count one, paidCalls 0, realFlightRows 0, independentOutcomeRows 0, prospectiveAccuracyMeasured false. This is not real performance. Node >=20 (CI 22). No new Replit secrets requested. Use existing credential custodian only for later reviewed scope. Do not share secrets, raw private paths, passenger names, PNRs or ticket data.

## Before a real prospective experiment

1. Mahid/Almurtada supply permitted provider/account, contract scope for collection and original retention, a current shared-account budget and a separate approved local cap; no paid requests from this research batch. Local lease and daily ledger do not coordinate other deployments or UV022.
2. Agree anonymous real public flight enrollment before outcomes, US domestic in supported airports/routes, exact airline-issued original schedule/version and original received aircraft/status/FAA/weather clocks; retain all eligible denominators, not only successful scores. No customer itinerary required for this science-only stage.
3. Freeze exact code SHA, actual model artifact digest, target definitions and feature availability, immutable pre-departure scores, exclusions, baseline and decision rule. V2 is current; compare newer candidate only after matched inference parity and review. T90 is not an implemented trained live horizon. Current freeze window is 15 minutes (H to H-15 min), not 45; the direct feed loop targets scheduled start slots and skips slots that pass while a cycle runs. Actual start times depend on the host and scheduler. Missed scoring windows are not backfilled. Real operational scheduling and retention remain open.
4. Prove durable approved private host/storage, independent exclusive admission and STOP, restart/no-replay, original custody and privacy. LIVE_STORE=replit is refused for mutation by current local-only lease design; older Replit Object Storage setup is obsolete for paid loop. No persistent deployment or secret access is assumed.
5. Only after reviewed owner/provider rights, budget and source/host proof: bounded one-cycle commissioning (not continuous unattended collection), verify original receipts, clocks, costs, one prediction and no outbound; stop on mismatch. No commands to enable paid/email in this guide. Email remains hard research-only even with flags. Grade-only is a local mutation over existing data, not a new source authorization.
6. Register fixed observation period, sample size/event needs and independent outcome source. Actual cancellation, departure >=60 minutes, DOT arrival disruption measured by horizon and known labels. Provider revised/runway times are not independently verified BTS gate-out. Report enrolled/frozen/graded/pending/censored/abstained/unknown counts, Brier versus frozen baseline, calibration, AUC only with enough positive/negative events, recall at fixed advisor budget. Eight days may be useful initial feasibility; not guaranteed sufficient, and after Dec 28 deadline. Never present synthetic or exposed retrospective as real prospective accuracy.
7. TravelPlex customer readiness additionally requires real consented itinerary, verified current policy/waiver/fare/seat evidence, approved advisor access and human acceptance; no bookings, emails or customer deployment from this trial.

## Current research reconciliation

Parent 9eb5ae698de9c8d6c75e7b88d31b32e73b0deafc native 858/858, zero failures/skips, 529 checkpoints; preview and combined-team fixture workflow success. T24 combined FAA/SPC #51840024204 independently read in #51863150361: SOURCE_COVERAGE_OR_VARIATION_HOLD_NO_FIT, T1440 positives train 355, calibration 14, development 132. Separate predeclared FAA-only versus static #51863150361 succeeded with eight real 104438-row fits, source coverage 87014/16038/30742 positive rows across roles. 154 cumulative recent full fits, four separate calibrators. Artifact 17878403515 SHA256 fbee584332d2c6ccae2301a4af49ae182e40480a66fdf5ba4cb0029c90c4a3b3; metric report not independently inspected here. No promotion. No new tier closure or P0 acceptance. Science freeze Dec 27 18:00 PST; code/evidence freeze Dec 28 20:00 PST; delivery Dec 28 23:59 PST. Eight-day experiment is a post-delivery evidence milestone if launched now, not a reason to fabricate acceptance.

## December 25 next bridge

[Real enrolled flight evidence cohort](PILOT_REAL_FLIGHT_EVIDENCE_COHORT.md) explains the new no-network fixed-denominator audit, actual receipt inputs and why synthetic tests are not the models. No fabricated flight inventory or prospective accuracy claim.

## December 25 cadence update

[Cadence repair and FAA group study](PILOT_T24_FAA_GROUP_ABLATION.md): new fixed start-slot calculation replaces the old sleep-after-processing loop. Skips elapsed ticks without catch-up requests; any reported cycle error holds the loop. Native successor CI required; no claim of guaranteed horizon coverage or live deployment.

## December 25 Pacific — local grade recovery without a paid key

`node scripts/live-feed.mjs --grade` now uses a provider-free local grading branch under the same exclusive filesystem lease. It does not read booking data, construct a paid client or fetch sources. It updates only local derived grading state from existing evidence; no independent outcome truth is certified. Do not confuse this with live collection or run it against an unapproved storage root. Native successor verification pending.

## Exact loaded model identity

New frozen records now bind the SHA-256 artifact inventory of the bytes actually parsed by the scorer. Grade receipts inherit that identity even if a newer package is installed. Same-name different-byte models do not pool direct metrics or review capacity; legacy records are explicitly unbound. This does not certify source rights, independent truth or model promotion. Native successor verification pending.

## Original airport-board schedule witness

When a due prediction uses an airport board rather than the direct flight endpoint, the filesystem feed now attempts byte-level readback of the already retained relevant board originals. A matching operating flight, route and exact departure/arrival schedule can be recorded as targetBoardScheduleOriginalResponse. This is a local schedule witness, not provenance for all merged fields, provider authentication or independent outcome truth. Missing or invalid originals remain unqualified and count as gaps; no extra paid request. Native successor CI pending.

## Grade receipt restart safety

Existing local grades are inspected before recovery. A matching retained grade can restore a missing completion pointer after a crash without another append. Conflicting receipts and completion pointers with no original grade are held out of derived outcome coverage and metrics; original status and history are preserved. Native successor verification pending. This is local receipt consistency, not independent truth.
