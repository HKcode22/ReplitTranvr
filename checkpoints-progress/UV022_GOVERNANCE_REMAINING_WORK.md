# UV022: production operation and remaining work

Updated 2026-12-31 UTC. **UV022 is deployed and Cycle 2 is switched on. None of the open items below blocks deployment.** **216 items: 119 done, 97 open.** Before launch: 0. After launch: 60. Before Cycle 3: 8. Later: 29. The launch requirements are the table below the dates.

| Term | When (Pacific) |
|---|---|
| Engineering acceptance target | Wed Dec 30, 2026 |
| Signed calendar switched on | done Dec 29 (run 52698897175), starts Jan 2 UTC |
| Airport draw and Day 1 publication | done Dec 30, 00:08 and 00:11 (07:08 and 07:11 UTC) |
| First paid request | Thu Dec 31, 3:45 PM (the first 24-hour request) |
| First service window | Fri Jan 1, 4:00 PM (Jan 2 00:00 UTC) |
| Last run day | Feb 14; source access ends Feb 17 06:00 UTC |

Sections A to D hold every open item. Section A was written for the run up to the first request.
Production started collecting on Dec 31 at 3:45 PM Pacific: by 5:16 PM, 28 of 28 requests stored their answers, 25 flights enrolled, 11 records preserved, none missed or quarantined (checkpoint 340). Before that it had collected nothing (as of Dec 31, 5 AM Pacific). Checks that only real flights can make are also in
[UV022_AFTER_DEPLOYMENT_CHECKS.md](UV022_AFTER_DEPLOYMENT_CHECKS.md).

Tick an item only when its proof exists. **written**: code and unit tests. **tested**: run against a
real database in CI. **live**: run in production and read back. **missing**: not built.

A new item is added for a shown defect or on your direction. Items 109 to 138 were added on
Dec 29 after a new audit of the code, the backup clock and the plan. Items 91 to 106 were added on Dec 29
on your direction, after a second reading of `uv022-4.txt`. They replace the former section 12
(`U4.01` to `U4.52`, commit `cc89758d`); where each went is in the table near the end.

## Launch requirements: what must be true before and during Cycle 2

"Tested" means unit tests or a throwaway database. "Real flights" means the rehearsal, which uses real
provider data and a throwaway database. "Production" means run against the real database. The first paid
request was Thu Dec 31.

| # | Requirement | Proven by | Proven where | Still open |
|---|---|---|---|---|
| R1 | Starts and runs with no command or signature from you | clock jobs, wake lanes; window open since Dec 30 00:00 UTC | the clock started every collection job by itself at 07:08 UTC Dec 30, all green (nothing due yet) | 141, 143 |
| R2 | Provider key and units are there | free check every six hours; `pilot` audit (item 83) | production | 142 |
| R3 | Records written before their cutoff | load test, 96 flights on one cutoff | tested, real flights | 100 (first real record) |
| R4 | Labels made and matched | label test, run 52679850457 | real flights, 3 matched labels, clock moved | 100 (first Cycle 2 label) |
| R5 | What is kept survives deletion of the source | kept records hold no source values | tested, real flights | 100 |
| R6 | A stall, a lost request or record, an unsure write or a safety stop emails you | stall alert; yield, label, input-source and safety-stop alarms; hourly watch for lost requests and records (item 155) | tested; six-hourly report in production; GitHub's failure emails seen in your inbox about a minute after a failure | none known |
| R7 | A safety stop can be seen and cleared | `uv022-safety-stop.mjs` (item 145) | check run in production Dec 30; clear tested only | none known |
| R8 | Cycle 3 follows without rebuilding | generator, standing approval | tested only | 125, 126, 127, 80 |

### The causes of lost data in UV001 to UV020, and what stands against each now

| Cause then | Rows | Guard now | Can it still happen? |
|---|---|---|---|
| A source row past its deletion limit blocked new paid requests | F015 | rows are due for deletion at 23 h, refused at 24 h; delete job ran at most 20 minutes apart in its last 100 runs | yes, if the delete job fails for an hour; now alarmed (R6) |
| An uncertain delete left a stop nobody cleared | F015 | new check and clear command (item 145) | yes, but you are emailed and can clear it |
| Scheduled jobs did not run | F001, F007, F034, F041 | two outside clock jobs, stall alert, daily report of overdue requests | yes for single wakes; alarmed |
| Records not written before the cutoff | F026, F027 | producer and writer rebuilt; load tested | unproven in production until Jan 1 |
| Optional inputs blocked whole records | F024 | a missing input never blocks a record (tests) | no known path |
| Paid request with no saved response | F003 | never replayed; counted and reported | yes, one request at a time |
| Too many requests at once (HTTP 429) | F016 | paced requests | possible; reported |

## A. Before the first request: what is still open

Each item says what is needed, how we know it is done, and by when. Times are Pacific.

| Item | What | Who | By |
|---|---|---|---|

- [x] 153. **Cycle 2 moved to start January 2 (UTC).** You signed; loaded and switched on Dec 29.
      Old calendar set aside (turnover run 52696509878, batch `0455210c`, restorable; it had no draws).
      New calendar, budget and read-back: runs 52697253687, 52697341749, 52697442824. Package
      52697557247 installed, preservation row 52697808771, release `168cf1712`, switch-on 52698897175.
      41,954 units, 31 run days to February 14.
- [x] 154. **Paid request job pre-checked and clear.** Dec 30, after you set the approval: run 52755139705
      opened every gate with nothing unmet, 0 due and 0 provider calls; run 52755144623 found all 18
      approval switches right, no safety stop, and 56,377 units against 920 scheduled before the Jan 4
      renewal. The outcome job is checked apart, in item 155. What was found first, run 52744532765:
      `V39_P5_REST_UNIT_PRICE_APPROVED` is not `1`, so every paid request would be refused. Every other
      switch and pin passed. It is your approval of the unit cost (2 units per request), on your Mac:
      ```bash
      printf 1 | gh secret set V39_P5_REST_UNIT_PRICE_APPROVED --env phase6-protected-runtime -R HKcode22/ReplitTranvr
      ```
      **Done when:** `UV022_SOURCE_PREFLIGHT_NO_PROVIDER` runs green (no request, no write).
- [x] 155. **Outcome job pre-checked, and lost data noticed within the hour.** Two gaps found Dec 30.
      (1) The outcome job's own admission was never run before something was due; a new step runs its real
      gate and signs in with its five logins, with no request and no write. (2) A missed request was looked
      for every six hours and a missed record only a day later; `scripts/uv022-hourly-watch.mjs` now looks
      every hour and fails, which emails you, when a day is unpublished, or requests, answers, records,
      attestations or outcomes are missing. *live*
      Dec 30, release 115: outcome job run 52761719525, every gate open, no request; watch run 52761723863, clear.
- [x] 115. **Clock's GitHub token stored.** Dec 30: GitHub accepts it, expires 2027-03-20 (token check
      run 52741991151). Correction: it is also what renews the two clock jobs, which lapse Jan 17, so it
      was needed, not only a warning. Renewal dry run 52742112910: both jobs renewable.
- [x] 83. **Shared units with `pilot`: audited Dec 29, no agreement needed to launch.** No GitHub job on
      `pilot` uses the provider key. Its client spends only when run by hand with
      `PILOT_LIVE_PAID_AUTHORIZED=YES`, defaults to the api.market marketplace, and caps itself at 1,200
      units a day. Even on your RapidAPI key at that cap for a month (36,000) plus Cycle 2 (about 5,800),
      use stays under 60,000. The six-hourly check emails you if units fall short.
- [x] 140. **End-to-end rehearsal on the collecting code.** Run 52654298230, Dec 30, success. One real
      board (59 records enrolled, 4 followed to their cutoffs and written on time), attestation, and one
      real outcome request sent and captured; extra inputs present on all 4 records (up to 100 of 170;
      the empty ones need earlier boards, a second reading, or weather and airport events that were not
      happening). **Not proven on real flights:** matching a label, which needs the flight to have left; it
      is proven on fixtures. Database was a throwaway. *real flights*
      **Added Dec 29: matching is now proven on real flights too** (run 52679850457, release 101). A real
      board whose flights had already left, on a clock started 12 hours back: 67 records enrolled, 8
      written before their cutoffs, 3 attested, 3 matched with the real outcome and exported with labels.
      All 3 labels were 0, as expected: the first reading already showed the final schedule, so this
      proves the machinery and says nothing about label quality. *real flights, moved clock*
- [x] 141. **Airport draw.** **Done when:** the draw job after Dec 30 4 PM shows a drawn day. **If it
      fails:** you get GitHub's email; nothing is drawn until fixed, and Day 1 is lost after Jan 1.
      Dec 30: done. Day 1 drawn 07:08 UTC (run 52700445354, `DAY_AIRPORTS_DRAWN`, 0 provider calls).
- [x] 143. **Day 1 prepared.** **Done when:** the daily report shows Day 1's requests published before
      9:45 AM Jan 1. **If it is not:** the report raises `DAY_NOT_PUBLISHED` and emails you.
      Dec 30: done. Day 1 published 07:11 UTC (run 52700800400: 192 queries signed, published and read back).

### Already done in this section

- [x] 139. **Old failures with no test.** Each of the 16 rows now has a test, a code reading or a stated
      reason in [UV022_OPEN_FAILURE_ROWS.md](UV022_OPEN_FAILURE_ROWS.md). F019 and F038 are tested; F023's
      lock does not exist. Four old rows (F008, F044, F045, F054) concern past releases or UV020 history and
      were not re-verified. Real closure stays with item 135. **Done Dec 29**
- [x] 91. **Your acceptance of the release that collects.** Read
      [UV022_CYCLE2_RELEASE_ACCEPTANCE.md](UV022_CYCLE2_RELEASE_ACCEPTANCE.md), then say you accept it, including what is off: 24-hour records,
      ADS-B, real departure delay. Needed by Jan 4. **Your step** **Done Dec 29:** accepted by you in chat.
- [x] 137. **Destination weather and forecast** (24 inputs). Records keep no destination, so it cannot
      be added later. Built and read from the live NOAA feed Dec 29. **Your step:** approve the
      input file (one command). *written* **Done Dec 29:** you approved the input file (variable read back, `d294fe428d1e…`). First real values come after launch.
- [x] 138. **Coverage counts kept before the source rows expire** (Packet B): seen, enrolled and kept by
      airport, airline and destination. The script existed but ran only by hand. Now the daily report
      job stores them. **Your step:** run the research tables command once more. *written* **Done Dec 29:** table installed by you; writer check 52652345761 passed and rolled back. First real counts come after launch.
- [x] 79. **Plan and units read by command** (free check, run 52653890194, Dec 30 01:15 UTC): 60,000 units
      a month, 56,397 left, renews 2027-01-04 02:21 UTC. Plan name and price, from your own statement in
      f.8: RapidAPI Team Ultra, $32, charged Sept 4. To repeat the check:
      `gh workflow run phase6-private-transport-two-login-readonly-manual.yml -R HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart -f confirm=UV022_AUDIT_PROVIDER_QUOTA_FREE -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL`
      A later charge itself cannot be read; item 142 shows it.
- [x] 144. **A stopped input source raises the alarm.** Found by the code audit: a weather or reference feed
      could stop and every record would still have its extra-input row, so nothing was reported, and those
      values cannot be fetched later. The daily report now counts each source and alarms when one is mostly
      empty (`extraSources` in `config/phase6b/yield-alarm.json`, test `uv022-source-alarm`). *tested*
- [x] 145. **A safety stop blocks collection silently.** If the delete job could not confirm a commit, the
      database refused every paid request until someone cleared it, nothing reported it and no tool
      cleared it. The daily report now checks and emails you. To clear a deletion stop, in Replit (it
      refuses while any source row is overdue):
      ```bash
      cd ~/workspace/uv022-run && git pull --ff-only && UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-safety-stop.mjs --clear-deletion
      ```
      *tested; the report ran in production Dec 30, run 52659711928: no stops, nothing late. The clear command has not been needed.*
- [x] 146. **Draw and day-preparation lanes run in production.** Dec 30, runs 52656106262 and
      52656178110: both reached the database and reported no day due, with no provider request. *production*
- [x] 147. **Whole-cycle counts.** Planned, asked, stored, enrolled, preserved and missed by study day,
      airport slot, horizon and split, printed by the daily report job (Phase 6B section 3).
      `scripts/uv022-cycle-counts.mjs`. *tested; its queries are not yet proven in production*
- [x] 152. **Copied flight times older than 6 days are blanked.** You ran it on Dec 29: 563 task, 316
      admission, 352 snapshot and 276 witness rows blanked, then 0 on a second run. The switch
      `UV022_BLANK_COPIED_TIMES=1` is set, and the check run 52679172250 shows 0 rows past seven days.
      It now runs by itself with the check about every six hours. No row was deleted.

