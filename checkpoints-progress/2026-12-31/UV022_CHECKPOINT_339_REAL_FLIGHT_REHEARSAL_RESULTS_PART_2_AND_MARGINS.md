# Checkpoint 339 — Real-flight rehearsal results, part 2, and deadline margins (Dec 31, 2026)

Continues [checkpoint 337](UV022_CHECKPOINT_337_REAL_FLIGHT_REHEARSAL_RESULTS_PART_1.md). Same rules: real flights from the
real provider, **throwaway database**, not production, not a Cycle 2 observation, 4 provider units per horizon.
Runs: 52976757269 (T-6h passed, T-24h stopped at a test check, T-90m passed),
52984021369 (T-24h repeated after the test fix, **passed**), 52976757340 (outcome and label, **passed**).
Release 134 contains the test fix; production code did not change for it.

## 1. All three horizons, side by side
| | T-24h (repeat) | T-6h | T-90m |
|---|---|---|---|
| Flights on the board | 86 | 230 | 201 |
| Published as signed packets | 34 (2 too old) | 25 (39 too old) | 60 (9 too old) |
| Proofs issued and stored | 34 of 34 | 25 of 25 | 60 of 60 |
| Enrolled | 34 | 25 | 60 |
| Signed 24-hour roster | 34 selected, 0 rejected, 0 held | n/a | n/a |
| Kept in the 12-minute session | 5 | 5 | 3 |
| Session deadlines met | 1 of 1 (0 missed) | 3 of 3 | 3 of 3 |
| Post-commit witness (24-hour) | 5 created, then blanked with the source rows | n/a | n/a |
| Attestation | not part of this horizon | 2 issued, 2 counted | not part of this horizon |
| Outcome request | not part of this horizon | 1 sent, 1 captured | not part of this horizon |
| Label (outcome rehearsal run) | no | 2 labelled | no |
| Source values found in kept records | 0 of 78 checked | 0 of 222 | 0 of 196 |
| Kept records read back after source deletion | yes | yes | yes |

How to read "kept 5 of 34": the rehearsal runs one 12-minute session, so only flights whose cutoff falls inside it are
kept; the others stay `READY` because their cutoff comes later. Nothing was lost. Production keeps running sessions all day.
"Too old" means the flight's cutoff was more than the allowed 3 hours (`maximumPopulationStalenessSeconds` 10800) after the
board was bought, so that packet is not made from this board. In production each board is bought shortly before its own
cutoff window, so this should be rare; **the first production day must confirm it** (check `sourceTooOld` in the daily report).

## 2. Things in the logs that look bad and are not (explained, not hidden)
- `UV022_LOSING_DATA_NOW ... RECORDS_MISSED 28 of 31` (T-90m) and `RECORDS_NOT_ATTESTED 3 of 5` (T-6h). The test asks the hourly watch for the state **one hour in the future** (`now + 1 hour`, `tests/later-chain-pg16.mjs`). Flights whose cutoffs were still ahead at the end of the 12-minute session then look overdue. That is a test setting, not a loss. It does show the alarm works: a real shortfall will read exactly like this.
- `dep_delta` held in 0 of 5 T-24h records. At 24 hours the provider has usually not revised the departure yet, so there is nothing to compare. The record is still kept (optional input never blocks a record, by design). Expect this input to be mostly empty at 24h and fuller at 6h and 90m.
- "Witness 5, then blanked 0": the witnesses were created for the 5 kept records, then removed with the source rows, as designed.

## 3. Extra inputs (170 defined) across the three real horizons
- Filled on at least one record in at least one horizon: **109 of 170** (T-6h 105, T-90m 109, T-24h 83).
- Empty everywhere: **61**: 32 are history inputs (airport, airline, route, carrier network): the rehearsal database has no earlier boards. 29 are not history.
- The 29 non-history inputs never filled: aircraft_changed, arrival_revision_step_change, board_predicted_late_share_pct, departure_revision_step_change, destination_taf_temporary_ceiling_ft, destination_taf_temporary_visibility_sm, destination_taf_wind_gust_kt, destination_wx_wind_gust_kt, earlier_reading_age_hours, gate_changed, origin_faa_delay, origin_faa_ground_delay, origin_faa_ground_stop, predicted_arrival_step, predicted_departure_step, provider_update_age_minutes, same_destination_previous_gap_quarter_hours, same_destination_previous_revision_step, same_gate_previous_gap_quarter_hours, same_gate_previous_revision_step, status_changed, taf_ceiling_ft, taf_temporary_ceiling_ft, taf_temporary_visibility_sm, taf_wind_gust_kt, terminal_changed, wx_crosswind_estimate_kt, wx_headwind_estimate_kt, wx_wind_gust_kt.
- What would make each fill, in groups: *changes* (`gate_changed`, `status_changed`, `terminal_changed`, `aircraft_changed`, `*_previous_*`, `earlier_reading_age_hours`) need an earlier reading of the same flight; one board cannot show a change. They begin to fill when a flight is seen on two boards (the 90-minute board after the 6-hour one). *Revisions and predictions* (`departure_revision_step_change`, `arrival_revision_step_change`, `predicted_*_step`, `provider_update_age_minutes`, `board_predicted_late_share_pct`) need the provider to give a revised or predicted time, which these boards did not carry. *Weather extras* (`wx_wind_gust_kt`, `taf_*`, crosswind, headwind) are empty when no gust or line is reported or when the runway is unknown. *FAA* (`origin_faa_*`) fills only when the airport has a program that day.
- Decision needed from evidence, not argument: after Cycle 2's first day, count each of these in query 05. Anything never filled after three production days is either not given by the provider or not read by our code; those get a named owner and a fix or removal list in checkpoint 340.

## 4. Deadline margins (from the signed settings, not from the rehearsals)
| Step | Setting | Margin |
|---|---|---|
| Board purchase to record cutoff | `sourceLeadSeconds` 1500 (25 min dispatcher lead), proof review lead 900s (24h), 300s (6h, 90m) | 15 to 25 minutes to write and prove before the cutoff |
| Record kept before source deletion | source deleted 23 hours (82800 s) after purchase | record is written minutes after purchase, so **about 22 hours** of room; the late-deletion check allows 1 hour |
| 6-hour outcome | outcome request 0 minutes after the window end, settles after 6 hours, by the earlier timing check (Dec 31) the board is bought at 9:45 AM, the record is made before the cutoff, the label is ready by about midnight and the source is deleted about 8:45 AM the next day: about 8 hours of slack before the outcome is due | **needs the first real day to confirm**; the unit check shows 920 scheduled units before renewal, floor 1,000 |
| Dispatcher session | 720 s sessions, 30 s ticks, stops after 5 consecutive failures | a stuck session stops and is emailed (hourly watch) |
Not verified by any of the above: behaviour under real production load, a late worker overlapping two horizons, a failed witness in production, or an uncertain write against the production database. Those are exactly what the first production day tests.

## 5. Fixed or changed because of this run
- Live rehearsal test compared the signed 24-hour roster with the offline count (2). Now it compares with the number actually published. (Release 134.)
- The rehearsal workflow can now be limited to chosen horizons through `horizons` in `config/phase6b/live-rehearsal.json`. (Release 134.)
- No collector, record or database object was changed by any rehearsal finding.
