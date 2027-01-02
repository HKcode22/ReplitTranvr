# UV022 audit ledger: what has been read, what it required, what is still unread

Read this before reading a governing document again. Add to it; do not rewrite old findings.
A source marked "partly" has only the named parts read. Long lines were read to a few hundred characters.

## Sources

| Source (CURRENT_GOVERNANCE/) | Read | Unread |
|---|---|---|
| V3.9_F8_FULL_PLAN.md | all sections, long lines cut (Dec 30) | ends of long lines; section 19 (sources) and 21 (Phase 2 history) skimmed only |
| PHASE_6B.md | all, long lines cut; December 15 to 16 candidate notes yield no new Cycle 2 requirement | ends of long paragraphs |
| PHASE_7B.md | all | none |
| TIERS/WHY_HOW_CAUSAL_REGISTER.md | the 62 failure families and W063 to W220, first part of each entry | ends of long entries; daily operating notes of UV020 and earlier |
| TIERS/RECOVERY_REGISTER.md | open failure rows (UV022_OPEN_FAILURE_ROWS.md), C001 to C010, I and T rows marked open | ends of closed rows; daily operating notes of UV020 and earlier (first lines read) |
| TIERS/SIMPLIFICATION_REGISTER.md | S001 to S040, one line each | dated notes |
| TIERS/TIER_I_IMPLEMENTATIONS.md, TIER_T_REGRESSIONS.md | I031 to I227 and T001 to T224, first part of each line | later I and T numbers, which are only in dated notes |
| PACKET_B_DERIVED_RELEASE.md | all | none |
| AMENDMENT_E_CANONICAL.md | all sections | none |
| AMENDMENT_E_PAIRED_OBSERVABILITY.md | all | ends of long paragraphs |
| C_PLUS_D_ARCHITECTURE.md | plain-language guide, decision and glossary, requirement lines, sections 8 and 10 | rest of sections 3 to 7, beyond requirement lines |
| PACKET_A_SOURCE_CUSTODY_DESIGN.md | all | none |
| PHASE_5B.md | sections 3, 5 heading, the December 13 alternatives policy, the December 14 simplicity rules, opening of sections 1 and 2 | dated UV022 candidate notes |

## Findings, December 30 UTC, 2026