## B. Happens by itself after launch, and can only be checked then

Nothing to build. Each ticks when real flights or a scheduled date show it. **These do not hold the launch.**

- [ ] 142. **Units renewed.** The provider month ends Jan 4 02:21 UTC (Sun Jan 3, 6:21 PM). On Dec 30:
      60,000 limit, 56,397 left. **Done when:** the free check after that time shows a new renewal date.
      **If the plan did not renew:** requests would be refused from Jan 3, 6:21 PM.
      Moved here Dec 30: the renewal comes after the first request, and 56,379 units cover the 536
      needed until then.
- [x] 2. Airport draw, due Dec 30 16:00 Pacific. Runs on its
      own; read back that it happened.
      Dec 30: done. Day 1 drawn 07:08 UTC (run 52700445354, `DAY_AIRPORTS_DRAWN`, 0 provider calls).
- [x] 3. Day 1 prepared and published before its first request, with room to fix a failure. With
      24-hour requests paused that is about Jan 1 09:45 Pacific; if restored, Dec 31 15:45.
      *tested; not live*
      Dec 30: done. Day 1 published 07:11 UTC (run 52700800400: 192 queries signed, published and read back).
- [ ] 6. Cancelled, diverted, unknown and not-yet-due stored as their own states, never "on time"
      (f.8 section 7.3 to 7.4; Phase 6B section 8). *written*
      Dec 28: a cancelled flight is held and never labelled; the matching job now logs how many
      records got each reason. Keeping that state beside the row still needs a new table.
      Dec 28: the table is built (`uv022_research.label_status`), one row per record and reason, and
      read by the dataset export. **Your step:** one command to create it. Tick when it holds a row.
      Dec 29: the table now exists (you ran the command). Nothing left for you; tick on the first row.
- [ ] 9. Outcome requests: 12 a day on most days (24 units), up to 20 (40 units), inside the
      signed 640 a day. A composed request was reserved, sent and captured on the test database
      (run 52236339996). Switched on Dec 27; no real request yet. Tick when the first real one is
      read back (Jan 2). *switched on*
      Dec 28: fixed a loss found by the practice run. A request due near UTC midnight is pushed
      to 00:15; a flight in that batch leaving before 22:15 was asked about too late to be
      labelled. Cycle 2's board windows sit on four-hour marks and were not affected.
- [ ] 10. Outcome request, matching and Packet B write run on their own from the wake.
      *wired; tick on the first real label*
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
- [ ] 22. Balance and yield also checked right after each paid request. *written*
      Dec 28: now also after an outcome request.
      Also covers paid units that produce no usable record, and repeated buying of the same board.
- [ ] 26. The daily day-preparation, request, enrollment, proof and PRE jobs shown running in
      sequence on the real schedule with no manual command. *each tested; sequence not live*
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
- [ ] 100. One real flight traced from the paid response to the dataset row: receipt, record, cutoff,
      signature, outcome, label, extra inputs, source deletion. Tick on the first one.
      Dec 29: the check is built (`scripts/uv022-record-trace.mjs`, run in Replit like the export).
      Jan 1, 4:12 AM PT: 30 of 30 records traced from paid request to stored bytes to record; 1,775 of 1,775
      rebuilt values equal. Left: outcome, label, source deletion.
- [x] 101. The daily report raises the alarm when records lack their extra inputs, so a stopped writer
      fails a run instead of staying quiet. Built Dec 29 (`config/phase6b/yield-alarm.json`,
      `extraInputs`). Tick when a production report has counted them. *written*
      Dec 31: the production daily report counted them and raised the missing-input alarm (run 53084446881).
- [x] 102. The first real extra-input row stored and read back in production. The writer was shown working
      with everything rolled back (run 52502728474); no real row yet.
      Dec 31: production daily report shows extra inputs stored for 20 of 21 records (run 53084446881).
- [ ] 116. **The daily report raises the alarm when a finished day asked for no outcomes or matched
      none** while records were being kept: the labels would be lost silently. Three error names, set
      in `config/phase6b/yield-alarm.json` (`labels`). Tick when a production report has counted
      them. *written*
- [x] 92. Extra inputs shown in real records: for each of the 170 (112 when this was written), how many records hold it, lack it, or
      could not have it, by horizon. The export now counts every registered input, including ones that
      never arrived (Dec 29). Splits by airport and carrier are not possible from the records (item 96).
      Tick after the first production day. *written*
      Dec 29 rehearsal on real flights (run 52534112487, four records): 82 of the 112 inputs then
      listed had a value on each record at most. The 30 empty ones: nine airport history (no earlier
      windows in a one-off run), six FAA flags (no events), two predicted times, four same-gate or
      previous-flight, four TAF and four weather or runway-wind values not reported, and one share of
      predicted lateness.
      Jan 1, 4:12 AM PT: done for the first production day, T-24h: the owner ran the data audit (29 records; every
      registered input listed with filled count and range). Board inputs 52 to 68 of 170 filled per record;
      weather, FAA, history and change inputs empty (checkpoint 353).
- [x] 112. **The backup clock keeps its schedules on.** GitHub switches off scheduled jobs in a public
      repository after 60 days without activity, which would have stopped lease renewal between
      cycles. The relay now re-enables its three scheduled jobs daily (relay PR 55, merged Dec 29).
      Tick after its first scheduled run. *merged*
      Dec 29: that merge also stopped the clock's UV022 wake for about 15 minutes until the approved
      relay value was moved to the new commit. Fixed; nothing was due.
      Dec 30: done. The scheduled run at 17:10 UTC ran the keep-alive step (run 52799452445). *live*
- [ ] 131. **A weekly report on what the data contains** (f.8 section 17.2): distinct airlines and
      destinations, share of airports, hours and days, late and cancelled events, from the history
      tables and the records. Aircraft chains cannot be counted, since no aircraft identity is kept
      long term; the report says so. Built Dec 29: stage mode `content-report` (last seven days, counts only). Tick when it has read
      real Cycle 2 boards. *written*
- [ ] 135. **Close the old open failure families with Cycle 2 evidence** (recovery register: F010
      collection, F017 uncertain reserved requests, F026 scientific yield, F033 timing, F034 and F041
      schedule reliability). Record for each what the first week showed. Engineering alone does not
      close them. All 36 rows are listed in [UV022_OPEN_FAILURE_ROWS.md](UV022_OPEN_FAILURE_ROWS.md). **First week of Cycle 2**
- [ ] 58. Airport and route facts from independent reference data: size, position, distance, domestic or international. **Cycle 3**
      Dec 28: the provider's departure rows carry the destination's position and country
      (published schema; not yet seen in a real response). Departures and delays by destination
      country are kept as extra inputs. Distance and airport size still need a reference file;
      OurAirports is public domain and downloading it needs your yes.
      Dec 29: built and approved: distance, domestic or international, and both airports' size,
      runways and elevation, as extra inputs (`config/phase6b/extended-features-reference.json`).
      *Tick after a production record holds them.*
- [ ] 63. FAA ground stops and delay programs for US airports. **Cycle 3**
- [ ] 149. After the first stored response, read the whole-cycle counts and check the planned column
      matches the signed schedule and no record is listed without a source request.
- [x] 157. **Local time agrees with the provider's.** Six places changed their clock rules in 2026 (British
      Columbia, Alberta, the Northwest Territories, Manitoba, Morocco, Cuba). None of the 20 airports the
      study can draw is in Canada, Morocco or Cuba (test on the signed pair selection), so no request is
      affected. The six-hourly check still fails if the running Node's rules go out of date. *written*
- [ ] 158. **Weather for 24-hour records.** On Dec 31 the weather job chose no airport because it looked
      only 9 hours ahead, and a 24-hour record is written 24 hours before its window. The first day's 24-hour
      records have no wind, visibility, METAR or TAF. Look-ahead is now 27 hours (release 136, *written*, test pins
      it). *Tick after a 24-hour production record written after the release holds wind and visibility.*
      Dec 31, 10:58 PM PT: weather collected and published for 4 airports (runs 53101765531, 53098220351).
      Jan 1, 1:30 AM PT: the 30 records of run 53119199900 hold no weather; all were cut before saving began.
- [x] 159. **Unverified PRE readback.** One readback at 4:40 PM Dec 31 was unverified (no replay, the write was
      acknowledged). Release 136 adds a fixed reason code to the tick so the cause shows next time. The record's
      final state needs the owner queries 02 and 03 (checkpoint 340). *Tick when the verified-task count equals the kept-record
      count, or the difference is explained by a named record.*
      Jan 1, 2:29 AM PT: one named difference. Run 53125744175: exactly one task is WRITE_STARTED_UNKNOWN with
      no receipt. It counts as not preserved and is never rewritten.

- [ ] 161. **The clock relay skipped wakes while a worker ran.** *Added Dec 31, 7:10 PM PT.* Workers are runs of
      the dispatcher's workflow, so a 12-minute worker made the relay answer ACTIVE_DEFERRED; records are written
      in a 3-minute window. At the 6:18 PM watch 14 of 24 due records were kept. Fixed and merged 6:55 PM PT
      (TravnrClockRelay pull 58, relay pin `d23b2e3`). *written, tested.* *Tick when live wakes dispatch while a worker
      is running and a day's kept share is read back.*
- [ ] 162. **Signed roster shards held, failing PREPARE and PRE ticks.** *Added Dec 31, 7:10 PM PT.* Runs
      53072627351 and 53072627829 (5:58 PM), 53077100857 and 53077101058 (6:38 PM): HELD_DOMAIN and HELD_SHARDS.
      The cause is not known: the code counted held shards without saying why. Release 137 reports a fixed
      SHARD_ code. *Tick when the code is read from production and the cause is fixed or shown harmless.*
      Dec 31, 10:05 PM PT: read as SHARD_T24_REGISTRY_CLOCK (runs 53091506515, 53091506440). A 24-hour list
      is valid until 1 minute after its last cutoff and stays stored longer; the reader called that held.
      Fixed: it now counts as elapsed. Tick after a day's runs show no held list.
- [ ] 163. **Boards dropped by one failed read before purchase.** *Added Dec 31, 7:10 PM PT.* Run 53077133222
      (6:39 PM): 2 of 4 members SOURCE_PREFLIGHT_UNAVAILABLE. Release 137 tries the read-only check three times
      and reports why. *Tick when production shows no such member, or the named reason is fixed. Also read
      whether those two boards were bought by a later wake.*
- [ ] 164. **Account for every due record of Day 1.** *Added Dec 31, 7:10 PM PT.* Per horizon: due, verified,
      missed, quarantined, never claimed. Includes the records behind the watch's 14 of 24 and the one
      unverified write (item 159).
      Dec 31, 10:20 PM PT, Day 1 24-hour records (run 53099659958): 64 planned, 62 requested, 55 stored,
      51 enrolled, 29 kept, 22 overdue and never written, 0 marked missed or quarantined. Left: the last
      requests of the day, the 4 stored and not enrolled, and why overdue ones are not marked missed.
      Jan 1, 2:29 AM PT (run 53125744175), 24-hour: 51 enrolled = 29 verified + 21 never claimed (still READY, no
      write) + 1 write unknown; 0 missed or quarantined by state. Left: the 4 stored and not enrolled.
      Jan 1, 4:12 AM PT: the owner audit shows 30 saved records, 29 verified: the 30th is the unconfirmed write.
- [ ] 165. **First 6-hour and 90-minute records read in production.** *Added Dec 31, 7:10 PM PT.* Due Jan 1
      10:00 AM PT and from 2:15 PM PT, with weather present and the margin before each cutoff.
      Jan 1: record sessions are 30 minutes from release e70f04b6, so a slow wake leaves no gap.
      Jan 1: also read origin and destination weather and FAA counts (checkpoint 348, FAA timing fixed).
      Jan 1, 2:50 AM PT: read before 10 AM: weather publishes, switches OK, units cover the schedule.
- [x] 166. **Private packets reach their deadline before the sweep deletes them.** *Added Dec 31, 7:10 PM PT.*
      Cause found at 7:30 PM (F069): the database did not recognise a lane readback that names a derived input,
      and counted each one as a missed deadline. No provider original was past due. Fixed in code as V0133
      (release 139); deleting ahead of the deadline is not needed. Closes with item 173.
      Jan 1: closed with item 173; the deletion run after V0133 reports no missed deadline.
