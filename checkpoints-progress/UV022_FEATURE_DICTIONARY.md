# UV022 feature dictionary

Version 1, 2026-12-28. Made from `config/phase6b/feature-dictionary.json`, which a test holds to the code.

Rights: **R** one provider record (7 days unless the plan allows more), **D** computed across many responses, **I** independent source. "Same as" means the candidate is already one of the 16.

## The 16 planned inputs

| ID | Input | State | Source | Rights | Knowable | Definition |
|---|---|---|---|---|---|---|
| `origin_icao` | Origin airport | link only | AeroDataBox departure board | R | at the board response, before the cutoff | ICAO code of the departure airport; links a record to its outcome |
| `destination_icao` | Destination airport | link only | AeroDataBox departure board | R | at the board response, before the cutoff | ICAO code of the arrival airport; links only |
| `operating_carrier` | Operating carrier | link only | AeroDataBox departure board | R | at the board response, before the cutoff | ICAO code of the operating airline; links only |
| `scheduled_arrival_utc` | Arrival lead | in records | AeroDataBox departure board | R | at the board response, before the cutoff | minutes from departure to scheduled arrival, banded |
| `provider_revised_departure_utc` | Departure shift | in records | AeroDataBox departure board | R | at the board response, before the cutoff | revised minus scheduled departure, banded; empty without a revised time |
| `reported_pre_departure_status` | Status | in records | AeroDataBox departure board | R | at the board response, before the cutoff | provider status group |
| `airport_congestion_1h` | Origin busyness | in records | AeroDataBox departure board | R | at the board response, before the cutoff | departures scheduled in the 60 minutes around the flight, inside the requested window; cancelled, cargo, private, charter and codeshare rows left out |
| `origin_metar_visibility_m` | Origin visibility | in records | NOAA METAR | I | report saved at least 2 minutes before the response, observed within 6 hours | metres, banded |
| `origin_metar_wind_kt` | Origin wind | in records | NOAA METAR | I | as visibility | knots, banded |
| `prior_airport_departure_delay_median_minutes` | Airport departure delay median | allowed not filled | past departures | D | only from departures already happened | median departure delay at the origin Item 59. |
| `prior_route_departure_delay_median_minutes` | Route departure delay median | allowed not filled | past departures | D | only from departures already happened | median departure delay on the route Item 59. |
| `prior_aircraft_turnaround_minutes` | Previous-flight turnaround | allowed not filled | arrivals board and aircraft registration | R | when the same aircraft's arrival was reported | planned minutes between arrival and next departure Item 61. |
| `prior_aircraft_adsb_position_age_seconds` | Previous aircraft position age | allowed not filled | ADSB.lol | I | position received before the cutoff | seconds since the last position Item 18. |
| `prior_aircraft_adsb_not_ground_reported` | Previous aircraft airborne | temporary only | ADSB.lol | I | position received before the cutoff | whether the aircraft was not reported on the ground Item 18. |
| `origin_taf_flight_category` | Origin forecast category | temporary only | NOAA TAF | I | forecast issued before the cutoff | flight category covering the departure time Item 17. |
| `destination_taf_flight_category` | Destination forecast category | temporary only | NOAA TAF | I | forecast issued before the cutoff | flight category covering the arrival time Item 17. |

## The label

| ID | Input | State | Source | Rights | Knowable | Definition |
|---|---|---|---|---|---|---|
| `provider_schedule_revision_abs_ge_15_min` | Schedule revision of 15 minutes or more | label | later departure board | R | after departure | the provider changed the scheduled departure by at least 15 minutes; 6-hour records only; not the same as leaving late |

## The 50 candidates from your file

