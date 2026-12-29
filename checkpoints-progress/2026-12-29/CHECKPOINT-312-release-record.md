# Checkpoint 312: release record for Cycle 2's launch (item 33), 2026-12-29

Written by the assistant that built and released it. **Built, filled, tested and installed are
listed apart from accepted.** Acceptance is the owner's and has not been given in this file.

## The release

- Code: `c8b9a892217a46e87c9beb049d97d48516706361` (release 80); the relay pin was moved to it.
- Offline CI 52512045886: five jobs passed.
- Permissions compared with the reviewed baseline: identical contracts; role plan `0268c68b60e463b4ae46ae80145baed42ef7acfcfb17c5c99871675e770c4c91`.
- After release: actor audit 52512676546, later records 52512865896, attestation 52512996209,
  all passed. No provider request, no unit used.

## Installed in production

- Cycle 2 switched on: run 52510346998, manifest 058b5b34, calendar from 2027-01-06 UTC.
- Cycle package 52507881082; preservation row added 52508473400; calendar and cost loaded.
- Source access end 2027-02-18T06:00Z.
- Research tables, with the writer proven by a rolled-back write (52502728474).
- Extra-input lists approved: board (two), airport history, airport reference, FAA status.
- Login check 52514484763: both stage logins work; every login with an end date had already
  expired, so no working login expires during the cycle.

## Not in this launch

- 24-hour records: owner's decision. A flight with one could not have its 6-hour record attested.
- ADS-B inputs: share-alike licence, decided with product use (item 70).
- Real departure or arrival outcomes: the label is the schedule revision.
- Airport, carrier and route on long-term records: needs the Cycle 3 rights decision.
- Arrivals on the departure board: needs a new signed plan.

## Only real flights can show

Items 2 (airport draw, due Jan 3 4 PM Pacific), 3 (day 1 published), 6, 9, 10, 13, 22, 26
and 86. None is ticked. The first paid request is due Jan 5 about 09:45 Pacific with 24-hour
requests paused.

## Dates to watch

Cron lease ends Jan 17 (the owner extends it, or item 39 is finished). Quota resets about
Jan 3 18:21 Pacific; this cycle's plans need 5,840 units in that month and 3,592 in the next,
without the pilot branch's use.

## The remaining fields item 33 lists

- Database access: two stage logins verified read-only; the research writer can write only its
  four tables. Budget: signed cycle ceiling 49,468 units; monthly quota 60,000.
- Rights: `CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md`, bound into the signed package.
- Stop switch: `disable` stage mode (used 2026-12-29, run 52497668105, read back).
- No replay: one attempt per planned request; a failed one is not sent again.
- Relay: pin equals this release; the cron backup stays enabled.
- Retention: source content 7 days; the three expiry jobs are enabled by repository variable.
- Rollback: repin the previous release and its role plan; `disable`, then `turnover-restore` for
  the old cycle.
- Database rehearsal on this code, on real cutoffs: run 52512045310, six of six passed; 112
  extra inputs registered, 50 filled on the fullest test record.

Releases after this one add a unit-forecast script and documents only. The record path is as above.