- [ ] 167. **One definition behind every count.** *Added Dec 31, 7:10 PM PT.* Scope yield, extra-input and
      coverage counts to the active cycle, print the time and cutoff range, and separate not yet due, overdue,
      verified and unknown. Fixed in release 137: an unreadable feature count is reported, and the kept and
      attested alarm floor is 0.8 instead of 0.5.
      Jan 1: the hourly watch also prints records due and kept since the cycle began.
- [x] 168. **Test the monitoring itself.** *Added Dec 31, 7:10 PM PT.* In a disposable database, plant missing,
      late, duplicated and uncertain records and require the right alarm; alert if the hourly watch itself
      stops running.
      Include one test that an alarm email really arrives.
      Dec 31, 8:20 PM PT: alarms were never emailed (F071). Built: an alarm job inside the owner's wake and a
      "watch stopped" alarm; missing, late and uncertain records already have tests. Left: release, then read
      one real alarm email.
      Dec 31, 9:38 PM PT: released; the wake failed and named both failed watches (53095604208). Gmail showed
      no such email by 10 PM. Left: confirm one arrives, or send alarms another way.
      Confirmed: the email did arrive at 9:39 PM PT (my first search was too narrow). Left: the duplicated-record test.
      Jan 1, 2:39 AM PT: done. A real alarm email arrived (wake 53126752426).
- [ ] 169. **Counts hidden in public logs.** *Added Dec 31, 7:10 PM PT.* Some on/off flags are stored as GitHub
      secrets holding 0 or 1, so GitHub masks those digits in every count. Store the flags as variables.


### Numbered production repairs and scientific acceptance — added on owner direction, Dec 31 PT

These independently testable sub-items extend the linked existing work; parent items remain open until their own acceptance. P0 = immediate preservation/release risk; P1 = scientific reliability or quality. Candidate code is not production proof.

- [x] 176. **[P0] Per-task disposition for the 22 overdue records.** Related items: 164, 159, 162.
      Production report 53099659958: 51 enrolled, 29 preserved, 22 overdue; recent watch 53099659782 kept 6/16. Read-only reconciliation by original task, horizon, cutoff, state, proof/receipt and acknowledgment. Distinguish verified, expired unfulfilled, unresolved and quarantined. Reconcile totals; never replay an uncertain purchase or backdate a PRE record.
      Jan 1: the disposition report now runs in the daily audit (checkpoint 349).
      Jan 1, 2:29 AM PT: done. 29 verified, 21 expired and never claimed, 1 unresolved; total 51. Their cutoffs fell
      4:00-8:30 PM Dec 31, the hours of late wakes and held lists (items 161, 162). That is the likely cause, not
      proven per record. Dataset rule: a READY task past its cutoff is a miss.

- [ ] 177. **[P0] Actual worker-session and queue coverage.** Related items: 170, 161, 26.
      Producer 53099659818 cancelled; later PREPARE/PRE/attestation pending. Mode concurrency may replace a pending run even when cancel-in-progress is false. Candidate sessions last up to 30 minutes but exit after five failures. Measure actual first/last tick, uncovered seconds and queue delays, verify each due cutoff with disposable failure/overlap tests and live receipt evidence; no overlapping unsafe writes.
      Jan 1, 5:30-9:30 UTC: relay wakes every 10 minutes with no late one; record workers uncovered at most
      14 minutes, all inside releases. Left: the failure and overlap tests.
      Jan 1: a session no longer ends on repeated failure; it slows to one tick every 2 minutes (test pins it).
      Jan 1, 2:50 AM PT: a session that only fails (outdated approvals after a release) now hands over after
      11 minutes (checkpoint 350).
      Jan 1, 3:55 AM PT: the 2-minute pause after failures could use most of a 3-minute window; removed
      (checkpoint 351). Attempts take about 5 seconds.
      Jan 1, 4 AM PT: overlap and failure tests exist (checkpoint 352). Left: live T-6h receipts.

- [x] 178. **[P0] Narrow report-reader receipt access and 204 readback.** Related items: 175.
      Production watch shows boardsEmpty UNREADABLE; report had SQLSTATE 42501 on clean.phase5_http_non200_receipt_v39. Reviewed candidate grants only source_reservation_sha256 and http_status. Verify restricted reader has both columns and no unnecessary rights, test 204 vs non-204 and no receipt, confirm live report. Coordinate with items 173/174; do not run broad grants.
      Jan 1: granted and read live (run 53118986801). Left: the 204, non-204 and no-receipt test.
      Jan 1: database test added (tests/uv022-empty-answers-pg.mjs, in CI). Tick when CI runs it green.
      Jan 1, 2:14 AM PT: done. CI 53123638794 ran the database test green.

- [x] 179. **[P1] Bounded alarm census pagination.** Related items: 168.
      Prepared 45d853e6: first-page-only alarm lookup and incomplete heartbeat scan can hide failures. Test second and terminal pages, saturation, malformed/duplicate IDs, changing totals and job pagination; exact integrated CI and owner alarm readback required.
      Jan 1: released with page, duplicate and job tests. Left: one due live alarm check after 1:00 AM.
      Jan 1, 2:38 AM PT: done. A due live check read the census and raised the right run.

- [ ] 180. **[P1] Completed monitoring heartbeat.** Related items: 168.
      Prepared 7e700f79: queued, cancelled, stale, malformed, future and empty history cannot establish a healthy monitor. Verify completed job timestamp provenance, actual delivery and explicit trusted activation grace; a failed monitor is a heartbeat only, not a health success.
      Jan 1, 2:38 AM PT: the due check ran. Left: a watch-stopped alarm seen or planted outside tests.

- [ ] 181. **[P1] Alarm catch-up across missed wake windows.** Related items: 168, 161.
      Current alarmCheckDue accepts minute 30–39 only. Reproduce missed slot under delayed/absent wake; implement bounded catch-up with stable per-alarm identity and no unbounded notification spam; disposable time-grid tests plus real owner delivery.
      Jan 1, 4 AM PT: built and tested (checkpoint 352). Tick after a live read and a catch-up seen.

- [ ] 182. **[P1] Delayed failure and rerun alarm identity.** Related items: 168.
      Failure scan currently restricts run creation to 70 minutes, potentially excluding an older run that fails now. Use bounded completion-aware discovery with explicit incomplete-census alarm, deduplicate by run/job/attempt and distinguish cancelled vs failed. Verify delayed and rerun fixtures.
      Jan 1, 4 AM PT: built and tested (checkpoint 352). Tick after the release is read back.

- [ ] 183. **[P1] Bounded PRE roster reason evidence.** Related items: 159, 162, 171.
      Prepared ce3381f3: >384-character merged reason strings fail the validator entirely. Preserve fixed reasons, deterministic bounded shard details and explicit truncation; integrated regression and live held-shard diagnostics. Does not recover lost records.

- [ ] 184. **[P1] Unknown empty-provider aggregate stays unknown.** Related items: 167, 175.
      Prepared 9a966d41: readDayCounts previously summed NULL as zero. Verify permission denial, empty readable cohort, zero, positive and mixed/malformed cases; PostgreSQL and protected reader acceptance. Unknown stays null; not counted as a confirmed empty response.

- [ ] 185. **[P1] Extended-source denominator includes missing rows.** Related items: 92, 167, 168.
      Prepared 9a966d41: inner join removed missing extended_feature rows from denominator. New correlated EXISTS counts every eligible fragment once and only marks it held if a non-null source feature exists. Real PG fixture with absent, duplicate, null and present extension rows; compare live counts.
      Jan 1, 4 AM PT: real-database fixture added to CI. Left: compare live counts.

- [ ] 186. **[P1] Current-cycle attribution for feature and extended-source counts.** Related items: 92, 167.
      Active source links alone do not prove current manifest. Establish exact lawful task/fragment/manifest association; test two cycles, duplicate links, expired links and missing rows with current restricted reader. Separate eligible, present, missing, unknown by feature and source; no new broad grant.

- [ ] 187. **[P1] Current-cycle attribution for outcome label bundles.** Related items: 10, 13, 167.
      readLabelCounts currently counts derived_release_bundle_v39 without a manifest predicate; report role grants only packet_id. Verify actual schema and lawful original signed association before changing query/column privileges. Cross-cycle and duplicate-label fixture; compare with Packet B ledger and unique scientific row identity.

- [ ] 188. **[P1] Missing or malformed configured feature/source counts must not clear alarms.** Related items: 92, 168.
      assessFeatureFill and assessSourceFill currently ignore an absent configured key. Distinguish truly insufficient eligible support from missing/incomplete telemetry with an explicit cohort count; malformed present counts never silently clear. Candidate partial validation below; full cohort support test pending.
      Jan 1, 4 AM PT: fixture added; unreadable or missing keys already raise. Tick on green CI.

- [ ] 189. **[P0] Canonical release and evidence publication without pin drift.** Related items: 111, 172.
      Four detached engineering commits 45d853e6, 7e700f79, ce3381f3, 9a966d41 must be integrated in existing candidate, exact CI verified and published through coordinated safe-gap release. Do not change canonical head alone: dispatcher requires head===approved code. Read back canonical checklist, all approval pins and first protected wakes. No new branch, no main merge.

- [ ] 190. **[P1] End-to-end Phase 7B preservation quality census.** Related items: 13, 92, 100, 106, 131, 148.
      Produce current-cycle per-horizon counts of all frozen and extra features, missingness, independently sourced weather, history and aircraft-chain inputs, Packet B labels and eligibility. Confirm as-of provenance, rights, post-expiry readability, label linkage and train/validation/test boundaries. No new paid requests or retroactive scientific fill without authorization; existing individual build items remain authoritative.

- [ ] 191. **[P0] Prevent release-transition worker approval drift.** Related items: 177, 189, 35.
      Dec 31 10:47–10:49 PM PT: attestation run 53101765534, job 164438691396, five consecutive UV022_PRE_ATTEST_UNMET V39_P5_POST_APPROVED_CODE_SHA refusals, then session stopped. Exact approval refusal is correct; coordinate draining/settling old signed sessions, all PRE/POST and relay pins, no-provider verified handoff and next-wake readback. No loosened SHA checks or replay. Verify exact current head and protected run, and reconcile any affected due attestations. Root cause of pin mismatch beyond overlap is not yet verified.
      Jan 1, 3:55 AM PT: cause found: releases moved the POST approval before 20 minutes of checks. It now
      moves with the relay pin, and queued old-version runs are cancelled. Tick after a release with no refusal.
- [x] 195. **[P0] Keep the unverified record out of training.** Found Jan 1: the export included it. Built: excluded
      by name, and `uv022-owner-mark-unverified.mjs` writes a lasting note while the source link exists.
      *written, tested.* Jan 1: the owner ran it,
      `found 1, added 1`. The training program now also drops excluded records itself. Automatic marking is item 201.
- [ ] 196. **[P1] Say why each input is empty.** The audit now counts which raw fields AeroDataBox sent (update time,
      predicted time, revised time, gate, runway, aircraft). Tick when read from production and each empty input
      is marked as not sent, not yet possible, or broken.
- [ ] 197. **[P1] A zero delay input at 24 hours means "no revision yet", not "on time".** Every late-share and
      delay-step input of Day 1 is 0 while status is Expected. Record this in the feature dictionary and check
      the same inputs at T-6h and T-90m before any model uses them.
- [ ] 198. **[P0] No outcome has ever been bought.** Every outcome job from Jan 1 9 AM Pacific failed: the day
      drafted 16 requests, the publisher and purchase check allowed 12 and 36,000 bytes (the signer allowed 20).
      Limits raised to 20 and 80,000. *written, tested.* Tick when production shows a published supply, a bought
      outcome and a stored bundle. **Cycle day 1 records cannot be labelled** (see item 200).
- [ ] 199. **[P0] A failing outcome job must say why and reach the owner.** The three jobs printed one fixed HELD
      line, and about 56 failures raised no owner alarm. They now print a fixed reason code and place.
      *written, tested.* Left: an owner alarm when a day buys no outcome.
- [ ] 200. **[P0] A release voids the labels of records still waiting.** The match policy holds the code ID, so
      attestations made under an earlier release never match again. Until this is changed, release only between
      days. Changing it is a signature-rule change across the settlement reads, with a database test.
- [ ] 201. **[P1] Mark every unconfirmed record ineligible without the owner.** Needs either a database grant or a
      note written by the record writer. Seven writes were unconfirmed on Jan 1; run the mark command before
      their source links expire.
- [ ] 202. **[P1] Reports must count what was kept after temporary data is deleted.** Stored answers now count
      from the lasting binding (cycle counts and yield). *written, tested.* Left: the feature fill report counts
      only records whose source link still exists, and the owner query tells cycles apart by a shared expiry date.
