# UV022: work left before deployment

Updated 2026-12-29. **UV022 is not ready.** On your direction no paid Cycle 2 request may be made
before Monday 2027-01-04 Pacific. The old calendar (first service Jan 2 UTC) was switched off on
Dec 29 with nothing drawn, published or paid (runs 52497668105, then read back). **Cycle 2 is on**
with the replacement calendar (first service Jan 6 UTC, you signed it; switch-on run 52510346998,
read back). The first airport draw is due January 3 at 4 PM Pacific.
Dec 30 stays the engineering target. Production has collected nothing yet.
A rehearsal on real flights with a throwaway database passed on Dec 28 (run 52249415780).

"Before deployment" means: must work before that first request, or the data from those days is lost
and cannot be rebuilt. Checks that can only be made on real flights are in
[UV022_AFTER_DEPLOYMENT_CHECKS.md](UV022_AFTER_DEPLOYMENT_CHECKS.md).

Tick an item only when its proof exists. **written**: code and unit tests. **tested**: run against a
real database in CI. **live**: run in production and read back. **missing**: not built.

## The list is frozen (Dec 27)

90 items, 47 done, 43 open. Items 52 to 90 were added on Dec 28 on your direction
(section 9). Otherwise an item is added only when a test or a live run
shows a defect. Rewording and ticking are not additions. The long historical registers were not
read line by line, so this is a decision to stop widening, not a proof that nothing else exists.

Order of work, by what is lost if it is late:

1. **Lost for good if missing when collection runs** (items 2, 3, 9, 10, 12, 14, 16, 17, 18, 36, 47): features not captured
   before a cutoff, and outcomes not fetched within about a day.
2. **Needed for the data to be usable and trustworthy; can be finished while collecting**
   (items 6, 11, 13, 15, 22, 23, 24, 26, 27, 28, 29, 30, 31, 32, 33, 37, 38, 40, 41, 43, 45, 46).
3. **Needed before later dates** (items 25, 34, 35, 39, 42, 49): next cycle, clock renewal, research end,
   live confirmation.

## Open items by deadline (sorted Dec 28)

| Deadline | Items |
|---|---|
| Deferred by your Dec 29 decision | 14, 15, 16 (24-hour records) |
| Needed for the Dec 30 release | 6 (needs a production row). 33 done. 35's keys are reset and its jobs pass |
| Before the new calendar can run (section 11) | done Dec 29: signed, loaded, switched on |
| Only real production runs can tick them | 2, 3, 9, 10, 13, 22, 26, 86 |
| Engineering during Cycle 2 | 17, 18, 47, 49, 59, 64, 65, 69, 84 |
| Before Cycle 3 | 34, 56, 57, 58, 60, 61, 62, 63, 67, 68, 72, 73, 76, 77 |
| Your step or decision | 39, 42, 70, 78, 79, 80, 83 |

Launching without the 24-hour path (14 to 16) is a limited launch: Cycle 2 collects 6-hour and
90-minute records, labels the 6-hour ones, and collects nothing at 24 hours until that path is
built. Days that pass before then cannot be filled in later.

## 1. Dates that cannot move

- [x] 1. Cron-job.org clock jobs extended to Jan 17 08:00 UTC by you and read back (Dec 27).
      Extend again before then. These jobs do nearly all the waking; GitHub's own schedule
      rarely fires.
- [ ] 2. Airport draw, due Jan 3 16:00 Pacific under the new calendar (it was Dec 30). Runs on its
      own; read back that it happened.
- [ ] 3. Day 1 prepared and published before its first request, with room to fix a failure. With
      24-hour requests paused that is about Jan 5 09:45 Pacific; if restored, Jan 4 15:45.
      *tested; not live*

## 2. Outcome labels (largest gap)

Without a label a record cannot be used for supervised training. A label must be joined to its
record while the flight's identity still exists, about a day. Pieces exist (route draft builder,
signer and publisher, request, settlement, Packet B writer, all unit tested). No Cycle 2 settings
exist and nothing drives them.

- [x] 4. Packet B rules for Cycle 2 are stored and accepted by the signer. Kept from the flight:
      scheduled arrival, provider-revised departure, reported status; route and carrier are
      linked only. No stored field needs long-term rights.
- [x] 5. Outcome matching rules: the linking review is approved by you (Dec 27). Primary label:
      schedule revision. Real gate-out stays marked unknown (Amendment E).
- [ ] 6. Cancelled, diverted, unknown and not-yet-due stored as their own states, never "on time"
      (f.8 section 7.3 to 7.4; Phase 6B section 8). *written*
      Dec 28: a cancelled flight is held and never labelled; the matching job now logs how many
      records got each reason. Keeping that state beside the row still needs a new table.
      Dec 28: the table is built (`uv022_research.label_status`), one row per record and reason, and
      read by the dataset export. **Your step:** one command to create it. Tick when it holds a row.
- [x] 7. Settlement settings (scope, matching rules) are computed from the cycle's signed values
      by the attestation and outcome jobs, so nothing is typed per cycle. Rules check passed on
      the test database (run 52236339996).
- [x] 8. The outcome jobs build each day's requests from the published windows, sign and publish
      them. Proven on the test database up to publication and the matching rules (run
      52227966792). Sends nothing until item 9.
