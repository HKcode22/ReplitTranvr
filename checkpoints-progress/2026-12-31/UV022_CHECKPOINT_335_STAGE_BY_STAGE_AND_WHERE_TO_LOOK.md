# UV022 checkpoint 335: stage by stage, and where each thing lands (2026-12-31)

How to use: pick a stage, paste its query from [`checkpoints-progress/UV022_OWNER_DATA_CHECK.sql`](../UV022_OWNER_DATA_CHECK.sql)
into the SQL runner of the **production** database, compare with "good" and "bad". Queries only read.
Times in the database are UTC; Pacific is 8 hours behind. Job names are the GitHub job names inside the
run called "Phase6 private transport credentials — main-only real READ ONLY (No Provider)" (an old title
kept by the workflow file; these are the UV022 jobs). Job and script names were read from the workflow file;
table writes were read from the scripts and their database tests.

**Right database?** Query 15 returns one row. An error "relation does not exist" means the wrong database.

## Stage 0: the clock
| | |
|---|---|
| Who | `HKcode22/TravnrClockRelay` runs (backup clock) and two cron-job.org jobs; they start the branch workflow only while the branch head equals the pinned commit (`TRAVNR_UV022_APPROVED_BRANCH_SHA`) |
| Job | `protected-branch-one-wake-dispatch`, `scripts/uv022-branch-relay-wake.mjs` |
| Look at | GitHub Actions of both repos |
| Good | a run about every few minutes; lanes acknowledged 8 of 8 |
| Bad | no run for 30+ minutes (stall alert emails you), or the pin differs from the branch head |

## Stage 1: day draw and day plan (done for days 1 and 2)
| | |
|---|---|
| Jobs | `protected-branch-day-draw` (`uv022-cycle-draw.mjs`), `protected-branch-day-publication` (`uv022-day-publication.mjs`) |
| Writes | `clean.phase5_fids_allowed_query_v39`: one row per planned request (`query_digest`, `airport_icao`, `horizon`, `planned_dispatch_utc`, `prediction_cutoff_utc`, `api_units_per_attempt`) |
| Query | 01 |
| Good | 192 planned requests per day (day 1 had 192): 4 airports x 3 horizons x 16 |
| Bad | a day with requests due in the next 12 hours that is not published (the yield report alarms) |

## Stage 2: the paid board request
| | |
|---|---|
| Jobs | dispatcher `protected-branch-source-batch-no-provider` (checks what is due, no paid call), then `protected-branch-signed-source-one-get` (the one paid request, `uv022-branch-source-runtime.mjs`) |
| Writes | `clean.phase5_fids_physical_attempt_v39` (the reservation, written first: `reservation_sha256`, `query_digest`, `charged_reserved_units` = 2, `committed_at_utc`), then `clean.fids_query_response` (`population_query_id`, `response_hash`, `raw_payload`, `fids_retrieval_utc`, `raw_expired_at_utc`), `clean.phase5_fids_original_binding_v39` (links response to request: `normalized_members_count`, `source_expires_at_utc`), `clean.flight_population` (one row per flight: `flight_number`, `dep_airport_icao`, `arr_airport_icao`, `dep_scheduled_utc`) |
| Query | 01 (`planned`, `reserved_before_call`, `answer_saved`) |
| Good | `reserved_before_call` = `planned` for requests whose time passed; `answer_saved` close to `reserved_before_call` |
| Bad | `reserved_before_call` 0 after the time; `reserved_before_call` above `answer_saved` (units reserved but no answer stored: the call failed or the answer was lost; the units stay counted and the request is never repeated). A reservation is NOT proof a call went out; only a saved answer is. |
| Note | A small airport can return few or no flights. Judge a day, not one request. |

## Stage 3: enrol flights
| | |
|---|---|
| Job | `protected-branch-current-pre-enrollment` (`uv022-branch-prepare-runtime.mjs`) |
| Writes | `clean.phase5_cd_pre_task_v39`: one row per flight and horizon (`task_id`, `flight_instance_id`, `horizon`, `prediction_cutoff_utc`, `state`, `source_expires_at_utc`) |
| Query | 02 |
| Good | rows appear shortly after the board; later `state` = `VERIFIED_ON_TIME` |
| Bad | `MISSED` (not written before the cutoff), `QUARANTINED` |

## Stage 4: derive and keep the record (the key stage)
| | |
|---|---|
| Jobs | `protected-branch-later-records` (packets and proofs), `protected-branch-current-later-pre` (writes the record), 24 hour: its own witness step |
| Writes | `phase7_private.pre_fragment_v39` (`row_id`, `group_id`, `horizon`, `cohort_bucket`, `split`, `research_expiry_utc`, `packet_bytes` JSON), `phase7_private.pre_source_link_v39` (`snapshot_id`, `row_id`, `expires_at_utc`: the temporary tie to the source), `clean.phase5_t24_postcommit_witness_v39` (24 hour only) |
| What is inside `packet_bytes` | `rows[0].featureBuckets` with six inputs (`dep_delta`, `arrival_delta`, `state_band`, `congestion_band`, `wind_band`, `visibility_band`), `labelBuckets`, `missingness`, `qualityFlags`, `split` |
| Queries | 03 (records), 04 (which of the six are filled), 16 (one full record) |
| Good | records per horizon and split; `arrival_delta`, `state_band`, `congestion_band` on every record; wind and visibility mostly filled |
| Bad | records far fewer than `VERIFIED_ON_TIME` flights; an input empty on every record for days |
| Check by eye | query 16: no airport, airline, flight number or exact time anywhere in the record |