- [ ] 203. **[P1] Private cleanup runs after its deadline.** Items become deletable only at their deadline and the
      cleanup runs every 10 minutes, so it is often late (20 at once at 6:48 PM Jan 1, then removed). Needs a
      database change (delete ahead of the deadline) or earlier internal expiry stamps.
- [ ] 204. **[P1] Use the unlabelled records honestly in Phase 7B.** Only 6-hour records are labelled by design;
      24-hour and 90-minute records never are. Day 1's 6-hour records lost their labels to item 198. The export
      keeps them with an empty label, and training now reports whether confident guesses from unlabelled
      **training-day** records improve the validation score (report only; the chosen model never changes, no guess
      is stored as a label, validation and test stay real). *written, tested.* It needs real labels to run.
      Tick after it runs on a real dataset.
- [ ] 205. **[P0] Say why a source read was held.** Two of four requests in one group ended
      `SOURCE_PREFLIGHT_UNAVAILABLE` (6:28 PM Jan 1, run 53235951887). The reason code was found and then dropped.
      Fixed so it prints. *written.* Left: read the reason in production and repair the cause.
- [ ] 206. **[P0] Prove why POST holds, and stop the holds.** *Added Jan 1, 9:10 PM PT, from the 6:54 PM re-audit (uv022-6.txt).* The audit saw blank route and settlement inputs at the failing steps. Checked: those values are composed per run and handed only to the child process (`childEnvironment`, `scripts/uv022-outcome-inputs.mjs`), so blank step variables are expected. Run 53237993828 compose reported `COMPOSED` with 16 requests and zero provider calls; the three runtime steps then held with a generic code and no reason. Most likely cause: production accepts at most 12 entries, fixed in 97682eac9 and not yet live. Left: after release, the holds must either stop or print a reason code, and the first bought outcome is the proof. Checkpoint 356.
- [ ] 207. **[P0] Measure real worker coverage per cutoff.** *Added Jan 1, 9:10 PM PT (audit §5–§6).* For each of the four scientific modes (PREPARE, later-record producer, PRE, PRE attestation): first and last effective tick, setup time, queue delay, uncovered seconds and each missed cutoff, from production runs. Related: 161, 170, 177. Cancelled pending runs are not proof of coverage. Decide between the 30-minute rolling session and the one-hour session only on these numbers. Open.
- [ ] 208. **[P1] Separate every acquisition disposition.** *Added Jan 1, 9:10 PM PT (audit §3, 7:19 PM report: eight unsent requests).* For each planned request, record one of: confirmed provider no-content, reservation only, real HTTP attempt, verified original, expired source row, true unsent request. Related: 164, 167, 192, 205. Open.
- [ ] 209. **[P1] Release scheduling that does not need the owner's computer.** *Added Jan 1, 9:10 PM PT (audit §7).* The 3 AM Jan 2 release currently runs as a background command on the owner's Mac. Move it to a scheduled job that checks CI and the release gap itself, with no laptop dependency. Any new schedule needs the owner's yes before it is armed. Open.
- [ ] 210. **[P1] Investigate labels for all three horizons.** *Added Jan 1, 9:10 PM PT (audit §3).* Can one authentic outcome lawfully label T24, T6 and T90 records? Separate physical outcomes (for example departure delay) from horizon-specific schedule-revision targets. Document association rights, budget, scientific policy and prospective authorization. Do not change Cycle 2 semantics. If it cannot be done safely in Cycle 2, prepare the Cycle 3 design. Related: 204, 2. *Progress Jan 1, 9:20 PM PT:* Design note written — [UV022_MULTI_HORIZON_LABEL_DESIGN.md](UV022_MULTI_HORIZON_LABEL_DESIGN.md). Three options (A physical-outcome target labels three rows; B one outcome per horizon; C T6 only). Recommendation: C for Cycle 2 (no change); A for Cycle 3. Left: owner picks the Cycle 3 option before February 14. Open.
- [ ] 211. **[P1] Record why each record lacks a label.** *Added Jan 1, 9:10 PM PT (audit §4).* Each record gets one reason: design restriction, acquisition failure, elapsed association window, invalid evidence, missing source or not yet due. Reported by day, horizon and split. Related: 201, 204. *Progress Jan 1, 9:40 PM PT:* `labelGapReasons()` in `scripts/uv022-phase7b-missing-labels.mjs` gives each row one reason it can show itself (invalid evidence, sealed test, design horizon, labelled, or no stored outcome). Tested in `tests/uv022-phase7b-missing-labels.test.mjs` and written to the report as `labelGaps`. Left: split "no stored outcome" into acquisition failure, elapsed window and not yet due, which needs the outcome tables. Written, uncommitted. Open.
- [ ] 212. **[P1] Coverage counts by day, region, airport class, horizon and treatment.** *Added Jan 1, 9:10 PM PT (audit §5–§6).* Report planned airport assignments separately from acquired and scientifically preserved records. Related: 138, 164, 192. *Progress Jan 1, 9:45 PM PT:* `coverageCounts()` in `scripts/uv022-coverage-counts.mjs` counts records, labelled and excluded by any grouping; missing fields are shown as UNKNOWN, never dropped (tested). **Blocked on the exporter:** `scripts/uv022-phase7b-dataset.mjs` has no slot, region, airport class or treatment column; its only grouping is `studyDay` (from `cohortBucket`). The planned slot exists in the committed day plans (`slot` per template, keyed by `queryKey`), so the join must go through the query key. Left: add that join to the exporter and report counts per day, region, airport class, horizon and treatment. Written, uncommitted. Open.
- [ ] 213. **[P0] Reconcile the nine uncertain writes and the 22 expired READY records one by one.** *Added Jan 1, 9:10 PM PT (audit §4, 6:45 PM report).* Check each one's evidence, and check the six T90 records marked verified before their cutoff against their signed windows. Related: 164, 201. Open.
- [ ] 214. **[P0] Stop the failures that cost labels, one alarm and one test per cause.** *Added Jan 1, 9:35 PM PT (owner direction).* Labels were lost to: the 12-entry outcome limit (fixed in 97682eac9, not yet live; item 198), a release voiding waiting labels (200), source links deleted about 23 hours after collection (203), uncertain writes and expired READY records (201, 213), and requests not sent (208). For each cause: a regression test that fails if it returns, an alarm that names it, and a daily count of labels lost to it. The governance tier files are blob-pinned and are not edited; this item and the checkpoints carry the record. Open.
- [ ] 215. **[P0] Prove no later-horizon data reaches an earlier-horizon input.** *Added Jan 1, 9:35 PM PT (9:22 PM audit).* Order in time: T24, then T6, then T90. A T6 model may use T24 observations of the same flight, never T90. Today the training script reads only 6-hour rows, so nothing leaks; a test that fails if any later-horizon field reaches an earlier-horizon input must exist before any multi-horizon model is built. See [UV022_MULTI_HORIZON_LABEL_DESIGN.md](UV022_MULTI_HORIZON_LABEL_DESIGN.md). Related: 210. Open.
- [ ] 216. **[P1] Use unlabelled 24-hour, 6-hour and 90-minute rows without weakening the labelled target.** *Added Jan 1, 9:35 PM PT (owner direction).* Unsupervised and self-supervised work on training-day rows of all three horizons; self-training guesses reported, never stored as labels; excluded and sealed-test rows never enter. Under the Cycle 3 physical-outcome option, T24 and T90 rows inherit a real label from the same flight. Related: 204, 210, 215. Open.

- [ ] 192. **[P1] Exact original response attribution for study-day counts.** Related items: 164, 167, 176.
      Existing cohort query joined tasks only by population query ID, potentially duplicating or misattributing tasks when different original responses map to different cohorts. Candidate joins exact immutable source_response_sha256 to response_hash and collapses only unambiguous source mappings. Ambiguous or missing matches remain in unknown cohort. Verify real PG two-response and ambiguous-source fixtures plus total task reconciliation; no inference of actual production duplicates.

**Progress on 176/186/187/192:** Added read-only --pre-disposition to cycle-counts. Groups by original queue state, due/not-yet-due, write-clock presence and receipt presence using one transaction timestamp and active manifest; no task or flight IDs exported, no mutation. Ten isolated Node tests passed; integrated PostgreSQL and live readback pending. Actual 22-task individual reconciliation remains open. Original V0115 proves temporary source-link snapshot to verified task/manifest association; current report grants omit snapshot_id and durable fragment/bundle has no proven manifest field. Use purpose-limited aggregate design rather than broad grants or retained snapshot identity. See [checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_PRE_DISPOSITION_AND_RELEASE_PIN_DRIFT.md).

**Item 188 implementation follow-up (Dec 31 Pacific):** A configured frozen feature completely absent from all rows previously never appeared in jsonb_each. Candidate enumerates configured plus observed keys, counts every live-linked fragment once, and gives missing keys zero held rather than zero eligible; empty readable cohort returns explicit zero. Duplicate/inconsistent/missing result rows return unreadable, and configured extended sources absent from the registry raise a distinct alarm. Ten executed isolated Node tests passed; PostgreSQL fixture, complete registry scope and current-cycle attribution (186) remain open. Do not claim this reports all 16 inputs or all 170 supplementary inputs; the configured/observed frozen census is not a complete durable cohort. [Checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_EXPECTED_FEATURE_DENOMINATOR.md). Candidate CI 53102716641 was cancelled when the next scratch commit queued; retain current 53103241904 until its result rather than continually replacing it.

- [ ] 193. **[P0] Destination weather availability must precede the actual prediction cutoff.** Related items: 17, 60, 92, 158, 190.
      Confirmed source defect: destination-weather.mjs recorded request start rather than completed retrieval, then admitted Math.abs(anchor-cacheTime)<=30 minutes (including future retrieval). Candidate timestamps completed batches and rejects later, stale, nonfinite or reversed clocks; existing observation/forecast issue checks retained. Eleven isolated Node tests executed and passed, plus integration test added for a request crossing the cutoff. Verify actual integrated tests and prospective production coverage. Audit any previously stored destination weather for as-of eligibility; if evidence cannot establish pre-cutoff availability, exclude affected inputs from qualified Phase 7B training rather than silently backdate or delete durable records. No demonstrated historical contamination; no extra provider requests. [Checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_DESTINATION_WEATHER_ASOF.md).

- [ ] 194. **[P1] Weather collection skip requires actual upcoming-airport batch coverage.** Related items: 17, 92, 158, 188, 193.
      Previously the weather collector skipped based solely on the most recent branch commit, regardless of airport/product coverage, stale fetches or a future clock. Candidate reads upcoming airports first, then skips only if the fresh index has fresh METAR and TAF batch metadata for each requested airport; missing/invalid metadata falls through to the existing optional NOAA collection at the normal wake cadence. A batch response is not proof of a usable observation. Twelve isolated Node tests actually executed and passed. Exact integrated CI, observed weather readback and active-manifest airport selection remain open; verify that partial responses and new airport draws no longer silently suppress collection. No extra paid source scope or automatic new wake. [Checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_WEATHER_BATCH_COVERAGE.md).

## C. Before Cycle 3 (by February 14)

Needed for collection to carry on after Cycle 2.

- [ ] 34. Package, stage, turnover, preservation row and switch-on for later cycles from one
      standing authorization. Split Dec 29 into items 123 to 128; tick when those are done.
- [ ] 125. Cycle 3's files generated, checked against the live airport frame and released, before
      Cycle 2's last window (Feb 14). Its first window is about Feb 27.
      **Steps:** (1) `uv022-cycle-successor.mjs freeze 3 config/phase6b/cycle-02/stage-settings.json`
      fixes the dates and reads the airport frame from the database; (2) ten minutes later, `complete 3
      <units left>` takes the public random seed and writes 31 day plans and the settings; (3) release.
      The generator has unit tests and has not been run against production. `config/phase6b/cycle-03`
      holds only a README. **Target: by Jan 31.**
- [ ] 126. Cycle 3's protected values, role plan and date limits (clock lease ceiling, rolling policy,
      source access end, epoch deletion manifest) moved in a release. No signature.
      **Done when:** `TRAVNR_CRON_LEASE_CEILING_UTC`, `TRAVNR_ROLLING_POLICY_UNTIL_UTC`,
      `UV022_SOURCE_ACCESS_NOT_AFTER_UTC` and both clock end dates read past Cycle 3's last window, and
      the free unit check covers its schedule. **Target: with item 125.**
- [ ] 127. **Your step, once:** sign the standing approval, after the Cycle 3 code is final and before
      Feb 18. It covers three cycles for a year. One command; I give it when the code is final.
