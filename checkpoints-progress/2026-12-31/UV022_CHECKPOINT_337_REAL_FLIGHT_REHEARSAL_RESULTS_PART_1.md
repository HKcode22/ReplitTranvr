# Checkpoint 337 — Real-flight rehearsal results, Dec 31, 2026 (first part)

**What this is.** Real flights from the real provider (AeroDataBox) put through the production chain code in a
**throwaway database** on a GitHub runner. Not the production database. Nothing here is a Cycle 2 production
observation. The first Cycle 2 production request is today at 3:45 PM Pacific.
Cost: 4 provider units per horizon (two real requests), not charged to Cycle 2's schedule.
Runs: three-horizon rehearsal [52976757269](https://github.com/HKcode22/ReplitTranvr/actions/runs/52976757269),
outcome and label rehearsal [52976757340](https://github.com/HKcode22/ReplitTranvr/actions/runs/52976757340),
database chain test [52979312066](https://github.com/HKcode22/ReplitTranvr/actions/runs/52979312066) (offline, no provider).
The real provider key was present in both live runs (the first step fails the job if the key is missing, so neither run
could have fallen back to made-up flights; the log line reads `UV022_LIVE_PROVIDER_KEY: ***`).

## 1. Results per horizon
| | T-6h | T-24h | T-90m |
|---|---|---|---|
| Result | **passed** | **failed at a test check, after the product steps had passed** (see 2) | not yet finished when this was written |
| Flights on the board | 230 | 97 | |
| Eligible and published as signed packets | 25 (39 too old: `sourceTooOld`) | 38 (3 too old; 41 more belonged to another horizon) | |
| Proofs issued and stored | 25 of 25 | 38 of 38 | |
| Enrolled | 25 | 38 (roster check: 38 selected, 0 rejected, 0 held) | |
| Kept inside the 12-minute test session | 5 in total (the session's own loop met 3 of 3 deadlines, 0 missed) | not reached | |
| Attestation | 2 issued, 2 counted | not reached | |
| Outcome request | 1 sent, 1 captured, 1 processed | not reached | |
| Kept records hold the six record inputs | 5 of 5 each | | |
| Source values found in kept records | 0 of 222 values checked | | |

The 20 other enrolled T-6h flights stayed `READY` only because their cutoffs were after the 12-minute rehearsal
session ended. A rehearsal compresses time; production keeps its own clock.
Coverage line of the T-6h run: seen 64, enrolled 25, kept 5.

## 2. The T-24h failure, exactly
All product steps passed: 38 packets published, 38 receipts, 38 proofs verified, second run added nothing,
and the signed roster check read **38 selected, 0 rejected, 0 held**. The run then stopped on a **test expectation**:
the check compared 38 against `FLIGHTS`, the fixed count (2) used by the offline test. That is a bug in the test
for the live case, not in the collector. Fixed in release 134 (live runs compare against the number published).
The rest of the T-24h chain (enrolment, session, kept, features) therefore has **not yet run on real flights**.
It is repeated in a follow-up run (checkpoint 339).

## 3. Outcome and label rehearsal (6-hour)
Run 52976757340: 60 flights published, 60 proofs, 60 enrolled; 4 kept in the session; outcome request sent and captured
(1 of 1, no non-200); **2 labelled** (`MATCHED selected 2 issued 2`, `LABELLED bundles 2, datasetLabelled 2`), the label
state `observed:0` for both. The labelled bundles were read back after the source rows were deleted
(`KEPT_BUNDLES_AND_LABELS_READ_BACK_AFTER_SOURCE_DELETION`). The label here is the schedule-change label
(was the scheduled departure moved by 15 minutes or more), not minutes late.

## 4. Extra inputs on real flights (T-6h run, 5 records, 170 defined)
- Filled on at least one record: **105 of 170**. Filled on all 5 records: 76. Filled on some: 29. Most on one record: 97.
- Empty on all 5 records: **65**, of which 32 are **history inputs** (airport, airline, route, carrier-network). They are empty because the rehearsal database is brand new: history is built from earlier boards, and there were none. They are expected to fill in production after the first days (airport 6h and 24h windows first, 7d and 30d later). This is a **rehearsal limit, not a bug**, but production must be checked for it (query 05).
- The other 33 empty ones are inputs that need something the board did not carry on that day: no weather gust (calm), no forecast ceiling or gust line, no FAA program active, no previous reading to compare for changes (`gate_changed`, `status_changed`, `terminal_changed`, `earlier_reading_age_hours`), no revision yet (`departure_revision_step_change`), crosswind and headwind (need the runway), predicted-step inputs. Some of these will stay mostly empty by nature. Each one still needs a check in the first production day: filled sometimes is normal, never filled in 3 days is a code or provider question.
- Names of the 33 non-history empties: aircraft_changed, arrival_revision_step_change, board_predicted_late_share_pct, departure_revision_step_change, destination_faa_delay, destination_faa_ground_delay, destination_faa_ground_stop, destination_taf_ceiling_ft, destination_taf_temporary_ceiling_ft, destination_taf_temporary_visibility_sm, destination_taf_wind_gust_kt, destination_wx_wind_gust_kt, earlier_reading_age_hours, gate_changed, origin_faa_delay, origin_faa_ground_delay, origin_faa_ground_stop, predicted_arrival_step, predicted_departure_step, provider_update_age_minutes, same_destination_previous_gap_quarter_hours, same_destination_previous_revision_step, same_gate_previous_gap_quarter_hours, same_gate_previous_revision_step, status_changed, taf_ceiling_ft, taf_temporary_ceiling_ft, taf_temporary_visibility_sm, taf_wind_gust_kt, terminal_changed, wx_crosswind_estimate_kt, wx_headwind_estimate_kt, wx_wind_gust_kt.
- Names of the 32 history ones: airline_history_cancelled_share_24h_pct, airline_history_cancelled_share_72h_pct, airline_history_cancelled_share_7d_pct, airline_history_departures_7d, airline_history_late_share_24h_pct, airline_history_late_share_72h_pct, airline_history_late_share_7d_pct, airport_history_after_window_share_pct, airport_history_cancelled_share_24h_pct, airport_history_cancelled_share_7d_pct, airport_history_departures_24h, airport_history_departures_30d, airport_history_departures_7d, airport_history_late_share_24h_pct, airport_history_late_share_30d_pct, airport_history_late_share_6h_pct, airport_history_late_share_7d_pct, airport_history_windows_24h, carrier_network_history_cancelled_share_24h_pct, carrier_network_history_cancelled_share_72h_pct, carrier_network_history_cancelled_share_7d_pct, carrier_network_history_departures_7d, carrier_network_history_late_share_24h_pct, carrier_network_history_late_share_72h_pct, carrier_network_history_late_share_7d_pct, route_history_cancelled_share_24h_pct, route_history_cancelled_share_72h_pct, route_history_cancelled_share_7d_pct, route_history_departures_7d, route_history_late_share_24h_pct, route_history_late_share_72h_pct, route_history_late_share_7d_pct.

## 5. What is not proven by this checkpoint
- T-90m and the rest of T-24h on real flights (see 339).
- Anything about production load, the first production day, or the 24-hour record write on a real production database.
- That history inputs fill in production.
- Minutes-late labels (not built).
- The watch alarm line `UV022_LOSING_DATA_NOW, RECORDS_NOT_ATTESTED 3 of 5` in the T-6h run: the rehearsal only had two attestations because attestation for the other three was after the session ended. In production the attestation job runs on its own clock. Not a production loss, but the same alarm text will appear if attestation really lags, which is what it is for.