## Stage 5: extra inputs
| | |
|---|---|
| Job | the notes step inside `protected-branch-current-later-pre` (`uv022-notes-publish.mjs`), own narrow login `UV022_NOTES_DB` |
| Writes | `uv022_research.feature_registry` (what each input means), `extended_feature` (`release_row_id`, `horizon`, `features` JSON of up to 170 inputs, `research_expiry_utc`), `board_summary` and `board_group_summary` (counts per airport window and per airline or destination), `flight_observation` (a flight's earlier reading, deleted after 2 days) |
| Queries | 05 (each input with min and max), 06 (out of range: must be empty), 07 (records without extras: must be 0), 10, 11 |
| Good | most records have a row; ranges inside the definition; history inputs empty on day 1 then fill |
| Bad | query 06 returns a row; 07 grows; one value on every record |

## Stage 6: attestation
| | |
|---|---|
| Job | `protected-branch-detached-pre-attestation` (`uv022-pre-attest-once.mjs`) |
| Writes | `phase6_private.frozen_native_packet_v39` rows of `kind` `PHASE7_SIGNED_REVIEW` |
| Where | the yield report's `attested` count (no owner query; the daily report prints it) |
| Good | attested = number of 6-hour records due |

## Stage 7: outcome request and label
| | |
|---|---|
| Jobs | `protected-branch-detached-post-acquire` (asks the provider after the flight window, `uv022-branch-post-acquire-runtime.mjs`), `protected-branch-signed-post-settlement` (matches, writes the label) |
| Writes | `phase7_private.derived_release_bundle_v39` (`packet_id`, `payload_bytes` JSON with the packet and the label rows), `uv022_research.label_status` (a reason a group was or was not labelled) |
| Queries | 08 (labels by split: 1 means moved 15+ minutes), 09 (reasons) |
| Good | labels appear on Jan 2 for Jan 1 flights; both values 0 and 1 eventually |
| Bad | none after Jan 2 morning: the yield alarm "no outcome requests or none matched" mails you the same day |

## Stage 8: deletion of the source
| | |
|---|---|
| Job | `protected-branch-retention-due-only` (`uv022-branch-retention-runtime.mjs`) |
| Deletes | `clean.fids_query_response.raw_payload`, `clean.flight_population` values, `pre_source_link_v39` rows once `expires_at_utc` passes |
| Queries | 13 (kept records and how many source links have expired: an expired link is NOT proof of deletion), 14 (provider answers and flight rows still stored, and links over an hour past their end: the first two must fall to 0 once purchased data is over 23 hours old) |
| Good | `source_already_gone` rises, `records` never falls |
| Bad | `late` above 0 |

## Stage 9: dataset
| | |
|---|---|
| Command | `UV022_OWNER_DATABASE_URL="$DATABASE_URL" node scripts/uv022-phase7b-dataset.mjs <new-file.jsonl>` in Replit (read only) |
| Reads | `pre_fragment_v39`, `derived_release_bundle_v39`, `extended_feature`, `label_status` |
| Good | one row per kept record; test-split labels sealed (empty by design) |

## The daily reports that email or print counts for you
`protected-branch-collection-yield` (planned, requested, stored, enrolled, preserved per airport and
horizon), `protected-branch-hourly-watch` (lost requests, answers, records, attestations, outcomes),
`protected-branch-switch-check` (18 approval switches, every six hours), `protected-branch-provider-quota`
(units left). A failed run emails you (GitHub's failure email).

## What to look at, when (Pacific)
| When | Query | Good |
|---|---|---|
| Dec 31, after 4:15 PM | 01 | 24-hour requests for the day reserved and answered |
| Dec 31, after 4:30 PM | 02, 03 | 24-hour records `VERIFIED_ON_TIME` |
| Jan 1, after noon | 02, 03, 05 | 6-hour records and extra inputs |
| Jan 1, after 3 PM | 02, 03 | 90-minute records |
| Jan 2, after 9 AM | 08, 09, 13 | labels or reasons; sources gone, records kept |
| any time | 06, 06b, 07, 14 | no rows, no rows, 0, answers/rows held fall to 0 after 23 hours |

## Judging values, not only counts
- Query 16: bands and counts are plausible; no airport, airline, flight number or time.
- Query 05: smallest and largest of each input; a share above 100, a negative count, one constant
  value on every record is a defect.
- Query 10: `late` ≤ `revised` ≤ `departures`.
- These checks catch impossible values. They cannot prove a plausible value is the true one, because the
  provider data it came from is deleted within a day. The rehearsal results (checkpoint 337) are the
  evidence for correctness; production shows that data arrives and stays in range.

## Correction note (Dec 31, release 134): what the queries now separate
- Cycle: queries 03 to 09, 12, 13 and 16 read only the newest cycle (matched by `research_expiry_utc` against the newest `pre_preservation_policy_v39` row). Query 00 lists every cycle so you can see which one that is. Queries 10 and 11 add up history across cycles on purpose.
- Planned, reserved, answered: query 01 shows three columns. Only `answer_saved` proves an answer arrived.
- Expired link versus deletion: query 13 counts expired links; query 14 counts what is still stored. Neither alone proves a deletion happened on time; the safety-stop report is the check the system itself runs.
- Extra inputs: query 06 reports a number outside its range, a wrong type, and a key the definition does not list. Query 06b reports a record lacking a key the definition lists. `with_value` in queries 04 and 05 counts filled values; a key present but null does not count.
- A passing test run proves each query runs and that these cases are told apart on test data. It does not prove production numbers.