- [ ] 80. Cycle 3 plan chosen from rights, quota and both branches' use, including whether the direct Growth plan can be bought. **Your decision before Cycle 3**
- [ ] 49. Kept records are deleted at their research end date. The deletion code exists; no
      workflow runs it (Packet B; Packet A profile). *code exists; no job*
      Dec 28: not due before the signed research end date, which cannot fall inside the cycle.
      Dec 29: the extra-input tables delete their expired rows only when the notes job runs, so after
      the last cycle nothing would delete them. Include them here.
      Dec 29: fixed for the extra-input tables: they were cleared only when new notes arrived, so after
      the last cycle nothing would have deleted them. The writer now clears expired rows on every
      run. Still open: the signed records need two deletion logins that are not stored, and something
      must wake the job after the last cycle.

- [x] 156. **Clock changes in Cycle 3.** Airport requests use local times. A skipped hour is handled. When an
      hour repeats, one local time names two moments. No zone changes during Cycle 2. Cycle 3 meets several:
      United States Mar 14, Europe Mar 28, Australia and New Zealand Apr 4. Built Dec 30: outcome requests
      are no longer cut inside a repeated hour. Checked on the dates the generator gives (Feb 27 to Apr 11),
      all time zones: no 4-hour or 6-hour window ends in a repeated hour. Only a split window in Chile on run
      day 25 would, and none of the 20 airports either cycle can draw is in Chile (test). *written*

- [ ] 170. **Review the 3-minute writing window.** *Added Dec 31, 7:10 PM PT.* Start-up time, session coverage,
      task lease, proof validity and measured margins. Preparation may move earlier; changing what counts as
      known at the cutoff needs a protocol review first.
      Also measure the real margin before each cutoff and how many records were left out as too old.
      Dec 31, 10:35 PM PT: wakes slowed to every 20 to 30 minutes from about 2 PM to 7 PM PT while sessions
      lasted 12, so records due in the gaps were missed. Sessions are now 30 minutes (job limit 45). Left:
      the 3-minute window itself, and why the wake slows.
      Jan 1: measured idle attempt about 5 seconds, 35 seconds apart.
- [ ] 171. **Every caught error says where and why.** *Added Dec 31, 7:10 PM PT.* Go through the running catch
      blocks and give each a fixed stage and reason code, never error text. Releases 136 and 137 did the PRE
      readback, held shards and the pre-purchase read.
      Jan 1: the record workers refuse with fixed codes; the rest of the sweep is open.

## D. Later improvements, not needed for launch

Cycle 3 inputs, the 24-hour path, another plan, and model work after Cycle 2.

- [x] 14. Build the 24-hour record path: its own witness step, enrollment and PRE record
      (f.8 section 5.2). The writer accepts 24-hour records only with that witness. *missing job*
      Dec 28: correction, a witness login secret and a reviewer key from November are stored (not yet
      checked). What is missing is a wake lane, the 24-hour review step and a practice run.
      Dec 30: two more things are missing than listed. The 24-hour requests are paused
      (`config/phase6b/paused-horizons.json`), and Cycle 2's signed daily policy has none of the
      24-hour review fields (`nativeT24ReviewApproved`, `independentT24WitnessProtocolReviewed`,
      `reviewedWitnessOnlyRole`, `conditionalT24Scope`), so enrollment refuses. Adding them changes the
      policy digest that the Cycle 2 package and the preservation review are bound to, after Day 1 was
      published under it. Waiting for your choice: Cycle 3, or move Cycle 2.
      Dec 30, release 119: the cycle package adds the 24-hour review fields when
      `t24Records.enabled` is on in `pre-capture.json` (off; the witness review is a draft). Open: the job
      that publishes and signs the 24-hour packets, resuming the requests, the practice run.
      Dec 30, release 120: the 6 and 90-minute record job now also publishes and signs the 24-hour
      packets when the switch is on, with their receipts and proofs. Still open: resuming the requests
      and a practice run of enrollment, PRE record and witness.
      Dec 31, run 52870316748: built and run end to end on a disposable database. It stays switched off
      until a cycle's package turns it on and `T-24h` is taken off the paused list.
      Dec 30 (Pacific): on for Cycle 2 from release 124.
- [x] 15. A 24-hour failure never blocks 6-hour or 90-minute records. *check with item 16*
      Dec 29: see item 93 for the three places that must change first.
      Dec 31, run 52878723542: a 6-hour record was signed and labelled beside a 24-hour record that
      had no witness, and a 24-hour witness failure left its record saved.
- [x] 16. Practice run for the 24-hour path. *missing*
      Dec 30, run 52860364504: on a disposable database, 24-hour packets were stored, receipted and
      proved, and the collector's own reader accepted both flights. Not yet run: enrollment, PRE
      record, witness.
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
      Dec 31, run 52870316748: passed. Both flights were stored, proved, enrolled, recorded and
      witnessed. No 24-hour flight has been collected in production.
      Dec 30, run 52870316748: enrollment, record and witness also passed.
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
- [ ] 56. Calendar and schedule: hour, weekday, weekend, month, scheduled duration. **Cycle 3**
      Dec 28: collected beside the signed records from Cycle 2 (hour, weekday, month, weekend,
      planned length), once you approve the file. Open for putting them in the signed records.
- [ ] 57. Change history: size, count and trend of time revisions, time since the last, status, gate, terminal and aircraft changes. Needs repeated observations. **Cycle 3**
      Includes prior cancellation tendency and counts of gate and terminal changes.
      Dec 29: one input built: minutes since the provider last changed the flight's row. The
      others still need repeated observations of one flight.
      Dec 29: built: changes since the flight's earlier reading (6-hour to 90-minute): departure and
      arrival revision, status, gate, terminal, aircraft. Needs one new table (your command). Counts
      over many readings and prior cancellation tendency are still open.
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
      Dec 29: airline and route history at the departure airport, and 30-day airport history, are
      built (`config/phase6b/extended-features-3.json`). The airline and route ones need one new
      table: your command. Carrier across airports and 60 days are still open.
      Dec 29: airline history also over 1 and 3 days, and the same airline across every airport
      read. Still open: 60 days, and network delay spreading.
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
- [ ] 64. BTS flight history for US airports. It is published late, so it is never treated as known at an earlier cutoff. **Cycle 2 build, Cycle 3 records**
      Dec 29: FAA airport status is live; a day not captured cannot be assumed recoverable. US
      airports only (4 of the 20 drawable).
      Dec 29: built: ground stops, ground delay programmes and general delays at US airports are
      noted as extra inputs, read in the background so a record is never delayed. Approval set
      under your Dec 29 delegation; remove `UV022_FAA_APPROVED_SHA256` to stop storing them.
      *Tick after a production record holds them.*
      Dec 30: note added here for BTS: `scripts/uv022-bts-history.mjs` turns a BTS monthly file into
      30, 90 and 365 day late and cancelled shares by airport, airline at the airport and route, and
      never uses a file before it was available. Tested on made-up rows. Not yet run on a real BTS
      file, no registry file or table, not used by collection.
      Dec 31: fixed a mismatch before it could matter. BTS uses codes like JFK and AA; our records
      carry KJFK and AAL. `flightRates()` now translates them. An airport or airline it cannot
      translate surely stays missing.
      Dec 31: BTS's own field page lists FlightDate, Reporting_Airline, Origin, Dest, DepDel15 and
      Cancelled. Diverted was not confirmed, and no page showed the real file's header row or reuse
      terms. A real file settles the names.
- [ ] 65. Fill the empty `historical_feature_store`: warm-up, as-of selection, minimum support and publication times (f.8 section 12.2.1); nothing backdated. **Cycle 2**
      Dec 28: the signed store is still empty. The extra-inputs history is separate from it: only
      windows ended and read before the record, at least 20 departures for a share, nothing
      backdated. Airport counts are kept from the day you approve the file.
      Dec 29: route and carrier rates, the 1-hour window and anything beyond 7 days are still open.
      Dec 31: reconciled with the plan (f.8 section 12.2.1). The plan's store is one table keyed by
      airport, route, airline-at-airport, aircraft and weather, each row with its value, source time and
      the time it became available. Cycle 2 holds that idea in two tables instead: `board_summary`
      (airport) and `board_group_summary` (airline and destination), each row stamped with the board
      window and `observed_at_utc`, and read back only for rows ended and observed before the record.
      Covered: airport, airline at the airport, route, airline across airports. Weather is stored per
      record (it is known at the cutoff, not history). **Not covered: aircraft (tail) history**, which
      needs the arrivals board and an aircraft job (items 61, 148). The table named
      `historical_feature_store` itself was never created, and nothing needs it.
- [ ] 68. Independent data (NOAA, BTS, FAA, ADSB.lol) kept as exact numbers, not bands, and not put on the provider's deletion clock. **Cycle 3** *missing*
      Dec 28: NOAA values are now kept as exact numbers beside the records. Open: BTS, FAA, ADSB.lol.
- [ ] 70. Basis for commercial product use of kept data. Training rests on your Packet B decision; product use is not decided. **Your decision**
- [ ] 72. A versioned feature dictionary in place of the 16 names fixed in `pre.mjs`, the bands in `packet.mjs`, `preservation-row.mjs` and `research-baseline.mjs`. A new input should not mean rewriting the checks. Each cycle keeps its frozen version. **Cycle 3** *missing*
      Dec 28: versioned dictionary written and held to the code by a test. The code still uses its
      own fixed names and bands, because your signed rules bind them; changing those needs new rules.
      Dec 28: the extra inputs come from a versioned registry file, so a new one needs no database
      or check change. The signed 16 names are unchanged.
      Dec 29: five registry files define 112 extra inputs; with the 10 allowed in signed records that
      is 122 possible columns. A rehearsal filled 50 extra ones on its fullest made-up record.
      Neither number is what production holds.
- [ ] 73. Review of duplicated approvals and checks; remove those that rights, safety and data integrity do not need. **Cycle 3**
      Dec 30: the 18 collection switches are reviewed in `UV022_APPROVAL_SWITCH_REVIEW.md`; about 8 would
      do if the merge candidates hold. Nothing removed: each needs its readers traced first.
- [ ] 76. Provider profiles for RapidAPI and API.Market: gateway, headers, quota reader (`aerodataboxLimiter_v3.ts`), request and receipt identity, both runtimes, retention rule. Offline tests and free checks first; no automatic account switching. **Cycle 3** *missing*
      Dec 28: gateway and headers written and tested (`server/collection/marketplace.mjs`), RapidAPI
      unchanged and the default. API.Market reports quota through its usage API, so that reader
      waits for a real key. Nothing in the paid path selects API.Market.
      Dec 29: the quota reader cannot be finished against real headers without a key (item 78).
- [ ] 77. Unit forecast covering both branches, so shared units cannot run out unseen. **Cycle 3** *missing*
      Dec 29: UV022's half is built: `scripts/uv022-unit-forecast.mjs`, from the signed day plans.
      With 24-hour requests paused and 40 outcome units a day: 5,840 units in the billing month
      from Jan 4 and 3,592 in the next, of 60,000. The pilot branch's use is not in it.
      Dec 30: the forecast now also shows pilot's worst case (its own 1,200 units a day). With outcomes at
      their signed 640 a day too, the busiest billing month still leaves 1,960 of 60,000 units.
- [ ] 78. Second key stored apart as `AERODATABOX_API_MARKET_KEY`, for UV022 and for the pilot's environment. The existing key is not touched. **Your and Mahid's step**
- [ ] 84. A lawful source of real departure and arrival outcomes (BTS for US, others to find), kept apart from the schedule-revision label. **Cycle 2**
- [x] 93. **Before the 24-hour path can run** (split from item 16): a flight with a 24-hour record must
      still get its 6-hour record signed and labelled. Change the database read (migration V0131),
      `server/collection/pre-attestation.mjs` and the outcome association, and test all three horizons
      with one failing. Needs a production database change, so your yes. Not for Cycle 2.
      Dec 30: you said yes to the database change. It is not applied, because applying it alone is wrong:
      every 6-hour record the producer writes says the flight had no 24-hour observation. The database
      read, the record's wording and the outcome match have to change together.
      Dec 30, release 119: written. A cycle with 24-hour records on writes "the 24-hour record was not
      read" instead of "none observed", signing and matching carry it, and V0132 is the database read
      without the three clauses. Not applied to production, and no database test yet has a flight with
      both records.
      Dec 31: 24-hour records switched on in the files. The code is done and proven. Open: your two
      database commands (V0132, and read rights on three tables for the witness login).
      Dec 30 (Pacific): you applied V0132. A 6-hour record is signed on a flight that also holds 24-hour
      and 90-minute records (release 124 database run). The outcome association reads 6-hour rows only.