| ID | Input | State | Source | Rights | Knowable | Definition |
|---|---|---|---|---|---|---|
| `candidate_01` | Scheduled flight duration | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | scheduled arrival minus scheduled departure (same as `scheduled_arrival_utc`) Item 56. |
| `candidate_02` | Departure revision minutes | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | revised minus scheduled departure (same as `provider_revised_departure_utc`) Item 57. |
| `candidate_03` | Arrival revision minutes | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | revised minus scheduled arrival Item 57. |
| `candidate_04` | Departure revision count | proposed | repeated boards | D | each earlier response | times the departure time changed before the cutoff Item 57. |
| `candidate_05` | Arrival revision count | proposed | repeated boards | D | each earlier response | times the arrival time changed before the cutoff Item 57. |
| `candidate_06` | Departure revision trend | proposed | repeated boards | D | each earlier response | direction and size of the last changes Item 57. Dec 29: extra input `departure_revision_step_change` (one change between two readings, not a trend). |
| `candidate_07` | Arrival revision trend | proposed | repeated boards | D | each earlier response | direction and size of the last changes Item 57. Dec 29: extra input `arrival_revision_step_change` (one change between two readings, not a trend). |
| `candidate_08` | Time since last revision | proposed | repeated boards | D | each earlier response | minutes from the last change to the cutoff Item 57. Dec 29: extra input `earlier_reading_age_hours` (age of the earlier reading, not of the revision). |
| `candidate_09` | Scheduled departure hour | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | local hour of scheduled departure Item 56. |
| `candidate_10` | Day of week | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | local weekday Item 56. |
| `candidate_11` | Month | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | local month Item 56. |
| `candidate_12` | Weekend indicator | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | local Saturday or Sunday Item 56. |
| `candidate_13` | Status transition count | proposed | repeated boards | D | each earlier response | status changes before the cutoff Item 57. Dec 29: extra input `status_changed` (changed or not, not a count). |
| `candidate_14` | Time since status change | proposed | repeated boards | D | each earlier response | minutes since the last status change Item 57. |
| `candidate_15` | Prior cancellation tendency | proposed | own outcomes, BTS for US | D | history published before the cutoff | share of earlier flights of this service cancelled Item 59. |
| `candidate_16` | Codeshare indicator | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | whether the service is sold by other airlines Item 56. Dec 29: extra input `shared_service_partners`. |
| `candidate_17` | Gate change count | proposed | repeated boards | D | each earlier response | gate changes before the cutoff Item 57. Dec 29: extra input `gate_changed` (changed or not, not a count). |
| `candidate_18` | Terminal change count | proposed | repeated boards | D | each earlier response | terminal changes before the cutoff Item 57. Dec 29: extra input `terminal_changed` (changed or not, not a count). |
| `candidate_19` | Aircraft assignment availability | proposed | AeroDataBox departure board | R | at the board response, before the cutoff | whether an aircraft is assigned Item 61. |
| `candidate_20` | Aircraft assignment change count | proposed | repeated boards | D | each earlier response | aircraft changes before the cutoff Item 57. Dec 29: extra input `aircraft_changed` (changed or not, not a count). |
| `candidate_21` | Origin delay median 1h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 1h (same as `prior_airport_departure_delay_median_minutes`) Item 59. |
| `candidate_22` | Origin delay median 6h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 6h (same as `prior_airport_departure_delay_median_minutes`) Item 59. |
| `candidate_23` | Origin delay median 24h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 24h (same as `prior_airport_departure_delay_median_minutes`) Item 59. |
| `candidate_24` | Destination delay median 1h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 1h Item 59. |
| `candidate_25` | Destination delay median 6h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 6h Item 59. |
| `candidate_26` | Destination delay median 24h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 24h Item 59. |
| `candidate_27` | Route delay median 1h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 1h (same as `prior_route_departure_delay_median_minutes`) Item 59. |
| `candidate_28` | Route delay median 6h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 6h (same as `prior_route_departure_delay_median_minutes`) Item 59. |
| `candidate_29` | Route delay median 24h | proposed | own outcomes, BTS for US | D | departures already happened | median departure delay over the last 24h (same as `prior_route_departure_delay_median_minutes`) Item 59. |
| `candidate_30` | Origin congestion 1h | in records | AeroDataBox departure board | R | at the board response, before the cutoff | departures around the flight at the origin (same as `airport_congestion_1h`) Item 59. |
| `candidate_31` | Destination congestion 1h | proposed | destination arrivals board | R | before the cutoff | arrivals around the arrival time Item 59. |
| `candidate_32` | Route cancellation rate | proposed | own outcomes, BTS for US | D | history published before the cutoff | share of earlier flights on the route cancelled Item 59. Dec 29: extra input `route_history_cancelled_share_7d_pct` (7 days). |
| `candidate_33` | Airline delay rate 1d | proposed | own outcomes, BTS for US | D | history published before the cutoff | share delayed 15+ min over 1 day Item 59. Dec 29: extra input `carrier_network_history_late_share_24h_pct` (share of revised departures, from boards read). |
| `candidate_34` | Airline delay rate 3d | proposed | own outcomes, BTS for US | D | history published before the cutoff | share delayed 15+ min over 3 days Item 59. Dec 29: extra input `carrier_network_history_late_share_72h_pct` (share of revised departures, from boards read). |
| `candidate_35` | Airline cancellation rate 1d | proposed | own outcomes, BTS for US | D | history published before the cutoff | share cancelled over 1 day Item 59. Dec 29: extra input `carrier_network_history_cancelled_share_24h_pct` (from boards read). |
| `candidate_36` | Airline cancellation rate 3d | proposed | own outcomes, BTS for US | D | history published before the cutoff | share cancelled over 3 days Item 59. Dec 29: extra input `carrier_network_history_cancelled_share_72h_pct` (from boards read). |
| `candidate_37` | Carrier-airport delay rate | proposed | own outcomes, BTS for US | D | history published before the cutoff | share delayed for this airline at this airport Item 59. Dec 29: extra input `airline_history_late_share_7d_pct` (7 days). |
| `candidate_38` | Previous-leg delay | proposed | arrivals board, registry, own history | R | when the earlier leg was reported | delay of the same aircraft's previous flight Item 61. |
| `candidate_39` | Previous-leg arrival status | proposed | arrivals board, registry, own history | R | when the earlier leg was reported | status of the same aircraft's previous arrival Item 61. |
| `candidate_40` | Aircraft turnaround duration | proposed | arrivals board, registry, own history | R | when the earlier leg was reported | planned minutes on the ground (same as `prior_aircraft_turnaround_minutes`) Item 61. |
| `candidate_41` | Aircraft utilization 7d | proposed | arrivals board, registry, own history | D | history before the cutoff | flights by this aircraft in 7 days Item 61. |
| `candidate_42` | Tail delay rate 30d | proposed | arrivals board, registry, own history | D | history before the cutoff | share delayed for this aircraft Item 61. |
| `candidate_43` | Tail cancellation rate 30d | proposed | arrivals board, registry, own history | D | history before the cutoff | share cancelled for this aircraft Item 61. |
| `candidate_44` | Carrier-aircraft-model delay rate 60d | proposed | own outcomes, BTS for US | D | history before the cutoff | share delayed for this airline and model Item 59. |
| `candidate_45` | Scheduled route distance | proposed | airport reference data | I | always | great-circle distance Item 58. |
| `candidate_46` | Inbound distance remaining | proposed | ADSB.lol | I | position before the cutoff | distance left to the origin airport Item 62. |
| `candidate_47` | Inbound ETA slack | proposed | ADSB.lol | I | position before the cutoff | estimated arrival to scheduled departure Item 62. |
| `candidate_48` | Inbound aircraft speed | proposed | ADSB.lol | I | position before the cutoff | ground speed Item 62. |
| `candidate_49` | Inbound aircraft altitude | proposed | ADSB.lol | I | position before the cutoff | altitude Item 62. |
| `candidate_50` | Inbound position age | proposed | ADSB.lol | I | position before the cutoff | seconds since the last position (same as `prior_aircraft_adsb_position_age_seconds`) Item 62. |