- [ ] 9. Outcome requests: 12 a day on most days (24 units), up to 20 (40 units), inside the
      signed 640 a day. A composed request was reserved, sent and captured on the test database
      (run 52236339996). Switched on Dec 27; no real request yet. Tick when the first real one is
      read back (Jan 2). *switched on*
      Dec 28: fixed a loss found by the practice run. A request due near UTC midnight is pushed
      to 00:15; a flight in that batch leaving before 22:15 was asked about too late to be
      labelled. Cycle 2's board windows sit on four-hour marks and were not affected.
- [ ] 10. Outcome request, matching and Packet B write run on their own from the wake.
      *wired; tick on the first real label*
- [x] 11. Recover outcomes when the source copy has expired. *written*
      Dec 28: matched after the source copy had expired (practice, run 52289671165).
- [x] 12. Practice run on a test database: PRE record, outcome request, label, Packet B bundle, no
      source value kept. Done with composed values: record, request, send, capture. Matching
      and bundle pass with fixture values (`production-contract-pg16.mjs`), not yet with
      composed ones: a test run cannot wait the hours between a flight and its outcome. Real flights
      (run 52249415780): 297 stored, 52 records, 4 of 4 followed cutoffs kept on time, one
      attested, one outcome request captured, no source value left. Fixed Dec 28: the signed review
      and settlement jobs asked for the fragment-reader login under a name with no secret and not in
      the role plan, so no label could have been settled. *partly tested*
      Dec 28: **done on the moved clock**: composed request, match, labelled bundle (value 1,
      observed), no source value in it (run 52289671165, `later-chain-to-labelled-bundle`).
- [ ] 13. Field check before anything expires: each planned feature and label is in Packet B or
      marked missing with the reason, and Packet B is compared with the full source view
      (coverage, label counts, missingness, by airport, carrier and route) (Packet B; f.8
      section 12). Known limit, read on Dec 28: long-term records hold times, reported status and a
      few weather, history and position values, and **no airport, carrier or route**. The 16
      pre-departure features are not the whole design. Keeping those three would need a new
      rights decision and new signed rules, before the cycle that should carry them. Full table:
      [UV022_WHAT_SURVIVES_FOR_PHASE_7B.md](UV022_WHAT_SURVIVES_FOR_PHASE_7B.md). The coverage
      comparison against the source view is *missing*
      Dec 28: the comparison is now `scripts/uv022-coverage.mjs` (seen, enrolled and kept by
      airport, carrier and route), passing on the practice chain. Labels cannot be split that way.
      Tick after it has run on real data.
      Dec 28: run on real flights in the rehearsal: 109 seen, 66 enrolled, 7 kept (run
      52329697480). Tick after it runs on a production day.

- [ ] 35. Attest each kept record before its cutoff (about 3 minutes after the write). Without
      this no outcome can ever be linked to it. The job now loops through the window and builds
      its own settings; it also could not have matched a flight without a leg ID (fixed).
      After your approval of item 5, set `UV022_PRE_ATTESTATION_INTENT_ENABLED=1`. *tested: practice run 52201603804 attested a kept record before its cutoff; switched on by you Dec 27; no real record yet*
      Dec 28: on real flights in a rehearsal, 2 of 2 attested before cutoff (run 52329697480).
      Tick on the first production record.
      Dec 28: **your step before Jan 1.** The attestation signing key stored in GitHub is empty, and
      the stored public halves of the proof, outcome and lane keys do not match the private keys
      on your Mac or each other. Until they are reset there are no record proofs and no labels.
      Two code defects on the same path are fixed (the records job refused every run, and was not
      given its day reviewer key).
      Dec 28, later: you reset the keys. On release `35ad9292` the actor audit (52430731238), the
      later records job (52433747387) and the attestation job (52433894439) all succeed. There was
      no record to work on, so no attestation in production yet. Two more defects were fixed on the
      way: the records job signed with a different day key from the one the cycle names, and the
      login check needed access it was checking was absent.
- [x] 36. No release while a record is waiting for its outcome: signatures are bound to the
      released code. Built Dec 28: `node scripts/uv022-release-gap.mjs` says whether now is safe
      (exit 3 with the time to wait for if not); every planned day leaves a gap. It is run before
      every release.
- [x] 37. Recorded Dec 28: only 6-hour records are labelled; 90-minute and 24-hour records are
      features only.

- [x] 51. **Found Dec 28: no label could have been made.** An answer counts only within two
      hours of departure, but requests went out three hours after each window, expired a minute
      after sending, only answers under ten minutes old could be matched, and one run matched 8
      flights. Fixed: windows are asked about in parts of up to 80 minutes as each ends, answers
      stay usable six hours, one run matches 32. Tick when the practice run that moves the clock
      past departure reaches a labelled bundle. *written*
      Dec 28: fixed and shown (run 52289671165).

## 3. The 24-hour horizon

**Paused for now (Dec 28):** no 24-hour request is sent, so no units are spent on responses that
cannot become records (`config/phase6b/paused-horizons.json`; empty the list to resume). Items 14
to 16 are therefore not part of Cycle 2's launch, and resuming later only covers flights still ahead.