- [ ] 94. **More from AeroDataBox than the departure board gives now: arrivals and aircraft
      position.** The signed requests ask for departures only and no position. Arrivals would give
      incoming delays and turnaround (item 61) at the same 2 units a call (provider specification;
      position cost not checked). Departure rows already carry the arrival side of each flight.
      Flight plans, aircraft details and delay statistics are separate paid calls that need a signed
      route and budget.
      Checked Dec 29 in the code: **not a settings change.** Production database functions accept
      only a departures request (`query_direction='Departure'` in V0107 for outcomes and V0131 for
      the signing step every label needs), as do the request frame, the post-custody check and the
      day-plan compiler (`fids.mjs`, `production.mjs`,
      `phase6UnsignedFutureSourceDayPlanCompiler_v39.ts`). Changing it means new database functions
      (your yes), matching code, a rebuilt and re-signed Cycle 2 package and a switch off and on.
      **Decided Dec 29 under your delegation: Cycle 2 stays departures only**, because a mistake
      there loses every label. To overrule, say so. **Cycle 3**
- [ ] 95. Rights written down per use, per source and per plan: research, model training, scoring in the
      product, redistribution, and supplying derived data to another business (Travnr and TravelPlex).
      An approval of a file by you is not a grant from the source. **Your decision, with whatever advice
      you want** (with item 70).
      Dec 29: written per class and use in the same policy file; product scoring, redistribution and
      supply to another business are marked not decided or not permitted. Your decision is still open.
      Dec 31: model training on the coarse record bands and on the counts over many boards is now
      written as **allowed** in `retention-policy.json` (version 2). That restates your Dec 28 Packet B
      decision, which the training code already relied on, and grants nothing from the provider. Product
      scoring stays not decided; redistribution and supply to another business stay not permitted or
      not decided. Those still need your decision (item 70).
- [ ] 104. The 50 proposed inputs: 11 are also collected as extra inputs (dictionary, last table), 1 is in
      signed records, and the rest are not built. Each of the rest needs arrivals (item 94), kept history
      (65), ADS-B (18) or repeated observations of one flight (57).
      Dec 29: fourteen more now have an extra input (dictionary, candidate rows 06 to 37).
      Dec 30: a test now proves every one of the 170 registered extra inputs has code that can produce it,
      inside its range. Those a rehearsal left empty were empty for lack of data, not of code.
- [ ] 106. Phase 7B beyond the export: eligibility rules for a row, the model input contract, training and
      held-out evaluation. Needs real labelled rows. **After Cycle 2**
      Dec 29: eligibility rules and the model input contract are built and unit tested
      (`scripts/uv022-phase7b-inputs.mjs`): only labelled 6-hour training and validation rows may fit
      a model, test rows stay sealed, a missing value stays missing, and the export says
      "exploratory only" below 2,000 training and 500 validation labels. Training and evaluation are
      not built. *written*
      Dec 30: training and evaluation are now built and tested on made-up rows
      (`scripts/uv022-phase7b-train.py`): the plan's comparison models, checks and one-time test opening.
      Dec 30: the fitted model is now saved as plain JSON bound to the dataset fingerprint, and a `score`
      command reloads it, declining rows with fewer inputs than 99 in 100 training rows had.
      **Still open:** fitting on real labelled rows, which do not exist yet, and connecting a proven model
      to whatever will ask it for scores.
      Dec 30: the sentence above saying training is not built is history. Scoring now also declines a
      record with nothing from a source that 99 in 100 training records had, and marks every score
      research-only. Open: real labelled rows, a real evaluation, and approval for any product use.
      Dec 30: scoring also declines a record that holds text where the model learned a number.
- [ ] 107. **Switch on the licensed store** (only with a plan that allows extended caching): you
      confirm the plan, run the research tables command, the policy file names the plan and its end
      date, and you approve that file. **Cycle 3, your decision**
- [ ] 108. **Scoring with a missing input** (from your file): a trained model abstains when an input
      it requires is missing, and only a model trained with missing values may score without it.
      Nothing is filled. Built with the model. **After Cycle 2**
      Dec 29: the rule is built and tested (`scoring` in `scripts/uv022-phase7b-inputs.mjs`); no
      model exists to use it yet.
      Dec 30: the trainer saves a model and applies this rule when scoring (tested on made-up rows).
      Open: a model fitted on real labelled rows.
- [ ] 132. **Dataset and model releases carry their own identities** (Phase 7B section 4): each
      dataset release has a manifest of features, labels, split, provenance and a fingerprint; each
      model release names the dataset, code, settings and results it came from. **After Cycle 2**,
      with item 106. Dec 29: the export now writes a manifest with each file's identity; model releases
      wait for a model. *written*
      Dec 30: model releases now get their own identity (`REPORT.json.release.json`: dataset, code,
      settings, library versions, report), and the test step refuses to open the sealed labels unless it
      refits exactly the chosen model. Tested on made-up rows. Tick with a release from real rows.
- [ ] 148. **Aircraft chains are not collected.** The data plan (f.8 section 17.2) asks for chain counts
      and hoped to use delay passed from an aircraft's earlier flight. Requests ask for departures only, so
      the inbound flight is not seen. Adding arrivals costs more units and a new signed schedule, so it is a
      Cycle 3 design choice.
- [x] 150. **Governing documents read against Cycle 2.** Dec 30: f.8, Phase 5B, 6B and 7B, Packets A and B,
      Amendment E, C+D and the F, I, T, S, C and W registers. Findings 1 to 62 are in
      `UV022_AUDIT_LEDGER.md`; those that affected Cycle 2 were fixed. **Limit:** long lines were read in
      part, and the daily operating notes of UV020 and earlier only by their first lines. The ledger says
      which.
- [ ] 160. **Weather for the Dec 31 24-hour records from a public archive.** The records are valid without it. An archive
      source, an as-of rule (the report that existed at the cutoff) and a review are needed; nothing is built. **Owner decision.** Later.
- [ ] 172. **Names that outlive a version.** *Added Dec 31, 7:10 PM PT.* Plan a permanent branch such as
      `phase6b/data-collection` and list every place that fixes the branch name in code, workflows, approvals
      and the relay, so it can be set in one place. **Your decision** when; not while a cycle is collecting. Later.
      Numbering rule (agreed Dec 31): a release is UV022-R<number>; a new generation, UV023, is
      started on the same branch only when a change to the signed rules or the database breaks older releases
      or records. Bug fixes and added inputs stay UV022.
      Dec 31, 7:25 PM PT: you agreed the numbering rule and asked for the rename. Release 138 makes the name
      one setting (checkpoint 342). Left: relay pull 59, the new branch, your yes for the environment rule.

- [x] 175. **Empty provider answers counted as losses.** *Added Dec 31, 8:20 PM PT.* The watch and daily report now
      leave HTTP 204 answers out of what is owed (F072). *Tick when released and a watch shows `boardsEmpty`.*
      Dec 31, 9:15 PM PT: the first release crashed the watch and daily report (permission 42501, fixed). The
      report user cannot read the receipts, so this needs one grant by you, with item 173.
      Jan 1, 1:25 AM PT: done. The grant is in; run 53118986801 shows `boardsEmpty` as a number.
- [x] 173. **Run V0133 in production.** *Added Dec 31, 7:45 PM PT.* Only after item 174 is finished: main's
      deletion checks the function body too, and would stop deleting. Then the variable
      `P6_PRIVATE_EPOCH_DEADLINE_PROFILE` becomes `V0133_DERIVED_PROOF_METADATA` (under that profile the branch
      accepts the old or the new function, so there is no gap), and you run
      `migrations/staged/V0133__phase6_private_derived_proof_metadata_class_v39.sql` in Replit. It replaces one
      status function and refuses to run twice.
      Jan 1, 1:05 AM PT: item 174 is finished, the variable is set, and a branch deletion passed under it
      (run 53116313093). **Your step now:** V0133 and the report grant (checkpoint 347).
      Jan 1, 1:20 AM PT: done. V0133 committed (owner), and the deletion run after it passed.
- [x] 174. **Stop main.** *Added Dec 31, 7:45 PM PT.* In order: (a) release 139, setting
      `UV022_BRANCH_RETENTION_APPROVED_CODE_SHA` at this and every release and
      `UV022_BRANCH_RETENTION_APPLY_ENABLED=1`; (b) read branch runs of both deletion jobs that removed what
      was due (until item 173 the private one still reports the known false deadline); (c) merge relay pull 59,
      move its code pin, set `TRAVNR_UV022_MAIN_RETENTION=0`; (d) disable the schedules of main's
      `phase5-primary-fids-expiry-no-provider.yml` and research expiry workflows; (e) read one hour with no run
      of ours on main and deletions still succeeding. The managed Cron backup stays on. The two "Pilot"
      workflows belong to teammates and are not touched.
      Jan 1, 12:32 AM PT: done. No run of ours on main from 11:18 PM to 12:32 AM; branch deletion succeeded every
      10 minutes. The backup clock lane also started main's deletion; relay pull 60 stops that (pin 32b0b2eb).


### December 31, 10:24 PM PT — independent production repair acceptance updates (items 162, 164, 168, 175)

- Item 162: live ec1eb13b; PREPARE 53098610535 succeeded after finished T24 registries classified as elapsed rather than held. Exact affected roster dispositions remain open.
- Item 164: run 53099659958 read 51 enrolled, 29 preserved, 22 overdue; watch 53099659782 kept 6/16 due. Reconcile every overdue task with original cutoff, receipt and acknowledgment; no replay or backdating.
- Item 168 / F071 / #1174: candidate bounded run/job census refuses truncation, duplicate and malformed IDs, inconsistent totals. Nine isolated Node tests passed; integrated CI/live pending. Still open: missed alarm scheduling window, empty history vs trusted activation grace, completed heartbeat, delayed failures and duplicate-record fixtures.
- Item 175: boardsEmpty still UNREADABLE in 53099659782; narrow grant and actual 204 readback pending. Unknown must not be treated as verified empty.

See [independent checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_2224_INDEPENDENT_ALARM_CENSUS.md). No checkbox changed; preserve existing numbered work and counts.


### December 31, approximately 10:30 PM PT — further F071 and execution coverage repair (168, 170, 171)

Candidate follow-up to 45d853e6: require a recent completed watch with valid chronological timestamps, not a dispatch or an empty run history. In an expected collection window a missing or cancelled watch now alarms; a completed failed watch remains a heartbeat only, never scientific clearance. Twelve isolated Node tests passed. Full CI and deployment pending. Trusted startup grace and late-completion failure search remain open. Live later-producer 53099659818 cancelled; next wave 53100694868 started, while PREPARE/PRE/attestation were pending. GitHub concurrency can replace pending runs even with cancel-in-progress false; do not assume this caused all losses. The 30-minute session candidate still stops on five consecutive failures. Measure actual uncovered seconds and per-cutoff dispositions, and test full session coverage under queue and failure pressure. See [checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_2230_MONITOR_HEARTBEAT_AND_SESSION_GAPS.md). No checkbox changes.


### December 31 Pacific — receipt evidence repair (items 159, 162, 164, 171)

Reproduced F066 diagnostic defect: mergeRosterReconciliationCodes can return >384 characters, which validatedRosterReconciliationCodes rejects in full. Candidate keeps fixed reason labels, deterministically bounds shard detail, marks SHARD_CODES_TRUNCATED, and retains compatibility for normal inputs. Seven isolated Node tests executed/passed; integrated CI and live proof pending. This repairs evidence visibility, not lost records. Reconcile each of the 22 overdue original tasks under item 164 without replay. Additional read-only audit: readDayCounts sums unreadable empty-answer values as zero; label bundle count lacks manifest predicate. Keep both under items 167/175 and verify actual schema/role scope before fixing. [Checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_ROSTER_REASON_RECEIPT_BOUND.md). No checkbox changes.


### December 31 Pacific — scientific accounting repair (items 164, 167, 168, 175)

Confirmed and corrected in candidate: readDayCounts previously collapsed NULL empty-receipt counts to zero; now unknown stays null and verified zero stays zero. readSourceFill previously inner-joined extended_feature, excluding every fragment without an extension from its source-coverage denominator. Candidate counts eligible live-linked fragments with correlated EXISTS, and counts a fragment as held only if its extension contains a non-null field for that source; repeated matches do not inflate counts. Ten isolated Node tests passed (mock SQL contract, not real PostgreSQL). Integrated CI/live role readback pending. True active-cycle manifest isolation for feature/extra/source counts and derived label bundles remains open; do not infer scope from active links or assume a column/grant exists. Reconcile 22 overdue tasks separately; unknown empty receipts remain conservatively owed in partial-loss arithmetic, not asserted as empty. [Checkpoint](2026-12-31/UV022_CHECKPOINT_20261231_YIELD_UNKNOWN_AND_SOURCE_DENOMINATOR.md). No checkbox change.

