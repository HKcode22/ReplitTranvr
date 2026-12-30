# UV022 Cycle 2: release acceptance report

Written 2026-12-29, brought up to date 2026-12-30 (release 112). The version you accepted is in commit
`32147897`. Nothing has been
collected in production yet, so no line below claims that real flights have proved it.

How to read the state words:

| Word | Meaning |
|---|---|
| built | code and unit tests |
| tested | run against a real database in CI or a rehearsal |
| installed | present in production and read back |
| populated | holds real Cycle 2 data (nothing does yet) |

## 1. Executable code

| Item | Value |
|---|---|
| Branch | `phase6b/uv022-clean-restart` of `HKcode22/ReplitTranvr` |
| Code commit | release 112, `f26b5f5a0168663705d82c7b958286189a56a7b9`. Later commits that change only documents do not change what runs |
| Backup clock code | `c3e73e554fcbb278da910f65764c82c488d8f259` (pin), `HKcode22/TravnrClockRelay` |
| Main | `7c17d960b1188ae5ef48dc0cb3021007d9402016`, not merged and not moved |

## 2. Tests (release 112)

| Check | Result |
|---|---|
| Node tests, local | 1,698 passed, 0 failed |
| Producer tests, local | 291 passed, 30 skipped |
| Governance and branch audit, local | passed, no unclassified file |
| CI on the released commit | see the newest `UV022 offline regression` run on the branch; a release cannot finish unless it is green |

## 3. Protected runtime admission

Every release runs the actor audit, later records and attestation jobs, and all must succeed.

**Open (checklist 154):** the pre-check of the paid job (run 52744532765) found
`V39_P5_REST_UNIT_PRICE_APPROVED` not set. Until you set it, every paid request is refused.

## 4. Budget, rights, stop switch and retention

| Item | Value |
|---|---|
| Signed calendar | manifest `4641c661...`, 31 run days, service windows 2 January to 14 February 2027 (UTC), 41,954 units |
| Unit ceiling signed for the cycle | 49,468, with a floor of 1,000 units never spent |
| Forecast actual use (24-hour requests paused) | 8,192 units for flight boards: 536 before the Jan 3 renewal, 5,352 in the next billing month, 2,304 after; plus outcome requests. Plan: 60,000 a month |
| Outcome requests | at most 640 units a day, signed; about 24 to 40 expected |
| Provider rights | `CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md`; position on kept values in `config/phase6b/reviews/provider-terms-position.md` |
| Raw provider data | deleted within 7 days (standard plan, no extended caching) |
| Kept records | coarse values under your Packet B decision; no airport, airline, flight number or exact time |
| Source access ends | 2027-02-17T06:00Z, 72 hours after the last service window |
| Stop switch | stage mode `disable` (command in section 9) |
| Backups | provider point-in-time recovery, 7 days, accepted as incidental copies |

## 5. What is on and what is off

| On | Off, on purpose |
|---|---|
| Airport draw, day preparation, board requests | 24-hour requests and records (items 14 to 16, 93) |
| 6-hour and 90-minute records, proofs, attestation | ADS-B positions (share-alike licence; item 18) |
| Outcome requests, matching and labelled bundles (6-hour records) | BTS data (terms not read; not collected) |
| 170 extra inputs in seven approved lists | Real gate-departure delay as a label (no lawful source yet; item 84) |
| Weather (NOAA), airport reference (OurAirports), FAA status for US airports | Licensed store for exact values (needs a plan that allows it; item 107) |
| Deletion of expired source data | Arrivals board and aircraft position (signed plan asks for departures; item 94) |
| Daily yield report and alarms | Model training (Phase 7B needs labelled rows) |
| Backup clock and stall alert | Hands-free start of Cycle 3 (section 11) |

## 6. Preservation and label paths

| Step | State |
|---|---|
| Paid response to source receipt | tested |
| 6-hour and 90-minute record written before its cutoff | tested; on real flights in a rehearsal |
| Attestation before the cutoff (required for any label) | tested; 2 of 2 in a rehearsal |
| Outcome request, send and capture | tested |
| Match and labelled bundle, no source value in it | on real flights with a moved clock (runs 52679850457, 52691469192); every label so far was "no change", so label quality is unproven |
| Record and label readable after the source is deleted | tested |
| Reason a record got no label | installed (table exists), empty |
| Final day's outcomes | source access runs 72 hours past the last service window |

One real flight has not yet been followed from payment to a dataset row (item 100).

## 7. What a record can hold