2,048 of Cycle 2's 6,144 planned requests (4,096 units) are for it. Until item 14 is done their
responses cannot become records. The database role exists in the role plan; the job, its database
login secret and a reviewer key do not exist.

- [ ] 14. Build the 24-hour record path: its own witness step, enrollment and PRE record
      (f.8 section 5.2). The writer accepts 24-hour records only with that witness. *missing job*
      Dec 28: correction, a witness login secret and a reviewer key from November are stored (not yet
      checked). What is missing is a wake lane, the 24-hour review step and a practice run.
- [ ] 15. A 24-hour failure never blocks 6-hour or 90-minute records. *check with item 16*
- [ ] 16. Practice run for the 24-hour path. *missing*
      Dec 28: a probe run stops at the first step: the record producer leaves 24-hour flights out
      (run 52323815193). Building it needs a 24-hour packet with a signed witness review, the
      witness login, and a record lane that claims 24-hour work. Once built, switching it on is a
      release that empties the pause list (not practised); days already passed stay without
      24-hour records.
      Dec 28, sized: also the 6-hour and 90-minute producer, which today declares that no 24-hour
      observation exists and may not once one does. Left paused for the start of Cycle 2, because
      a fault there would cost the records that do work.
      24-hour records carry no label.
      **Defect found Dec 29 (by reading the code, not by a run):** a flight with a 24-hour record
      cannot get a label from its 6-hour record. Labels need the signing step before the 6-hour
      cutoff, and it refuses such a flight twice: the database function (migration V0131, "no
      T-24h witness") and `server/collection/pre-attestation.mjs` (accepts only records that declare
      no 24-hour observation). A missed signature cannot be made after the cutoff. Fixing it needs
      a new database function (your yes, it is a production change) and matching code. Until then
      24-hour requests stay paused. The packet builder exists (`server/collection/t24-producer.mjs`,
      accepted by the collector's readers in tests); nothing runs it.
      Dec 29: **why the path cannot be switched on by Jan 4.** A flight with a 24-hour record cannot
      get its 6-hour record attested, so it gets no label. Three places assume no 24-hour
      observation: the database read (V0131), `pre-attestation.mjs`, and the outcome association
      (`missingT24ReviewSha256`). An unapplied, untested draft of the database half is in
      `2026-12-29/DRAFT_t6_attestation_read_with_t24.sql`. **Your decision:** launch without
      24-hour records (the current setting).
      **Decided Dec 29: you chose to launch without 24-hour records.** Items 14 to 16 stay open and
      are not work for Cycle 2.

- [x] 38. Practice run for a 90-minute record. Passed Dec 28 beside the 6-hour one
      (runs 52276451918 and after).

## 4. The rest of the 16 frozen features

The frozen design (`REFERENCE/SCIENTIFIC_FREEZE_2026-11-22.md`) has 16 pre-departure features.
A Cycle 2 record keeps 3 flight values (scheduled arrival, revised departure, reported status)
and links origin, destination and carrier. **The other 10 are collected by no job.** A value not
captured before its cutoff cannot be added later.

- [ ] 17. Weather as known at the cutoff, 4 features (origin visibility and wind, origin and
      destination forecast category), stored with its time, never blocking PRE (f.8 section 10;
      Amendment E).
      Dec 28: origin visibility and wind are collected, signed and kept, under your existing rules
      (practice through to the labelled bundle, run 52321814598). The two forecast categories stay
      open: your rules allow them in the temporary snapshot only, and no forecast job runs.

- [ ] 18. ADSB.lol, 2 optional features (previous aircraft position), plus the airborne arrival
      estimate and the estimated take-off time as a second-grade label (Amendment E section C).
      *code exists; no job*
      Dec 29: a previous aircraft's position exists only at the moment; days without the job cannot
      be filled later from the live feed.
- [ ] 47. History, 4 features: previous turnaround, usual delay for the route and for the
      airport, airport congestion. Needs a reviewed source of past observations.
      *reader code exists; no source, no job*
      Dec 28: airport congestion is now filled from the departure board; the other three wait for a
      source of past observations (why, in the feature inventory).
      Dec 28, checked in the provider's specification: its airport delay statistics endpoint could
      supply airport and route delay without our own history, at 6 units a call (a board call is 2).
      It is a new request, so your signed plan and budget would have to name it.
- [x] 48. Confirm the signed Cycle 2 field rules allow these 10 to be kept. If not, new rules
      must be reviewed and signed before the features can be stored. Checked Dec 27: all allowed.

## 5. Running without you

- [x] 19. Deletion runs on its own. *live: read back clear about every 10 minutes on Dec 27*
- [x] 20. A failed or refused request does not stop the cycle. *read from the code: the outcome is
      recorded and the next request goes ahead; only an unresolved deletion failure stops requests*
- [x] 21. Provider balance checked about every six hours, free. *live*
- [ ] 22. Balance and yield also checked right after each paid request. *written*
      Dec 28: now also after an outcome request.
- [x] 23. Alerts for a finished day that kept nothing, an overdue request and an unpublished day.
      *written; GitHub's failed-run email*
      Dec 28: covered by `tests/uv022-collection-yield.test.mjs`.
- [x] 24. Recover a missed wake or dead worker without you (Amendment C+D). Today the next wake
      retries what is still due; a request past its window is lost. Needs a test that kills each step.
      Dec 28: each free step's worker was killed at every database call. All recover except one:
      death between marking a label write and making it (no replay, by design; the run fails and
      you get the email). A killed paid request is never re-sent.
- [x] 25. Load test of overlapping cutoffs at 1, 2, 4, 8 and 16 lanes (C+D section 8). *missing*
      Dec 28: claiming work is load-tested in CI at 1 to 16 lanes and 500 tasks (p99 12 ms,
      cutoff margin 170 s). The record write itself is not load-tested; in a session it runs every
      30 s, up to 16 flights a pass, inside a 3-minute claim window.
      Dec 28: the writing step measured through the session loop on a disposable database
      (run 52320688506): 32 and 96 flights on one cutoff all written on time, the last 176 and
      145 seconds before it.
- [ ] 26. The daily day-preparation, request, enrollment, proof and PRE jobs shown running in
      sequence on the real schedule with no manual command. *each tested; sequence not live*

- [ ] 39. Fix the relay's own lease renewal (it compares more fields than its audit does), so the
      cron jobs renew without your API key. Needs a relay change and its pins. *missing*
      Dec 28: relay fixed (PR 52). You set the secret at 13:48 UTC and dry run 52322003855 still
      shows one mismatch: clock jobs 8890475 and 8890476 at cron-job.org hold a different token.
      **Your step, by Jan 10** (leases end Jan 17): on cron-job.org, in both jobs, set the header
      `Authorization` to `Bearer ` followed by the same token you put in the secret.

- [x] 40. The daily report counts only the current cycle, by airport and horizon, and alarms on
      partial loss (`config/phase6b/yield-alarm.json`). Attested records are counted, and a count
      that cannot be read raises the alarm. *written*
      Dec 28: covered by the same tests and the practice run.
- [x] 41. The daily report also counts outcomes and completed label bundles. *missing*
      Dec 28: the practice run checks the label counts.
- [ ] 42. The daily report reads with its own read-only database login instead of the owner's.
      Needs a new production role, so your approval. *missing*
      Dec 28: script and workflow built and practised. Needs your one command.
- [x] 43. A job that covered only part of its work never reports plain success. Check each step's
      exit against a partly failed input. The record producer no longer reports success when its
      scan stops at a page limit (Dec 28); the other steps are unchecked. *partly written*
      Dec 28: `tests/uv022-partial-success.test.mjs` covers every job's exit rule.
- [x] 44. Measured Dec 27: dispatch to running job 8 s median, 26 s worst (107 jobs); clock wake
      to running job 24 s median, 88 s at 95%, 244 s worst (50 runs). Wakes are 6 min apart
      (10 worst); jobs stay alive 12 min and check every 30 s.

## 6. Rules fixed before any result is seen

- [x] 27. Targets and minimum usable samples per split, fixed Dec 28 before any outcome
      (`config/phase6b/reviews/scientific-criteria.md`).
- [x] 28. Splits by run day (20/5/6), carried on every kept row; boundaries tested.
- [x] 29. A flight or group stays in one split and one cycle. It may appear at more than one
      horizon, inside the same split (Phase 7B section 3). Proven Dec 28: the split comes from the
      run day, and no two planned days in any cycle cover the same departure time
      (`tests/uv022-one-flight-one-split.test.mjs`).
- [x] 30. Recorded Dec 28 (`config/phase6b/reviews/provider-terms-position.md`): your decision
      that Packet B, deriving coarse values before the source data expires, is the basis for keeping
      and training on them. The terms do not mention model training. No further email is sent.

- [x] 45. Accepted arrangement recorded Dec 28
      (`config/phase6b/reviews/review-and-safety-arrangement.md`): separate keys, all yours; review
      texts drafted by AI and adopted under your delegation; no independent signature.

## 7. Safety and records

- [x] 31. Backups: 7-day point-in-time recovery, accepted on your Nov 19 review as incidental
      recovery copies; login rotation written
      (`config/phase6b/reviews/review-and-safety-arrangement.md`). Not re-read from the console.
- [x] 32. A flight with no leg ID now takes the identity that can be labelled even if the
      provider marks it not private and not charter (before, its record could never be verified).
      Unit tested.
- [x] 33. Release register entry for every release, and one final acceptance record for the
      release that collects: commit, CI runs, approval pins, role plan, database access, budget,
      rights, stop switch, no replay, relay, retention and rollback (Phase 6B sections 9 and 10).
      Dec 28: register entry written for release 5dcb8980. The final acceptance record is left
      for the end.
      Done Dec 29: register brought up to release c8b9a892 and the record written
      (`2026-12-29/CHECKPOINT-312-release-record.md`). Acceptance stays yours to give.

- [x] 46. After the source copies are deleted, the kept records and labels still read back
      complete (Packet B). *missing; follows item 12*
      Dec 28: the labelled bundle reads back unchanged after source deletion (run 52289671165).

- [ ] 49. Kept records are deleted at their research end date. The deletion code exists; no
      workflow runs it (Packet B; Packet A profile). *code exists; no job*
      Dec 28: not due before the signed research end date, which cannot fall inside the cycle.
- [x] 50. A check that data actually landed, separate from a successful wake: the collection
      report counts requested and stored per day, flags overdue requests and emails on failure.
      The older unused `freshness.mjs` is left in place.

## 8. Before Cycle 3 (not before Jan 2)

- [ ] 34. Package, stage, turnover, preservation row and switch-on for later cycles from one
      standing authorization.

## 9. Your direction of Dec 28 (uv022-3.txt), point by point

The aim: keep as much useful information as the provider's terms allow, and release Cycle 2 on
Dec 30 without waiting for the whole redesign. **Release** is the Dec 30 release. **Cycle 2** means
built while collecting; records made before it lands do not get it. **Cycle 3** means before that
cycle starts. Every point of your file is either an item below or one of the earlier items in the
table at the end of this section.

### What is collected: counts and dictionary

- [x] 52. Count report: fields the provider offers, fields collected, fields stored, the 16 planned inputs, the 10 allowed long term, those actually filled, model columns, labels and record details, and every missing one with its reason. Taken from the database rules, the code and the protected readback; no record details or copies counted as information. **Release** Done Dec 28: [UV022_FEATURE_INVENTORY.md](UV022_FEATURE_INVENTORY.md).
- [x] 53. Inventory of provider endpoints and response fields from its published API specification. **Cycle 2** Done Dec 28: board record properties and unused ones are in the inventory.
      Not requested by any job: flight history, flight plans, aircraft details, airport delay and
      route statistics (the last two groups cost 6 units a call).
- [x] 54. Feature dictionary: definition, source, when it is knowable, rights and state for every built and proposed input, including the 50 provider-based candidates in your file. **Cycle 2**
      Dec 28: [UV022_FEATURE_DICTIONARY.md](UV022_FEATURE_DICTIONARY.md): the 16, the label and the 50.
- [x] 55. Comparison with the original design on main (database guide and atlas, historical feature store, as-of selection, audit script, Phase 7B, f.8) and CURRENT_GOVERNANCE: what was adopted, deferred or lost in the restart. **Release** Done Dec 28: inventory, "Compared with main"; the narrow record predates the restart, and nothing on main fed the history table.

### Inputs not in the signed 10 (new signed rules needed, so Cycle 3 records at the earliest)

- [ ] 56. Calendar and schedule: hour, weekday, weekend, month, scheduled duration. **Cycle 3**
      Dec 28: collected beside the signed records from Cycle 2 (hour, weekday, month, weekend,
      planned length), once you approve the file. Open for putting them in the signed records.
- [ ] 57. Change history: size, count and trend of time revisions, time since the last, status, gate, terminal and aircraft changes. Needs repeated observations. **Cycle 3**
      Includes prior cancellation tendency and counts of gate and terminal changes.
- [ ] 58. Airport and route facts from independent reference data: size, position, distance, domestic or international. **Cycle 3**
      Dec 28: the provider's departure rows carry the destination's position and country
      (published schema; not yet seen in a real response). Departures and delays by destination
      country are kept as extra inputs. Distance and airport size still need a reference file;
      OurAirports is public domain and downloading it needs your yes.
      Dec 29: built and approved: distance, domestic or international, and both airports' size,
      runways and elevation, as extra inputs (`config/phase6b/extended-features-reference.json`).
      *Tick after a production record holds them.*
- [ ] 59. Delay and cancellation rates by carrier, airport and route over 1 to 60 days, delay spreading and network effects. **Cycle 2 build, Cycle 3 records**
      Also the 1, 6 and 24 hour airport and route windows of the original design. Dec 28: only the
      part inside one board is filled (previous hour and three hours, extra inputs).
      Dec 28, later: airport history over 6 hours, 24 hours and 7 days is built from boards already
      bought, including the after-departure boards of the outcome requests
      (`config/phase6b/extended-features-history.json`, its own approval, table `board_summary`).
      Open: the 1-hour window, route and carrier-airport rates, anything beyond 7 days.
      *released as `69d77b7b`; proven on a disposable database (run 52433372022); not yet stored in production*
      Dec 29: longer windows need no new capture. The board counts are stored with their times, so
      14 and 30 day airport rates can be worked out later from `board_summary` as of any record.
- [ ] 60. Fuller weather: gusts, direction, crosswind, ceiling, temperature, dew point, pressure, rain or snow, storms, report age, and both forecast categories kept long term. **Cycle 3**
      Dec 28: temperature, dew point, wind direction and speed, gust, visibility, pressure, ceiling,
      rain or snow, storm, fog and report age are collected beside the records. Open: crosswind and
      the two forecast categories.
      Dec 28, later: forecast wind, gust, visibility, ceiling, rain, storm and fog for the scheduled
      departure time, temporary and probability groups kept apart, and a rough crosswind when the
      board shows a runway (`extended-features-2.json`, needs your approval). Open: putting weather
      in the signed records. *released as `69d77b7b`; proven on a disposable database (run 52433372022); not yet stored in production*
- [ ] 61. Aircraft: registry facts, tail history, use, previous-flight delay and turnaround. Needs arrival boards, which cost units. **Cycle 3**
      Dec 28, **correction**: arrivals cost no extra units. One board request is 2 units whether it
      returns departures, arrivals or both (provider specification 1.15.4.0 and pricing page); ours
      asks for departures only. Arrivals would give incoming delays and could fill the signed
      `turnaround_bin`. The direction is written into your signed 31-day plan, so changing it means
      rebuilding the Cycle 2 package, your signature and a switch off and on. **Your decision.**
- [ ] 62. Inbound aircraft: position, speed, height, distance left, arrival slack. **Cycle 3**
- [ ] 63. FAA ground stops and delay programs for US airports. **Cycle 3**

### History and existing data
      Dec 29, correction: BTS publishes months later, but a record keeps no airport, carrier or
      flight identity once the source expires (7 days), so BTS rows cannot then be matched to
      individual records. BTS can still supply airport history. Per-flight BTS labels need the
      identity kept, which is the Cycle 3 rights decision (item 70).

- [ ] 64. BTS flight history for US airports. It is published late, so it is never treated as known at an earlier cutoff. **Cycle 2 build, Cycle 3 records**
      Dec 29: FAA airport status is live; a day not captured cannot be assumed recoverable. US
      airports only (4 of the 20 drawable).
      Dec 29: built: ground stops, ground delay programmes and general delays at US airports are
      noted as extra inputs, read in the background so a record is never delayed. Approval set
      under your Dec 29 delegation; remove `UV022_FAA_APPROVED_SHA256` to stop storing them.
      *Tick after a production record holds them.*

- [ ] 65. Fill the empty `historical_feature_store`: warm-up, as-of selection, minimum support and publication times (f.8 section 12.2.1); nothing backdated. **Cycle 2**
      Dec 28: the signed store is still empty. The extra-inputs history is separate from it: only
      windows ended and read before the record, at least 20 departures for a share, nothing
      backdated. Airport counts are kept from the day you approve the file.
- [x] 66. Get more out of responses already paid for before buying more requests. **Cycle 2**
      Done Dec 28: 36 more inputs from the same departure board and 12 from the weather report
      (`config/phase6b/extended-features.json`), proven on a disposable database: stored, read back
      and expired, 32 filled on one made-up record (run 52419851041). Production needs your two
      commands (tables, approval).
      Dec 28, later: 39 more from the same board and weather reports (`config/phase6b/extended-features-2.json`):
      predicted times, runway, gate and belt presence, clock offset, delays just before at the same
      gate, destination and airport. Approved separately. *released as `69d77b7b`; proven on a disposable database (run 52433372022); not yet stored in production*

### Keeping data and rights

- [ ] 67. Retention rule for an extended-caching plan: a licensed store that keeps airport, carrier, route and times while subscribed, with a separate long-lived derived table. The seven kinds of data in your file are marked apart. **Cycle 3** *missing*
- [ ] 68. Independent data (NOAA, BTS, FAA, ADSB.lol) kept as exact numbers, not bands, and not put on the provider's deletion clock. **Cycle 3** *missing*
      Dec 28: NOAA values are now kept as exact numbers beside the records. Open: BTS, FAA, ADSB.lol.
- [ ] 69. Each independent source's own terms checked before use, including the ADSB.lol database licence. **Cycle 2**
      Dec 28: NOAA, the only one Cycle 2 uses, read (`config/phase6b/reviews/independent-source-terms.md`).
      Open: the ODbL text, BTS and FAA, before any of those is turned on.
      Dec 29: ODbL summary and ADSB.lol's licence statement read; FAA policy page read; BTS page
      refused the request (`config/phase6b/reviews/independent-source-terms-2.md`). ADSB.lol is
      not turned on for Cycle 2 because of share-alike (items 18, 62).
- [ ] 70. Basis for commercial product use of kept data. Training rests on your Packet B decision; product use is not decided. **Your decision**
- [x] 71. The current retention rule stays until a successor is approved and tested, and records already made are not extended (`config/phase6b/reviews/provider-terms-position.md`). No hashing or renaming is counted as making provider data ours. **Held**

### Code that limits what can be added

- [ ] 72. A versioned feature dictionary in place of the 16 names fixed in `pre.mjs`, the bands in `packet.mjs`, `preservation-row.mjs` and `research-baseline.mjs`. A new input should not mean rewriting the checks. Each cycle keeps its frozen version. **Cycle 3** *missing*
      Dec 28: versioned dictionary written and held to the code by a test. The code still uses its
      own fixed names and bands, because your signed rules bind them; changing those needs new rules.
      Dec 28: the extra inputs come from a versioned registry file, so a new one needs no database
      or check change. The signed 16 names are unchanged.
- [ ] 73. Review of duplicated approvals and checks; remove those that rights, safety and data integrity do not need. **Cycle 3**
- [x] 74. A missing or failing optional source never blocks the record (unit tests `F026/F048`, `uv022-derived-features`). **Held**
- [x] 75. A missing value stays missing; nothing is filled with a typical value (unit test `F026 S005 S029`). **Held**

### Provider, plans and budget

- [ ] 76. Provider profiles for RapidAPI and API.Market: gateway, headers, quota reader (`aerodataboxLimiter_v3.ts`), request and receipt identity, both runtimes, retention rule. Offline tests and free checks first; no automatic account switching. **Cycle 3** *missing*
      Dec 28: gateway and headers written and tested (`server/collection/marketplace.mjs`), RapidAPI
      unchanged and the default. API.Market reports quota through its usage API, so that reader
      waits for a real key. Nothing in the paid path selects API.Market.
      Dec 29: the quota reader cannot be finished against real headers without a key (item 78).
- [ ] 77. Unit forecast covering both branches, so shared units cannot run out unseen. **Cycle 3** *missing*
      Dec 29: UV022's half is built: `scripts/uv022-unit-forecast.mjs`, from the signed day plans.
      With 24-hour requests paused and 40 outcome units a day: 5,840 units in the billing month
      from Jan 4 and 3,592 in the next, of 60,000. The pilot branch's use is not in it.
- [ ] 78. Second key stored apart as `AERODATABOX_API_MARKET_KEY`, for UV022 and for the pilot's environment. The existing key is not touched. **Your and Mahid's step**
- [ ] 79. Your plan's price, name and auto-renewal read on the RapidAPI billing page. The January date is when units reset. **Your step**
- [ ] 80. Cycle 3 plan chosen from rights, quota and both branches' use, including whether the direct Growth plan can be bought. **Your decision before Cycle 3**

### Team work

- [x] 81. Pilot engineering reviewed for reuse: national feed, live feed, inputs, retention, FAA registry, per-day indexes, PRs 1124 to 1127. **Cycle 2**
      Dec 28: [UV022_PILOT_REUSE_REVIEW.md](UV022_PILOT_REUSE_REVIEW.md).
- [x] 82. The pilot's 163 saved columns checked for which are truly knowable before the cutoff. **Cycle 2**
      Dec 28: by group, from the pilot's own qualification: none is taken as proven before a cutoff (review, "The 163 saved columns").
- [ ] 83. Agreement with Mahid and Almurtada on shared units and records, so the same boards are not bought twice. A top-30 US feed is a sample, not the whole country. **Your step**

### Outcomes, proof and release

- [ ] 84. A lawful source of real departure and arrival outcomes (BTS for US, others to find), kept apart from the schedule-revision label. **Cycle 2**
- [x] 85. Every added input proven end to end: there before the cutoff, signed, right meaning, readable after the source is deleted, joined to its label, no leakage or duplicates, with a coverage report. **Release for the six inputs, then each addition**
      Dec 28: busyness, visibility and wind proven through to the labelled bundle (run 52321814598); the older three are on production records. Stays open for later additions.
      Dec 28: on real flights (run 52329697480) all six filled inputs were on 7 of 7 kept records,
      attested before cutoff and unchanged after the source was deleted. Any input added later
      needs the same proof.
- [ ] 86. Phase 7B reads the labelled bundles into a dataset, with present and missing counts per input, airport and horizon. **Cycle 2** *missing*
      Dec 28: `scripts/uv022-phase7b-dataset.mjs` writes one row per record with its label and
      counts present and missing inputs by horizon and split; test labels stay sealed. Records hold
      no airport, so there are no airport counts. Passed on the practice chain (run 52324103139);
      tick when it has read real records.
      Dec 28: it read 7 real records (run 52329697480). Open only for the airport split, which
      the records cannot give without a new field rule.
- [x] 87. The daily report counts which inputs records hold and raises the alarm if one stops arriving. **Release** *written*
      Dec 28: report and alarm in this release.
- [x] 88. `npm audit`: the 3 findings (1 low, 2 moderate) read and recorded. No forced upgrade. **Release** Done Dec 28: all three are in test tooling (vitest, its mocker) or a Windows-only development server (esbuild); none runs in collection.
- [x] 89. A plain list of what Cycle 2 does without, for your decision. **Release** Done Dec 28: inventory, "What Cycle 2 does without".
- [x] 90. `UV022_WHAT_SURVIVES_FOR_PHASE_7B.md` updated to match this release. **Release** Done Dec 28: updated with the inventory.

### Points that already had an item

| Point in your file | Item |
|---|---|
| Weather in records; the later step that passed no extra inputs | 17 |
| Busyness, turnaround, airport and route delay | 47 |
| Previous aircraft position, airborne arrival estimate | 18 |
| Records hold no airport, carrier or route | 13 |
| Cancelled, diverted, unknown, not yet due | 6 (needs a new table, so your approval) |
| 24-hour horizon | 14, 15, 16 |
| Writer capacity, failure recovery | 24, 25 |
| Read-only report login and the command that failed | 42 |
| Lease renewal without your key | 39 |
| Next cycle starting on its own | 34 |
| Daily preparation, requests, records, attestation running unaided | 2, 3, 9, 10, 26, 35 |
| Final release report: SHA, checks, budget, what is on and off, limits, recovery, Cycle 3 backlog | 33 |

No new gate system, no clean restart, no merge of the pilot branch or into main: kept.

## 10. Your file uv022-4.txt, point by point

Read in full (5,546 lines). No new numbered items; each point sits under one above.

| What your file asks | Item | Where it stands (Dec 28) |
|---|---|---|
| Fix the three failed protected jobs | 33, 35 | Module loading and feature alarm fixed and released. Records and attestation: fixed, and both pass on release 35ad9292 with nothing due yet (wrong day key, a permission lookup); result of the rerun goes under item 35 |
| More than 16 features, and more from AeroDataBox | 66, 72 | 10 signed, plus the board, weather, history and airport lists you have approved. The tables are installed and the writer is proven; no production record yet |
| Arrivals, inbound aircraft, turnaround | 61 | Free in units, needs your signed plan changed |
| Weather: full values, gusts, ceiling, storms | 60 | Built, with forecasts and a rough crosswind |
| Historical rates, empty history store | 47, 59, 65 | Airport history from our own boards built and approved; signed store open |
| BTS, FAA, ADS-B, airport reference data | 58, 63, 64, 18, 69 | Airport reference data built and approved (Dec 29). BTS, FAA and ADS-B open; ADS-B code exists with no job |
| Replace the fixed 16 names with a registry | 72, 73 | Extra inputs come from registry files; the signed 16 are still fixed in code |
| Relax Packet B, keep more under an extended plan | 67, 68, 70 | Open; needs a plan that allows it and your decision. Cycle 2 keeps your 7-day plan |
| API.Market support, second key, both branches' units | 76, 77, 78, 83 | Gateway written; quota reader, key and agreement open |
| Real departure delay, cancellations, diversions | 6, 84 | Schedule change is the only label; it is not actual delay |
| 24-hour horizon | 14, 15, 16 | Paused; a limited launch |
| Phase 7B reads everything | 86 | Built; no production records yet |
| Report built, filled, tested, installed and accepted apart | 33, 52 | For the final release record |
| Finish, keep Dec 30, no new system | all | Kept |

Where the pasted advice is wrong or overstated:

- BTS and FAA cannot help Cycle 2 much: of the 20 airports it can draw, only KBUF, KDEC, KTEB and
  TJSJ are in the US.
- Extended caching is not permanent ownership. It lasts while subscribed. Your RapidAPI plan has
  7-day retention, so Cycle 2 records cannot keep airport, carrier or route.
- Mahid's estimate (about 149,400 of 150,000 units) leaves almost nothing for UV022.


## 11. Your direction of Dec 29 (postponement and audits), point by point

No new numbered items.

| What was asked | Item | Where it stands (Dec 29) |
|---|---|---|
| Switch the old calendar off safely and read it back | 3 | Done. Nothing had been drawn or held |
| Regenerate the dates with the original solver, not by adding days | 3 | Done: 31 days from Jan 6 UTC, same pairs and splits; all 20 paired airports still eligible |
| Keep the witnessed seed, nothing re-drawn | 25 | Done: the same seed, bound to the new dates |
| Sign, load and switch on the new calendar | 2, 3, 35 | Done Dec 29: signed by you, 31 day plans rebuilt, loaded, package installed, preservation row matched, switched on (run 52510346998) |
| Prove the research writer really writes | 6, 72 | Done: every table written and rolled back with the installed login (run 52502728474) |
| Failed extra-input writes must show | 33 | Done: an error on the run; the record itself is never affected |
| Cancelled, diverted, unknown, not yet due kept apart | 6 | Code done, including diverted and cancellation-uncertain; tick when production holds a row |
| Finish 24-hour records before collection | 14, 15, 16 | Cannot be finished safely by Jan 4: it would cost labels (item 16). Your decision on a launch without it |
| Weather, history, ADS-B, airport reference, FAA and BTS | 18, 47, 58, 59, 60, 63, 64, 69 | As in section 10. Airport reference: ten inputs from OurAirports, approved by you Dec 29 |
| Source access must cover the new calendar | 3 | Done Dec 29: it ended Feb 14, four days early. Moved to Feb 18, and the release check now refuses that |
| Final exact-release acceptance | 33, 52 | The calendar is on. The record is still to be written |

## Done

- [x] T-6h chain practice run: response, proof, enrollment, record, no source value kept.
- [x] Cycle 2 package with the no-leg-ID rules installed; no stored field needs long-term rights.
- [x] Cycle 2 preservation-rule row added (it was absent).
- [x] Cycle 2 calendar signed by you and switched on (run 52123038487). Switched off Dec 29 to be
      replaced.
- [x] Live rehearsal on real flights, 4 units, throwaway database (run 52249415780, Dec 28).
      Ask for another by raising `run` in `config/phase6b/live-rehearsal.json`.

## Not on this list

The Phase 7B training pipeline needs real labelled rows, so it cannot be finished before
deployment.

## Sources for this list

V3.9 current execution, the f.8 plan's section headings, gates and data sections, the frozen
feature review and field parity audit, canonical Amendment E, the failure-family catalogue,
Phase 6B, Phase 7B, precedence rules, most of Phase 5B, tier summaries, parts of Packet A,
Packet B and C+D. The long recovery, repair, causal and simplification registers (history of
past fixes), the source library and the implementation log were not read line by line, so this
list can still be missing something. The `server` and `scripts` files were swept for code that no
workflow can reach; that found items 49 and 50.