# Finished items and notes, by subject
      Dec 31, 11:29 PM PT: (a) to (d) done. Private deletion removed 6 due records on the branch; relay pull 59
      merged (pin 21405e0b); TRAVNR_UV022_MAIN_RETENTION=0; main's primary expiry schedule disabled (main had no
      research expiry schedule left). Left: (e).

- [x] 151. **History of earlier days as an input: built. This item was wrong when added.** Records get the
      airport's late and cancelled shares over the past 6 hours to 30 days, and the airline's and route's
      over 24 hours to 7 days, from the counts of earlier boards
      (`extended-features-history.json` and `extended-features-3.json`, both approved). They start empty on
      day 1 and fill as boards are collected. Only per-aircraft history is missing (item 148).


## 1. Dates that cannot move

- [x] 1. Cron-job.org clock jobs extended to Jan 17 08:00 UTC by you and read back (Dec 27).
      Extend again before then. These jobs do nearly all the waking; GitHub's own schedule
      rarely fires.
      Dec 29: no manual step now; the leases renew themselves (items 39 and 114).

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
- [x] 7. Settlement settings (scope, matching rules) are computed from the cycle's signed values
      by the attestation and outcome jobs, so nothing is typed per cycle. Rules check passed on
      the test database (run 52236339996).
- [x] 8. The outcome jobs build each day's requests from the published windows, sign and publish
      them. Proven on the test database up to publication and the matching rules (run
      52227966792). Sends nothing until item 9.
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

**Now (Dec 30): on for Cycle 2 since release 124. The paragraph below is history.**

**Paused for now (Dec 28):** no 24-hour request is sent, so no units are spent on responses that
cannot become records (`config/phase6b/paused-horizons.json`; empty the list to resume). Items 14
to 16 are therefore not part of Cycle 2's launch, and resuming later only covers flights still ahead.
2,048 of Cycle 2's 6,144 planned requests (4,096 units) are for it. Until item 14 is done their
responses cannot become records. The database role exists in the role plan; the job, its database
login secret and a reviewer key do not exist.

- [x] 38. Practice run for a 90-minute record. Passed Dec 28 beside the 6-hour one
      (runs 52276451918 and after).

## 4. Inputs: the 16 frozen features and more from each source

The frozen design (`REFERENCE/SCIENTIFIC_FREEZE_2026-11-22.md`) has 16 pre-departure features.
A Cycle 2 record keeps 3 flight values (scheduled arrival, revised departure, reported status)
and links origin, destination and carrier. **The other 10 are collected by no job.** A value not
captured before its cutoff cannot be added later.

- [x] 48. Confirm the signed Cycle 2 field rules allow these 10 to be kept. If not, new rules
      must be reviewed and signed before the features can be stored. Checked Dec 27: all allowed.
- [x] 98. Packet B relaxed where it can be today: a governed section lets extra inputs be kept beside the
      signed record, outside its 10-input limit, each file needing your approval. Raw provider data is
      kept no longer than before. Proof: `CURRENT_GOVERNANCE/PACKET_B_DERIVED_RELEASE.md`, "UV022
      addition, 2026-12-28"; stored, read back and expired on a test database (run 52419851041).
- [x] 103. Approval values for all seven extra-input lists (five when this was written) are set in the
      repository variables. Read back Dec 30: each equals the SHA-256 of its file, 170 inputs in all, and
      so do the label-matching and outcome-request reviews. Changing a file voids its approval.
- [x] 117. **The provider's departure estimate is kept as one word.** The outcome response also says
      what the provider expected or saw for departure: late by 15 minutes or more or not, departed or
      still pending, or absent. It is a second target if the main label is too rare, reported apart and
      never merged into it. Release 678d4ac8. *written; no real outcome yet*
- [x] 118. **Each record keeps its identity tier and a wide origin region**, for reporting. An earlier
      release kept the drawn airport, which broke Packet B's rule of no airport identity; it was
      withdrawn in 678d4ac8 before any record existed. *written*
- [x] 119. **How old the board reading was at the cutoff** (f.8 section 13, "state age"). It cannot be
      rebuilt after the source is deleted. Extra input `reading_minutes_before_cutoff`; the changed
      input list is approved again after its release. *written*

- [x] 105. Pilot's 163 model inputs as a source of candidates: for each one taken, its source, clock,
      formula and rights before it is built (item 82 found none proven knowable before a cutoff).
      No fixed count is a target. **Cycle 3**
      Dec 29: every group has a disposition ([UV022_PILOT_REUSE_REVIEW.md](UV022_PILOT_REUSE_REVIEW.md),
      last table). Column-by-column source and clock for any new candidate is still to be done.
      Dec 29: all 163 columns listed one by one, 27 with a UV022 counterpart, each counterpart with
      its source, formula and rights class in UV022's own files
      ([UV022_PILOT_163_DISPOSITION.md](UV022_PILOT_163_DISPOSITION.md)). Done.

## 5. Running without you

- [x] 19. Deletion runs on its own. *live: read back clear about every 10 minutes on Dec 27*
- [x] 20. A failed or refused request does not stop the cycle. *read from the code: the outcome is
      recorded and the next request goes ahead; only an unresolved deletion failure stops requests*
- [x] 21. Provider balance checked about every six hours, free. *live*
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
- [x] 40. The daily report counts only the current cycle, by airport and horizon, and alarms on
      partial loss (`config/phase6b/yield-alarm.json`). Attested records are counted, and a count
      that cannot be read raises the alarm. *written*
      Dec 28: covered by the same tests and the practice run.
- [x] 41. The daily report also counts outcomes and completed label bundles. *missing*
      Dec 28: the practice run checks the label counts.
- [x] 43. A job that covered only part of its work never reports plain success. Check each step's
      exit against a partly failed input. The record producer no longer reports success when its
      scan stops at a page limit (Dec 28); the other steps are unchecked. *partly written*
      Dec 28: `tests/uv022-partial-success.test.mjs` covers every job's exit rule.
- [x] 44. Measured Dec 27: dispatch to running job 8 s median, 26 s worst (107 jobs); clock wake
      to running job 24 s median, 88 s at 95%, 244 s worst (50 runs). Wakes are 6 min apart
      (10 worst); jobs stay alive 12 min and check every 30 s.

- [x] 109. **The final day's outcomes are asked for.** Source access ended at the last service
      window, so the last day's labels would have been refused. It now ends 72 hours later
      (2027-02-21 06:00 UTC), release 678d4ac8, variable read back. *live setting*
- [x] 110. **A moved `main` no longer stops UV022.** The backup clock held every route when `main`
      moved; it now holds only the routes that run `main` (relay PR 54). *live*
- [x] 111. **A release branch left ahead of its pin raises an alert.** Collection waits for the two to
      match, so a commit without a release would stop it quietly. After a grace period the wake run
      fails and you get GitHub's email. Armed (`TRAVNR_STALL_ALERT_ARMED=1`). *live*
- [x] 113. **A stopped cycle can be switched back on.** Stage mode `disable` after Day 1 could not be
      undone: switching on refused after the Day 1 deadline. The same cycle can now be switched on
      again until its last window starts, with the same signature and checks
      (`tests/uv022-cycle-resume.test.mjs`). *written*
- [x] 114. **Every date limit covers the whole cycle.** For the January 2 calendar: last window Feb 14 (UTC),
      outcomes and source access to Feb 17 06:00, clock leases to Feb 21 08:00. The first reading, Dec 29,
      was for the calendar since replaced: last window Feb 18 (UTC),
      outcomes and source access to Feb 21 06:00, clock leases renew themselves up to Feb 21 08:00,
      rolling policy to Mar 10. *live settings*

- [x] 39. Fix the relay's own lease renewal (it compares more fields than its audit does), so the
      cron jobs renew without your API key. Needs a relay change and its pins. *missing*
      Dec 28: relay fixed (PR 52). You set the secret at 13:48 UTC and dry run 52322003855 still
      shows one mismatch: clock jobs 8890475 and 8890476 at cron-job.org hold a different token.
      **Your step, by Jan 10** (leases end Jan 17): on cron-job.org, in both jobs, set the header
      `Authorization` to `Bearer ` followed by the same token you put in the secret.
      Dec 29: done, no step left. A read-only check says both clock jobs can be renewed with nothing
      differing (run 52557143406), and the daily renewal passes (run 52574571612).
      Correction, Dec 29 evening: that read-only check left the token out of the comparison, so it did
      not prove the stored secret right. It is not (item 115). The renewal does not need it.
- [x] 42. The daily report reads with its own read-only database login instead of the owner's.
      Needs a new production role, so your approval. *missing*
      Dec 28: script and workflow built and practised. Needs your one command.
      Dec 29: the login and its secret exist; the daily report ran in production with it (run
      52539057917). Done.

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
      Dec 29: this records your own decision. It is not confirmation from the provider and does not
      cover commercial product use, which is items 70 and 95.
- [x] 45. Accepted arrangement recorded Dec 28
      (`config/phase6b/reviews/review-and-safety-arrangement.md`): separate keys, all yours; review
      texts drafted by AI and adopted under your delegation; no independent signature.

- [x] 120. **Analysis plan and missing-label methods written before any outcome**
      ([UV022_CYCLE2_PREDECLARED_ANALYSIS.md](UV022_CYCLE2_PREDECLARED_ANALYSIS.md)): the label and
      its backup, splits, smallest samples, models in order, metrics, and what may be done with
      unlabelled records.

- [x] 130. **Release criteria for a model, fixed before any outcome** (Phase 6B section 3): better
      than the base rate, calibrated, no group made worse, effective sample size stated. Section 9 of
      the analysis plan.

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
      Dec 29: this tick is for the register and record. Your acceptance is item 91.
- [x] 46. After the source copies are deleted, the kept records and labels still read back
      complete (Packet B). *missing; follows item 12*
      Dec 28: the labelled bundle reads back unchanged after source deletion (run 52289671165).
- [x] 50. A check that data actually landed, separate from a successful wake: the collection
      report counts requested and stored per day, flags overdue requests and emails on failure.
      The older unused `freshness.mjs` is left in place.

- [x] 121. Release register brought up to date (seven releases entered Dec 29).
- [x] 122. **One release acceptance report** with the eleven points your file asks for
      ([UV022_CYCLE2_RELEASE_ACCEPTANCE.md](UV022_CYCLE2_RELEASE_ACCEPTANCE.md)). Accepting it is
      item 91.

## 8. Before Cycle 3 and after Cycle 2

- [x] 123. **Cycle 3 dates and day plans built by rule** (`scripts/uv022-cycle-successor.mjs`): start a
      fixed 13 days after the previous cycle (it was six, too soon: signed private packets are held
      up to 7 days and must be deleted before switching), the airport frame read before the seed exists, then a
      public randomness round as the seed, so nobody chooses it. Tested end to end on a copy of the
      repository. *tested offline*
- [x] 124. **One standing approval instead of a signature per cycle.** Switch-on accepts it only for a
      cycle built by rule, within its unit cap and quota floor, with unchanged generator code and
      rights review. Cycle 2 is unchanged. *tested offline*
- [x] 128. Switching from one cycle to the next with nobody starting it. Built Dec 29
      (`scripts/uv022-cycle-rollover.mjs`, job `protected-branch-cycle-rollover`): switch off, turn
      over, calendar, cost, preservation row, switch on, each with the existing checks. It waits 72
      hours after the last window and until held private packets are deleted, and writes nothing
      without your standing approval. Unit tested; off (`UV022_ROLLOVER_INTENT_ENABLED` not set).
      Left: a rehearsal on the practice database. *written*
      Rehearsed Dec 29 on a disposable PostgreSQL 16 (run 52647984325): off, turnover, stage,
      preservation row, on; a second run did nothing. The switch variable stays unset until Cycle 3
      is released.

- [x] 129. Fixed before the first model is fitted (f.8 section 13.6): holdout settings for unseen
      regions, rolling development folds inside days 1 to 25, age buckets for the staleness curve.
      Bootstrap, metrics and missing values are already in the analysis plan.
      Done Dec 29, before any outcome: section 8 of the analysis plan.

- [x] 133. **Create the two history tables in production** (needed before Jan 5; items 57 and 59 depend
      on them). A production check on Dec 29 (run 52645579374) shows `board_group_summary` and
      `flight_observation` do not exist, so airline, destination and earlier-reading history would be
      skipped without an error. **Your step**, in the Replit shell:
      `cd ~/workspace/uv022-run && git pull --ff-only && npm ci --ignore-scripts && UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-owner-research-tables.mjs --apply`
      Tick when stage mode `check-research-writer` answers `UV022_NOTES_WRITER_OK_ROLLED_BACK`.
      Done Dec 29: you ran it; run 52646743069 answered OK.