| # | From | Requirement | State in UV022 | Action |
|---|---|---|---|---|
| 1 | F015; f.8 16 gate P | a deletion failure stops new paid requests until a person reviews it | the stop existed; nothing reported it and no tool cleared it | built: `scripts/uv022-safety-stop.mjs` (checklist 145) |
| 2 | Phase 6B 3 | counts per day, slot, horizon and split | only per finished day in the daily report's logs | built: `scripts/uv022-cycle-counts.mjs` (checklist 147) |
| 3 | Phase 6B 3 | minimum sample sizes written before outcomes | written: UV022_CYCLE2_PREDECLARED_ANALYSIS.md | none |
| 4 | f.8 17.2 | aircraft-chain counts and propagation inputs | not built. Requests ask for departures only, so the inbound leg of an aircraft is not seen | recorded as a limit (checklist 148) |
| 5 | W070, H070 | one late member must not abort a whole batch | enrollment handles each member on its own | none |
| 6 | F047, F055 | no redirect follow; only HTTP 200 is a response | `fids.mjs` uses a single request, no redirect, non-200 has no body | none |
| 7 | W067 | deletion must run before the deadline, not only after it | due at 23 h, refused at 24 h, late alarm at 23 h 30 m | none |
| 8 | Phase 7B 3 | dataset inventory and QA from the start | export and missing-label scripts exist | first run after the first records |
| 9 | f.8 6.5 | each record says which code and builder made it | packets carry the reviewed code SHA and builder digest (`later-producer.mjs`) | none |
| 10 | f.8 12.2 | recent airport delay, known before the cutoff | from the same departure board: late, cancelled and revision shares for the previous one and three hours. These are schedule revisions, not actual delays | none |
| 11 | f.8 12.2 | a history store over earlier days (airport, route, tail), filled before day 1 | built for airport (to 30 days), airline and route (to 7 days) from earlier boards; not for single aircraft; nothing from before day 1. An earlier entry here said "not built"; that was wrong | none |
| 12 | Packet B | before source fields expire, check that the kept form covers what the source showed (coverage, labels, missingness, by airport, carrier, route) | coverage by airport, carrier and destination is counted daily and kept; model performance by group needs a model | none for launch |
| 13 | Packet B gate 3, f.8 16 gate P | know what backups keep after deletion | 7-day point-in-time recovery, accepted by the owner (checklist 31) | none |
| 14 | C+D watcher | tell the owner about stalled jobs, backlog, unknown writes, budgets and STOP; never buy requests | stall alert, yield, quota and safety-stop checks, all without paid requests | none |
| 15 | Amendment E A | preferred target is actual departure delay; inputs include airline, airports and route | no actual gate-out time from this source, and records hold no identity. Already stated in the analysis plan | none new |
| 16 | Amendment E A | report by tier, region, carrier, identity tier, weather coverage and day, with full denominators | region and identity tier are in records; carrier and airport coverage counts are kept daily | none |
| 17 | C001 to C010, T022, T023 | real originals, custody and split acceptance | all wait on real Cycle 2 data | checklist 100 covers the first read |
| 18 | I244 | ADSB.lol position polling | staged only | already checklist 18 (Cycle 3) |
| 19 | I254 | delete private content before its deadline, not at it | the expiry job runs about every 14 minutes, so private content can be late by that much | recorded; not changed |
| 20 | Packet A control 3 | a kept record cannot be joined back once the source expires | the record holds no identity; its temporary link is deleted by the expiry job; a link left 2 hours late now alarms | built |
| 21 | Amendment E H; Packet A | copied provider fields (not only raw responses) follow the 7-day limit, and every table is mapped before paid collection | `phase5_cd_pre_task_v39` keeps a hashed flight ID and the scheduled time and forbids deletion; `flight_snapshots` receives copied schedule values | counted in the safety check; needs the owner's decision (checklist 152) |
| 22 | f.8 13 and 17.1 | persistence baseline and collection-method ablation, fixed before outcomes | missing from the analysis plan | added as its section 11 |
| 23 | production, run 52667694510 | rows past the 7-day limit | 563 task rows and 352 snapshot rows from Cycle 1 | checklist 152 |
| 24 | rehearsal 52654298230 | real flights to record, attestation and outcome request | passed; label matching is proven on fixtures only | checklist 140 done |
| 25 | production, same run | the whole-cycle counts query | failed with a SQL syntax error that the fake-database test could not see | fixed; the database chain test now runs both daily checks |
| 26 | C+D one row per flight and horizon | unique key on flight ID and horizon; IDs without a provider ID carry no date field | the ID includes the day's start time, so a flight seen on another day gets another ID; first eligible run day is 1 | checked; no action |
| 27 | f.8 14 and 17.1 | value per unit of data | not in the analysis plan | added as its section 12 |
| 28 | TIERS simplification register | open entries S040 (delete before the deadline) and S014 (no duplicate raw copies) | S040 is finding 19; S014 holds | none |
| 29 | Amendment E H; production | every table holding copied provider values | population: blanked by database trigger when the response expires; fragments: hold none; task, admission, snapshot and T-24 witness tables: exact scheduled time kept | blanking tool built (checklist 152); nothing reads those times more than minutes after the write |
| 30 | release 99 chain run 52668566230 | the daily checks on real tables | counts query compared uuid with text | fixed; the labelled-bundle chain passed with the fix. Note: `uv022-offline.yml` does not run this chain; `uv022-later-chain.yml` does |
| 31 | extra input registry | number of derived inputs | 170 registered extra inputs beside the record's own features; blanking removes none | none |
| 32 | label test, run 52679850457 | real provider response to matched label | 455 flights, 67 enrolled, 8 kept, 3 matched and labelled (all 0) | checklist 140, launch requirement R4 |
| 33 | owner run and run 52679172250 | copied times in production | 563, 316, 352 and 276 rows blanked; 0 past seven days | checklist 152 done |
| 34 | dates | where Cycle 2 dates live | signed settings files made by the generator, not code; the generator also accepts Dec 31, Jan 1 and Jan 2 as a first day. Moving needs a new signature, a new seed and frame reading, re-staging production and a release | not changed; owner's decision |
| 35 | wake coverage | does every flight deadline get a worker (a record can only be written in its last 3 minutes) | yes: write, attest, prepare and record jobs stay on 12 minutes and check every 30 seconds; longest gap between wakes in the last 600 was 10.1 minutes. Not yet seen on a live cycle | read on the first day (item 143) |
| 36 | January 2 | dates, airport frame, seed and signing path | ready and rehearsed; awaits the owner's signature | checklist 153 |
| 37 | inputs on real flights, runs 52654298230 and 52679850457 | how many of the 170 extra inputs fill | real clock: 107 of 170 filled at least once, 100 on the best record. Never filled there: 31 airline, route and change inputs and 9 airport history inputs (need earlier days or a second reading), 6 FAA status, and values a weather report or board did not give | read again after the first week of Cycle 2 |
| 38 | dataset export | first live export showed 0 records with extra inputs | test order only: the export was read before the tables were installed; the later read in the same run has all 8 | no change |
| 39 | F020, F036, F037 | open failure rows without a test | tests added: unique flight and horizon index, no cancel of a working run, a silent dispatch does not delay other lanes | release 105 |
| 40 | release 105 real-flight tests | does the production loop catch every deadline | run 52691469192: 4 of 4; run 52691469169: 2 of 2, 9 records with all six core inputs, 105 extra inputs on the best record | launch requirement R3 |
| 41 | production swap | January 2 calendar | loaded and switched on; clock-started jobs all green at 07:08 UTC Dec 30 | checklist 153 done |
| 42 | paid request job switches | would the job that spends units run | no: `V39_P5_REST_UNIT_PRICE_APPROVED` not `1` (run 52744532765); it is the only unmet one | checklist 154 |
| 43 | clock token | what uses `TRAVNR_CRON_RELAY_TOKEN` | lease renewal, not only the expiry warning; stored token valid to 2027-03-20 | checklist 115 done |
| 44 | outcome job switches | are they read before something is due | no; `scripts/uv022-switch-check.mjs` now checks all 18 in the six-hourly report | release 112 |
| 45 | all 18 approval switches | production run 52749249862 | only `V39_P5_REST_UNIT_PRICE_APPROVED` is not met; it also blocks outcome requests | checklist 154 |
| 46 | paid request job, runs 52755139705 and 52755144623 | does every gate open | yes: nothing unmet, 18 of 18 switches right, units cover the schedule | checklist 154 done |
| 47 | outcome job | is its own admission ever run before something is due | no; only its switches were read | built: `scripts/uv022-post-admission-check.mjs` (checklist 155) |
| 48 | alarms | how soon is a lost request or record noticed | request: up to 6 hours; record: the next day | built: `scripts/uv022-hourly-watch.mjs` (checklist 155) |
| 49 | failure emails | do they arrive | yes, about a minute after the failure, among many from `pilot` | a mail filter is the owner's choice |
| 50 | relay wake | how many job lanes can be due at once | exit code was capped at 9; Cycle 3's turnover made a tenth and would have failed the wake | fixed, tested with 11 |
| 51 | seven approved input lists, two reviews | do the stored approvals equal the files | all nine equal, read Dec 30 | none |
| 52 | f.8 5.3 | clock-change tests | none existed. No zone changes during Cycle 2. (First written here that Morocco does: wrong, from outdated rules on the agent's Mac; Morocco stopped changing clocks in September 2026.) Outcome requests could be cut inside a repeated hour in Cycle 3 | cuts moved, tests added; Cycle 3 check is checklist 156 |
| 53 | f.8 13 | train on 4-hour windows, test on split windows | missing from the analysis plan | added as its section 13 and coded in the training program |
| 54 | f.8 13.6 | age buckets, learning-curve formula, median and indicator for missing values | age buckets differ for a stated reason; median and indicator used; the curve reports points and does not fit the formula | recorded; fit it only if enough points exist |
| 55 | f.8 3, 9, 11, 15 (R1 to R7) | Flight Alert credits, webhooks, anchor probes | Cycle 2 uses no alerts or webhooks and its airports were drawn from the signed frame | none |
| 56 | f.8 6.2 | airborne records | not collected; records before departure only | none (item 94) |
| 57 | f.8 13 | unseen airport, route and aircraft checks | impossible: records hold none of the three | stated in the analysis plan |
| 58 | F008, F044, F045, F054 | a regression, or a reason they do not apply | F008 has tests; the other three belong to the old policy change and merge to main | UV022_OPEN_FAILURE_ROWS.md |
| 59 | W131 to W142 | later pages of due requests must not be skipped by an early stop | concerns the older page-by-page host; the 12-minute loop reads what is due every 30 seconds. 96 flights on one cutoff were all written (run 52320688506) | none |
| 60 | cause register, closed rows | anything else that binds Cycle 2 | nothing new: the rest are repairs to older code, with tests here or on `main` | checklist 150 closed |
| 61 | Cycle 3 dates (Feb 27 to Apr 11), all time zones | windows ending in a repeated hour | none, unless run day 25 (Apr 4) is a split window at a Chilean airport | tested; checklist 156 |
| 62 | npm audit, production packages | known weaknesses | none high or critical, one low; collection code uses only `pg` | none |
| 63 | time zone rules, tz 2026b to 2026f | requests use local time, so the running Node must know current rules. British Columbia, Alberta, the Northwest Territories, Manitoba, Morocco and Cuba changed theirs in 2026 | production ran Node 24.24.0 with rules 2026e: right for all but Cuba, an hour off until Node adds 2026f. Nothing checked this | the six-hourly switch check now fails on outdated rules and names Cuba as awaited (checklist 157) |
| 64 | capacity, run 52757793810 | records late when many flights share one cutoff | 32 and 96 flights: all written, the last 175 and 141 seconds before the cutoff | none |
| 65 | calendar move to Jan 2 | anything still on the Jan 6 calendar | code: nothing. Three reminder checks on your Mac would have run four days late; the analysis plan named Jan 5 | checks moved to Dec 30 4:45 PM, Dec 31 6 PM and Jan 1 5 PM Pacific; plan corrected before any request |
| 66 | 20 airports either cycle can draw | a place with changed clock rules, or Chile | none: AE, AU, BE, BR, CH, CO, FR, JP, KR, NZ, PE, PR, SG, US, ZA | test added; checklist 156 and 157 closed |
| 67 | hourly watch and daily report thresholds | a small loss nobody hears about | every miss is counted per day and horizon; an email only when over half are lost (hourly: at 4 or more records due) | added to the after-launch checks: set the share from week one |
| 68 | training program | no saved model, nothing could score a flight | true | saved JSON model and `score` command |
| 69 | Dec 30 draw and Day 1 publication | a draw still waiting for 4 PM, as reported in chat | wrong: drawn 07:08 UTC (run 52700445354), published 07:11 (run 52700800400, 192 queries). The calendar's time is the latest permitted, not the earliest | checklist 2, 3, 141, 143 closed with the runs |
| 70 | 24-hour path, against code and settings | only a job and a database read missing | also: 24-hour requests paused; Cycle 2's signed policy has no 24-hour review fields; 6-hour records declare the 24-hour observation absent | database change not applied alone; checklist 14 and 93 updated; timing is the owner's choice |
| 71 | a single unsure record write | unreported unless over half of records were lost | true | hourly watch now fails on one (`RECORD_WRITE_UNCERTAIN`), tested |
| 72 | scoring with a whole source missing | scored if the count of inputs was high enough | true | declined (`REQUIRED_SOURCE_MISSING`), every score marked research-only, tested |
| 73 | release 119 against the files committed | complete | wrong: the new witness review document was never added, so CI failed and the clock stayed pinned to release 118 | added in release 120; new files are staged by name before release |
| 74 | database chain run with a moved clock | passes at any time of day | wrong: started near UTC midnight it failed, because outcome requests are held until after it | test now starts past midnight; product rule unchanged |
| 75 | source database login check, Dec 30 23:26 and 23:28 UTC | held | passed at 23:29 with nothing changed; cause unknown | watch for it at the next release |
| 76 | witness login rights against what the witness step needs | four tables reviewed | wrong: the table check reads three more, so every witness would be refused | owner check and grant; test grants the six it needs |
| 77 | entry 76 against production, read back by the owner 2026-12-30 (Pacific) | the witness login can read all six tables | production already grants them; the reviewed list is narrower than the grants | nothing to change in production |
| 78 | role check after V0132 was applied (release 122) | POST_SCOPED refused: old function fingerprint | correct refusal; contract and refresh now expect V0132's body, that change only | release 123 |
| 79 | held database login (entry 75) | the check discarded the error | cause unknowable from those runs | it now reports the failed step and error code |
| 80 | the one failed run between release 126 and 127 (wake 52913536014, 06:08 UTC Dec 31) | one lane, attestation, got no dispatch reply | red by design, never re-sent blindly; 1 of 70 runs since 05:40 UTC; next wake asks again | no change |
| 81 | Jan 1 2:10 AM audit pasted by the owner | pin failures, weather scope, 22 overdue, 30th fragment, hidden losses, alarm delivery | mostly release straddles; alarm delivery proven; hidden-losses point right | checkpoint 350
| 82 | every failed run to 2:40 AM Jan 1, both repositories | live label, clock audit, wake | one test assumption, audit behind the relay, one real alarm | fixed (pull 61); do not re-read
| 83 | 3:39 AM Jan 1 re-audit | backoff too long; release overlap; 29 of 51 preserved | both right and repaired; figures match | checkpoint 351
| 84 | owner's four read-only queries and the re-audit, Jan 1 about 4 AM | 29 records possibly not real; old versions kept nothing | all 51 tasks hold a stored response; 346 records in all, so about 316 predate this cycle; the audit's query 2 cannot separate cycles (shared expiry) | data audit script and data map; owner runs it
| 85 | owner ran the data audit, Jan 1 4:12 AM | 30/30 traced, 1775/1775 rebuilt; export took the unverified record; tier register is pinned | excluded the record; logged failures outside the register | checkpoint 353
| 86 | 6:01 PM Jan 1 re-audit | 56 outcome failures; late private cleanup; counts shrink; training exclusion | one size limit stopped every outcome; day 1 labels lost; cleanup deletes only at the deadline | checkpoint 354, items 198-203 |