Weather detail, FAA restrictions and aircraft registry facts are further families (items 60, 61, 63); the pilot's names are in [UV022_PILOT_REUSE_REVIEW.md](UV022_PILOT_REUSE_REVIEW.md).

## Proposed inputs now noted beside the records (2026-12-29)

The states above describe the signed records. These 11 of the 50 proposals are also collected as
extra inputs, outside the signed record:

| Proposal | Extra input |
|---|---|
| Scheduled flight duration (`candidate_01`) | `block_quarter_hours` |
| Departure revision minutes (`candidate_02`) | `departure_revision_step` |
| Arrival revision minutes (`candidate_03`) | `arrival_revision_step` |
| Scheduled departure hour (`candidate_09`) | `departure_hour_local` |
| Day of week (`candidate_10`) | `departure_weekday_local` |
| Month (`candidate_11`) | `departure_month_local` |
| Weekend indicator (`candidate_12`) | `weekend_departure` |
| Codeshare indicator (`candidate_16`) | `shared_service_partners` |
| Aircraft assignment availability (`candidate_19`) | `aircraft_assigned` |
| Origin congestion 1h (`candidate_30`) | `departures_previous_hour` |
| Scheduled route distance (`candidate_45`) | `route_distance_band_250km` |

## Disposition of the extra inputs by source (2026-12-29)

Every extra input takes the disposition of the `source` written beside it in its registry file.
All of them are deleted at the research end date. "Your approval" means you approved the file; it is
not confirmation from the source.

| Source | Inputs | Disposition |
|---|---|---|
| `AERODATABOX_BOARD` | worked out from one paid departure board | derived from provider content; kept to research end on your approval; rights not confirmed |
| `AERODATABOX_HISTORY` | counts over several boards | aggregate of provider content; same basis |
| `NOAA_METAR`, `NOAA_TAF` | weather report and forecast | independent public source |
| `FAA_STATUS` | airport programmes | independent public source; its release order not read in full |
| `REFERENCE` | airport facts and distance | airport facts are public domain; which two airports they are comes from the provider |

## Sampling fields kept beside each record (2026-12-29)

These are the project's own design choices, not flight facts. They exist so the export can report coverage by
airport class and split, and so a model can be tested on airports it was not trained on. Do not use
`sample_airport_code` or `sample_run_day_index` as model inputs: the first lets a model memorise airports and the
second lets it learn which days are in the test set.

| Field | Meaning |
| --- | --- |
| `sample_run_day_index` | Run day 1 to 31. Days 1 to 20 train, 21 to 25 validation, 26 to 31 test. |
| `sample_slot_code` | 0 HUB, 1 MID_A, 2 MID_B, 3 REGIONAL. Region follows from the committed calendar. |
| `sample_airport_code` | The drawn airport's four-letter ICAO code read as a base-26 number; `airportOfCode` turns it back. |
