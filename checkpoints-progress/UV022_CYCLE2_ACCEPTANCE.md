# UV022 Cycle 2 acceptance record

2026-12-28. What this release does, what it does not, and how to run it. The exact released commit,
its CI runs and pins are the newest UV022 entry in
[the release register](../CURRENT_GOVERNANCE/TIERS/REPAIR_RELEASE_REGISTER.md).

**Verdict: ready to run a narrow Cycle 2. Not the full original design.** No real request has yet
become a record and a label in production; the practice runs did that on disposable databases.

## Running by itself

The relay wakes the branch about every ten minutes. No step below needs you.

| Step | State |
|---|---|
| Airport draw, due Dec 30 16:00 Pacific | on |
| Day preparation and publication | on |
| Board requests, 6-hour and 90-minute (first about Jan 1 17:45 UTC) | on |
| Records before the cutoff, then attestation | on |
| Outcome requests, matching, labels (6-hour only) | on; first about Jan 2 |
| Deletion of provider data on its deadline | on |
| Board requests, 24-hour | **paused**, no record path |
| ADS-B, forecast, history, aircraft, airborne | **not running** |

## Data paths

- **Record:** board response, temporary copy (deleted within 23 to 168 hours), banded record,
  proofs, attestation, stored as a Packet B fragment.
- **Outcome:** later request for the same departures, matched to the record, label, bundle of
  record and label. The bundle stays unchanged after the source copy is deleted (practice run
  52289671165).

## What is in a record

Six of the ten approved inputs and, at 6 hours, one label. Definitions, the four empty ones and the
limits: [UV022_FEATURE_INVENTORY.md](UV022_FEATURE_INVENTORY.md).

## Units, rights, retention

| Item | Value |
|---|---|
| Plan quota (read Dec 28, run 52307587100) | 56,687 of 60,000 left; units reset 2027-01-04 02:21 UTC |
| Source requests | up to 128 a day at 2 units (24-hour ones paused) |
| Outcome requests | up to 40 units a day |
| Signed daily ceiling and protected floor | 1,900 and 1,000 units |
| Shared with | the pilot, on the same key |
| Provider data | at most 7 days; [terms position](../config/phase6b/reviews/provider-terms-position.md) |
| Records end of life | research expiry 2027-06-30 (deletion at that date not yet exercised) |

## Stop

Switches the cycle off. Nothing draws or collects while it is off; records already kept stay.

```bash
gh workflow run phase6-private-transport-two-login-readonly-manual.yml -R HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart -f confirm=UV022_CYCLE_STAGE_NO_PROVIDER -f stage_mode=disable -f stage_settings=config/phase6b/cycle-02/stage-settings.json -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL
```

## Watching Cycle 2

| When (Pacific) | What should be true |
|---|---|
| Dec 30, after 16:00 | four airports drawn |
| Jan 1, morning | day 1 prepared; first request due about 09:45 |
| Jan 2 | first records; inputs filled; first outcome requests |
| Daily | report: records by airport and horizon, inputs filled, alarms |

The daily report needs its read-only login once (your step, needs `gh` signed in, from a fresh
clone of the released branch after `npm ci --ignore-scripts`):

```bash
UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-owner-report-reader.mjs --apply
```

The records and labels as one file for Phase 7B, any time after the first records (read-only;
test labels stay sealed):

```bash
UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-phase7b-dataset.mjs phase7b-records.jsonl
```

How much of what the boards showed became a kept record, by airport, carrier and route (counts
only; run it during the cycle, because the source rows it compares against expire within a week):

```bash
UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-coverage.mjs
```

## Recovery

- A bad release: pin the previous released commit and its role plan again (both in the register).
- A missed window is not replayed: requests and records for it are lost.
- The relay's managed cron jobs stay on. Their leases end Jan 17; renewal needs item 39.

## Proven on real flights, outside production

Rehearsal of Dec 28 (run 52329697480, 4 units, throwaway database, test keys): 7 of 7 due
flights kept before cutoff, all six inputs on every record, no source value inside any record,
records unchanged after the source was deleted.

## Not proven yet

- A real request, record, outcome and label in production.
- A real label: the rehearsal's flights had not left yet.
- A restart in the middle of a real window (only a killed worker on a disposable database).
- Deletion of kept records at their research end date.

## Open steps for you and the team

Items 39 (clock job token), 42 (report login), 78 (second key), 79 (billing page), 70 (product
use), 83 (shared units with Mahid and Almurtada), 6 (a new table for cancelled and diverted states
needs your yes, because it changes the production schema).

## Later

Cycle 3 items are marked **Cycle 3** in
[the remaining-work list](UV022_GOVERNANCE_REMAINING_WORK.md): history, revisions, weather detail,
aircraft, inbound, FAA restrictions, and an extended-caching plan. The API.Market gateway is
written and not selected by anything that pays.