- [x] 134. **Missing labels handled in the dataset export** (your direction, Dec 29): who is left
      out, the lowest and highest possible rate, and weights so labelled rows stand for the rest.
      Nothing is filled in. Section 10 of the analysis plan. *tested on made-up rows*

- [x] 136. **A stopped cycle can be switched on again after it has collected.** Found by the
      rehearsal: switching back on still ran the comparison that requires nothing collected, so Cycle 2
      stopped after its first airport draw could not have been restarted. Fixed and run on a real
      database (run 52647984325).

## 9. Your directions of Dec 28 and 29: counts, inputs, Packet B, rights, plans, team

- [x] 52. Count report: fields the provider offers, fields collected, fields stored, the 16 planned inputs, the 10 allowed long term, those actually filled, model columns, labels and record details, and every missing one with its reason. Taken from the database rules, the code and the protected readback; no record details or copies counted as information. **Release** Done Dec 28: [UV022_FEATURE_INVENTORY.md](UV022_FEATURE_INVENTORY.md).
      Dec 29: a count of what exists, not of what production records hold (items 92, 110).
- [x] 53. Inventory of provider endpoints and response fields from its published API specification. **Cycle 2** Done Dec 28: board record properties and unused ones are in the inventory.
      Not requested by any job: flight history, flight plans, aircraft details, airport delay and
      route statistics (the last two groups cost 6 units a call).
- [x] 54. Feature dictionary: definition, source, when it is knowable, rights and state for every built and proposed input, including the 50 provider-based candidates in your file. **Cycle 2**
      Dec 28: [UV022_FEATURE_DICTIONARY.md](UV022_FEATURE_DICTIONARY.md): the 16, the label and the 50.
- [x] 55. Comparison with the original design on main (database guide and atlas, historical feature store, as-of selection, audit script, Phase 7B, f.8) and CURRENT_GOVERNANCE: what was adopted, deferred or lost in the restart. **Release** Done Dec 28: inventory, "Compared with main"; the narrow record predates the restart, and nothing on main fed the history table.
- [x] 66. Get more out of responses already paid for before buying more requests. **Cycle 2**
      Done Dec 28: 36 more inputs from the same departure board and 12 from the weather report
      (`config/phase6b/extended-features.json`), proven on a disposable database: stored, read back
      and expired, 32 filled on one made-up record (run 52419851041). Production needs your two
      commands (tables, approval).
      Dec 28, later: 39 more from the same board and weather reports (`config/phase6b/extended-features-2.json`):
      predicted times, runway, gate and belt presence, clock offset, delays just before at the same
      gate, destination and airport. Approved separately. *released as `69d77b7b`; proven on a disposable database (run 52433372022); not yet stored in production*
- [x] 71. The current retention rule stays until a successor is approved and tested, and records already made are not extended (`config/phase6b/reviews/provider-terms-position.md`). No hashing or renaming is counted as making provider data ours. **Held**
- [x] 74. A missing or failing optional source never blocks the record (unit tests `F026/F048`, `uv022-derived-features`). **Held**
- [x] 75. A missing value stays missing; nothing is filled with a typical value (unit test `F026 S005 S029`). **Held**
- [x] 81. Pilot engineering reviewed for reuse: national feed, live feed, inputs, retention, FAA registry, per-day indexes, PRs 1124 to 1127. **Cycle 2**
      Dec 28: [UV022_PILOT_REUSE_REVIEW.md](UV022_PILOT_REUSE_REVIEW.md).
- [x] 82. The pilot's 163 saved columns checked for which are truly knowable before the cutoff. **Cycle 2**
      Dec 28: by group, from the pilot's own qualification: none is taken as proven before a cutoff (review, "The 163 saved columns").
- [x] 85. Every added input proven end to end: there before the cutoff, signed, right meaning, readable after the source is deleted, joined to its label, no leakage or duplicates, with a coverage report. **Release for the six inputs, then each addition**
      Dec 28: busyness, visibility and wind proven through to the labelled bundle (run 52321814598); the older three are on production records. Stays open for later additions.
      Dec 28: on real flights (run 52329697480) all six filled inputs were on 7 of 7 kept records,
      attested before cutoff and unchanged after the source was deleted. Any input added later
      needs the same proof.
      Dec 29: the tick covers the six inputs in signed records. Extra inputs are item 92.
- [x] 87. The daily report counts which inputs records hold and raises the alarm if one stops arriving. **Release** *written*
      Dec 28: report and alarm in this release.
- [x] 88. `npm audit`: the 3 findings (1 low, 2 moderate) read and recorded. No forced upgrade. **Release** Done Dec 28: all three are in test tooling (vitest, its mocker) or a Windows-only development server (esbuild); none runs in collection.
- [x] 89. A plain list of what Cycle 2 does without, for your decision. **Release** Done Dec 28: inventory, "What Cycle 2 does without".
- [x] 90. `UV022_WHAT_SURVIVES_FOR_PHASE_7B.md` updated to match this release. **Release** Done Dec 28: updated with the inventory.
- [x] 97. One stated disposition per input: temporary only, kept while subscribed, independent source,
      derived, or held for rights. The dictionary marks the 16 and the 50; the 112 extra inputs carry
      their source but no disposition. Done Dec 29: by source, in the dictionary's last table.

- [x] 67. Retention rule for an extended-caching plan: a licensed store that keeps airport, carrier, route and times while subscribed, with a separate long-lived derived table. The seven kinds of data in your file are marked apart. **Cycle 3** *built, tested, off (switching it on is item 107)*
      Dec 29: built and **off**: exact airport, airline, flight number, status, times, gate and
      runway have their own table, separate from the derived tables, with a rights class for every
      value (`config/phase6b/retention-policy.json`). Tested on a real database (run 52537118198).
      Switching it on is item 107. *tested*
- [x] 99. Packet B successor for a plan that allows longer keeping: which data classes are kept, for how
      long, what is deleted when a subscription ends or is downgraded, and tests that show what survives
      source deletion and what must go. Extends items 67 and 68. Not to be used before your decision.
      **Cycle 3**
      Dec 29: built and tested as far as software goes: data classes, how long each is kept, deletion
      when the plan stops allowing it, and a database test that the exact values are purged (run
      52537118198). Not in use. *tested*
- [x] 69. Each independent source's own terms checked before use, including the ADSB.lol database licence. **Cycle 2**
      Dec 28: NOAA, the only one Cycle 2 uses, read (`config/phase6b/reviews/independent-source-terms.md`).
      Open: the ODbL text, BTS and FAA, before any of those is turned on.
      Dec 29: ODbL summary and ADSB.lol's licence statement read; FAA policy page read; BTS page
      refused the request (`config/phase6b/reviews/independent-source-terms-2.md`). ADSB.lol is
      not turned on for Cycle 2 because of share-alike (items 18, 62).
      Dec 29: BTS tried again; its policy pages and DOT's refuse automated reading. The general US
      government-works page says federal works are usually free to reuse, but does not name BTS. No
      BTS data is collected, so nothing waits on this for Cycle 2.
      Dec 29 evening: the ODbL text is read (private training allowed; a published dataset built with
      it must be shared). BTS's policy page still refuses automated reading; it is not used.
      Ticked Dec 29: every source Cycle 2 uses is read (NOAA, FAA airport status; OurAirports is public domain). BTS and ADSB.lol are not used.
- [x] 86. Phase 7B reads the labelled bundles into a dataset, with present and missing counts per input, airport and horizon. **Cycle 2** *missing*
      Dec 28: `scripts/uv022-phase7b-dataset.mjs` writes one row per record with its label and
      counts present and missing inputs by horizon and split; test labels stay sealed. Records hold
      no airport, so there are no airport counts. Passed on the practice chain (run 52324103139);
      tick when it has read real records.
      Dec 28: it read 7 real records (run 52329697480). Open only for the airport split, which
      the records cannot give without a new field rule.
      Ticked Dec 29: the export read real records (run 52329697480). The airport split is listed as lost under item 96.
- [x] 96. Airport, route and carrier for Phase 7B. Signed records keep none of the three, so results cannot
      be split by them and a model cannot learn them directly. What exists instead: extra inputs for
      destination and airline activity, distance, airport size and runways. Either a lawful way to keep
      them (needs a plan and rules that allow it) or a written list of what is lost. **Cycle 3**
      Ticked Dec 29: what is lost is written in `UV022_WHAT_SURVIVES_FOR_PHASE_7B.md`.
      Writing down the loss does not keep the data: Cycle 2 records still hold none of the three. Keeping
      them is item 107, which stays open.

## 10. Your file uv022-4.txt, point by point

Read in full (5,546 lines), and again on Dec 29 (items 91 to 106).

Dec 31, 8:25 PM PT: the last column is as of Dec 28. The box on each numbered item is the current state.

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
| 24-hour horizon | 14, 15, 16 | Paused then; on since release 124 (Dec 30) |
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

## 12. Your file uv022-5.txt, point by point (read Dec 31, 7 PM PT)

| Point in the file | Where it is now |
|---|---|
| Stay on UV022; no new branch for monitoring | followed; monitoring is repaired in this branch |
| Relay defers while workers run | item 161, F063 |
| New PREPARE and PRE roster failures | item 162, F066 |
| PRE readback failure and its record | items 159, 164, F065 |
| Weather airport selection | item 158, F064 |
| Private metadata past its deadline | items 166, 173, F069 |
| Nothing of ours running on main | item 174, F070 |
| Alarms too lenient; unreadable read as healthy | item 167, F068 |
| Different populations and denominators | item 167 |
| Six unverified of 14 due; account for enrollments | item 164 |
| Structured errors and safe correlation | item 171 |
| Monitoring self-tests and heartbeat | item 168 |
| 3-minute window and timing | item 170 |
| T-6h and T-90m in production | item 165 |
| Weather already missed, from a public archive | item 160 |
| All extra inputs counted per record | item 92 |
| Outcomes, real delay labels, schedule revision kept apart | items 84, 100, 116 |
| Packet B precision and the licensed store | items 68, 72, 107 |
| History, BTS, FAA, ADS-B, arrivals, aircraft | items 18, 62, 63, 64, 65, 94, 148 |
| Phase 7B export, eligibility and identities | items 106, 108, 132 |
| Cycle 3 package, budget and approval | items 34, 80, 125, 126, 127 |
| Old failure families | item 135 |
| Version names, permanent branch, hard-coded names | item 172 |
| When to start UV023 | item 172 (proposed rule) |
| Real cutoff margins and records left out as too old | item 170 |
| Alarm delivery | item 168 |
| Found while repairing these: alarms emailed nobody | item 168, F071 |
| Found while repairing these: empty answers counted as losses | item 175, F072 |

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
Packet B, C+D (all of it, Dec 29), the closure file, the failure-family list, part of the
regression-scenario index, and f.8 sections 7, 12 and 13 (Dec 29). The long recovery, repair, causal and simplification registers (history of
past fixes), the source library and the implementation log were not read line by line, so this
list can still be missing something. The `server` and `scripts` files were swept for code that no
workflow can reach; that found items 49 and 50.


## Where the former U4 entries went

| U4 | Items |
|---|---|
| 01 | 55 |
| 02 | 92, 100, 52 |
| 03 | 72 |
| 04 | 92 |
| 05 | 72 |
| 06 | 53, 94 |
| 07 | 82, 105 |
| 08 | 95 |
| 09 | 99, 67 |
| 10 | 71, 67 |
| 11 | 96 |
| 12 | 99 |
| 13 | 69 |
| 14 | 73 |
| 15 | 49, 31 |
| 16 | 97 |
| 17 | 70, 95 |
| 18 | 79 |
| 19 | 78 |
| 20 | 76 |
| 21 | 77 |
| 22 | 83 |
| 23 | 81, 83 |
| 24 | 22 |
| 25 | 17, 60 |
| 26 | 18, 62 |
| 27 | 61, 94 |
| 28 | 58 |
| 29 | 63 |
| 30 | 64, 84 |
| 31 | 65, 47, 59 |
| 32 | 56, 57 |
| 33 | 59, 96 |
| 34 | 14, 15, 16, 93 |
| 35 | 6, 84 |
| 36 | 9, 10 |
| 37 | 100 |
| 38 | 28, 29, 86 |
| 39 | 92, 40, 86 |
| 40 | 106, 49 |
| 41 | 2, 3 |
| 42 | 2, 3, 26 |
| 43 | 102, 103 |
| 44 | 101, 102 |
| 45 | 40, 23, 101 |
| 46 | 24, 25 |
| 47 | 39 |
| 48 | 42, 88 |
| 49 | 31, 49 |
| 50 | 91, 33 |
| 51 | 34, 80 |
| 52 | this list |