| Group | Count | State |
|---|---|---|
| Inputs in the signed record | 10 allowed, 6 filled | installed; the six were on 7 of 7 rehearsal records |
| Extra inputs beside the record | 170 defined | installed; rehearsals filled 107 of them at least once, up to 105 on one record; 63 never yet; no production row yet |
| Label: departure time revised by 15 minutes or more | 1 | tested |

Definitions: [UV022_FEATURE_DICTIONARY.md](UV022_FEATURE_DICTIONARY.md). What survives for training:
[UV022_WHAT_SURVIVES_FOR_PHASE_7B.md](UV022_WHAT_SURVIVES_FOR_PHASE_7B.md).

## 8. Missing features and scientific limits

- The label is a schedule revision, not observed delay. A model trained on it predicts whether the
  provider moves the departure time.
- Only 6-hour records get labels. 90-minute records are features without a label.
- Cancelled and diverted flights are held apart and never counted as on time.
- Records keep no airport or airline, so results cannot be split by them.
- History inputs are thin at the start of the cycle and fill as boards accumulate.
- Below 2,000 training and 500 validation labels, the export says "exploratory only".
- An outage cannot be made up: a request that missed its window is lost.

## 9. Running, stopping and recovering

Nothing is run by hand during the cycle. The clock jobs start the work; a failed run emails you.

Stop collection (safe at any time; nothing more is drawn or collected while the cycle is off):

```bash
gh workflow run phase6-private-transport-two-login-readonly-manual.yml -R HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart -f confirm=UV022_CYCLE_STAGE_NO_PROVIDER -f stage_mode=disable -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL
```

A stopped cycle can be switched back on (stage mode `enable`, with the same signed values) until
its last service window starts. Requests whose time passed while it was off are lost. This needs
the release after `32147897`.

| Symptom | Meaning | Action |
|---|---|---|
| Stall alert email | the wake has not run | check the two cron-job.org jobs are enabled; check the latest relay run |
| Yield alarm: nothing stored or preserved | records are not being written | read the failed job's error name; ask for a fix before the next day |
| Yield alarm: no outcome requests or none matched | labels are being lost | same, urgent: a label must be made within hours |
| Unit floor reached | shared units ran out | agree units with Mahid and Almurtada (item 83) |

Do not release code while a record waits for its outcome. `node scripts/uv022-release-gap.mjs`
says whether now is safe.

## 10. Monitoring in Cycle 2

- Dec 30 after 4 PM: the airport draw happened.
- Jan 1 before 9:45 AM: Day 1 was prepared; then the first records exist before their cutoffs.
- Jan 1 to 3: first attestation, first outcome request, first label.
- Jan 3 after 6:21 PM: units renewed.
- Every six hours: all approval switches are checked; a wrong one emails you.
- First week: extra-input rows exist; the coverage report runs; units match the forecast.
- Details: [UV022_AFTER_DEPLOYMENT_CHECKS.md](UV022_AFTER_DEPLOYMENT_CHECKS.md).

## 11. Cycle 3

Built and tested: dates by rule, airport frame read before the seed exists, a public randomness
seed, and one standing approval instead of a signature per cycle
(`scripts/uv022-cycle-successor.mjs`). Still to do before Cycle 2 ends on 14 February:

- generate and release the Cycle 3 files;
- store Cycle 3's protected values and role plan (done in a release, no signature);
- sign the standing approval once, after that code is final.

Cycle 3 is therefore not yet hands-free.

## 12. Owner's acceptance

Accepted by the owner in chat on 2026-12-29: "I ACCEPT EVERYTHINGFOR 91 ON THE LIST".

You accepted the text of release 89. The sections above now show release 112. Releases 90 to 93 (now `0073120f3ebe`) added destination
weather inputs, the automatic coverage counts, the missing-label report, the one-record trace and a fix
that lets a stopped cycle be switched on again. Nothing listed as off in section 5 was switched on.

## 13. Change after acceptance: Cycle 2 starts January 2 (Dec 29, release `168cf1712`)

By your direction and signature. It replaces the calendar row in section 4: manifest `4641c661...`,
31 run days, service windows 2 January to 14 February 2027 (UTC), 41,954 units, source access ends
2027-02-17T06:00Z. Airport draw Dec 30 after 4 PM; first paid request Jan 1 about 9:45 AM; units renew
Jan 3 about 6:21 PM. Same airports, same original random draw, same rules. Both real-flight tests passed
on the release before the switch (runs 52691469169 and 52691469192).

