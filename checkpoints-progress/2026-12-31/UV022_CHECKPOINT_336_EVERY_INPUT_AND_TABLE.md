# UV022 checkpoint 336: every table, every column, every input (2026-12-31)

Generated from the config files in `config/phase6b/` and the database definitions, so the list is the code's
own list. Read with [335](UV022_CHECKPOINT_335_STAGE_BY_STAGE_AND_WHERE_TO_LOOK.md).

## A. Tables and columns

| Table | Columns | Kept after the source is deleted? |
|---|---|---|
| `clean.phase5_fids_allowed_query_v39` (planned requests) | query_digest, manifest_sha256, run_day_index, query_key, slot_id, horizon, airport_icao, service_window_start_utc, service_window_end_utc, planned_dispatch_utc, planned_charge_utc_date, hard_latest_dispatch_utc, prediction_cutoff_utc, api_units_per_attempt, max_physical_attempts, state | yes |
| `clean.phase5_fids_physical_attempt_v39` (requests sent) | reservation_sha256, query_digest, manifest_sha256, github_run_id, physical_attempt_number, charged_reserved_units, committed_at_utc, charged_utc_date | yes |
| `clean.phase5_fids_original_binding_v39` (answer tied to request) | population_query_id, reservation_sha256, query_digest, response_hash, normalized_members_count, source_expires_at_utc, bound_at_utc | yes |
| `clean.fids_query_response` (the provider's answer) | population_query_id, source_airport_icao, query_direction, service_window_*_utc, fids_retrieval_utc, response_hash, raw_payload, raw_expired_at_utc | **no**, payload deleted |
| `clean.flight_population` (flights on the answer) | id, flight_number, carrier_iata/icao, dep_airport_icao, arr_airport_icao, dep_scheduled_utc, arr_scheduled_utc, provider_content_expired_at_utc | **no**, values removed |
| `clean.phase5_cd_pre_task_v39` (one row per flight and horizon) | task_id, manifest_sha256, flight_instance_id, horizon, selected_native_t_utc, prediction_cutoff_utc, state, source_expires_at_utc, verified_at_utc, verified_receipt_sha256 | yes (copied times blanked after 7 days) |
| `phase7_private.pre_fragment_v39` (**the kept record**) | row_id, group_id, horizon, cohort_bucket, split, research_expiry_utc, packet_sha256, packet_bytes | yes, until `research_expiry_utc` |
| `phase7_private.pre_source_link_v39` | snapshot_id, row_id, expires_at_utc | **no** |
| `phase7_private.pre_preservation_policy_v39` (one row per cycle) | manifest_sha256, valid_from_utc, valid_until_utc, feature_dictionary_sha256, feature_bucket_limits, label_bucket_limits, mapping_hours, research_expiry_utc | yes |
| `phase7_private.derived_release_bundle_v39` (**labelled records**) | packet_id, bundle_sha256, row_count, research_expiry_utc, payload_bytes, created_at_utc | yes |
| `phase6_private.frozen_native_packet_v39` (signed packets and reviews) | logical_path, run_day_index, kind, manifest_sha256, externally_reviewed_at_utc, retention_not_after_utc, payload_bytes | until its retention date |
| `uv022_research.feature_registry` | sha256, version, definition | yes |
| `uv022_research.extended_feature` (**extra inputs**) | release_row_id, horizon, registry_sha256, research_expiry_utc, features | yes, until `research_expiry_utc` |
| `uv022_research.label_status` | group_id, status, recorded_on, research_expiry_utc | yes |
| `uv022_research.board_summary` | airport_icao, window_start_utc, window_end_utc, observed_at_utc, departures, revised, late, cancelled | yes |
| `uv022_research.board_group_summary` | airport_icao, group_kind (AIRLINE or DESTINATION), group_code, windows, counts | yes |
| `uv022_research.coverage_summary` | as_of_date, airport_icao, group_kind, group_code, seen, enrolled, kept | yes |
| `uv022_research.flight_observation` | flight_sha256, horizon, observed_at_utc, observed, delete_after_utc | no, 2 days |
| `uv022_research.licensed_observation` | release_row_id, horizon, policy_sha256, observation | stays **empty** on the current plan |

## B. The six inputs inside the signed record
`dep_delta` (revised minus scheduled departure, banded), `arrival_delta` (scheduled flight
length, banded), `state_band` (status group), `congestion_band` (departures around the flight's time),
`wind_band`, `visibility_band` (from the airport's weather report).

## C. The label
`provider_schedule_revision_abs_ge_15_min`: 1 if the provider changed the scheduled departure by 15 minutes
or more, else 0. 6-hour records only. Not the same as leaving late.

## D. The 170 extra inputs (in `uv022_research.extended_feature.features`)
Source codes: AERODATABOX_BOARD = the same board response as the record; AERODATABOX_BOARD_HISTORY = counts
from earlier boards bought by this project; NOAA_METAR and NOAA_TAF = weather and forecast (US government);
AIRPORT_REFERENCE = OurAirports (public domain); FAA_STATUS = FAA delay programmes for US airports.
An input a flight cannot have (a US-only FAA flag on a foreign airport, a weather value a station does not
report) stays empty (`null`); it never blocks the record.

### extended-features-2.json (39 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|
| `predicted_departure_step` | AERODATABOX_BOARD | integer | -96 to 192 | provider's predicted minus scheduled departure in 5-minute steps |
| `predicted_arrival_step` | AERODATABOX_BOARD | integer | -96 to 192 | provider's predicted minus scheduled arrival in 5-minute steps |
| `departure_runway_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | a departure runway is shown |
| `arrival_gate_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | an arrival gate is shown |
| `baggage_belt_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | a baggage belt is shown |
| `live_arrival_data` | AERODATABOX_BOARD | integer | 0 to 1 | the arrival times are marked live |
| `arrival_hour_local` | AERODATABOX_BOARD | integer | 0 to 23 | local hour of scheduled arrival |
| `clock_offset_change_hours` | AERODATABOX_BOARD | number | -26 to 26 | destination clock offset minus origin clock offset |
| `same_code_region_as_origin` | AERODATABOX_BOARD | integer | 0 to 1 | destination shares the origin's airport-code country prefix; a rough domestic flag |
| `board_minutes_before_quarter_hours` | AERODATABOX_BOARD | integer | 0 to 192 | how much of the board lies before this departure, in 15-minute steps |
| `departures_previous_three_hours` | AERODATABOX_BOARD | integer | 0 to 2000 | departures scheduled in the three hours before |
| `previous_hour_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | late share among departures in the hour before |
| `previous_three_hours_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | late share among departures in the three hours before |
| `previous_three_hours_cancelled_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | cancelled share among departures in the three hours before |
| `same_destination_previous_gap_quarter_hours` | AERODATABOX_BOARD | integer | 0 to 192 | time since the previous departure to the same destination |
| `same_destination_previous_revision_step` | AERODATABOX_BOARD | integer | -96 to 192 | revision of that previous departure, 5-minute steps |
| `same_destination_next_gap_quarter_hours` | AERODATABOX_BOARD | integer | 0 to 192 | time to the next departure to the same destination |
| `same_gate_previous_gap_quarter_hours` | AERODATABOX_BOARD | integer | 0 to 192 | time since the previous departure from the same gate |
| `same_gate_previous_revision_step` | AERODATABOX_BOARD | integer | -96 to 192 | revision of that previous departure, 5-minute steps |
| `same_operator_delay_median_step` | AERODATABOX_BOARD | integer | -96 to 192 | median revision of the same airline's other departures |
| `same_terminal_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | late share of other departures from the same terminal |
| `board_live_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | share of departures whose times are marked live |
| `board_predicted_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | share of departures with a predicted time at least 15 minutes late |
| `same_country_departures` | AERODATABOX_BOARD | integer | 0 to 2000 | other departures to the destination's country |
| `same_country_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | late share of those with a revised time |
| `wx_crosswind_estimate_kt` | NOAA_METAR | number | 0 to 150 | rough crosswind on the departure runway shown on the board; missing without a runway |
| `wx_headwind_estimate_kt` | NOAA_METAR | number | -150 to 150 | rough headwind on that runway; negative is a tailwind |
| `taf_wind_speed_kt` | NOAA_TAF | number | 0 to 150 | forecast wind speed for the scheduled departure time |
| `taf_wind_gust_kt` | NOAA_TAF | number | 0 to 200 | forecast gust |
| `taf_visibility_sm` | NOAA_TAF | number | 0 to 100 | forecast visibility in statute miles |
| `taf_ceiling_ft` | NOAA_TAF | number | 0 to 60000 | lowest forecast broken or overcast base |
| `taf_precipitation` | NOAA_TAF | integer | 0 to 1 | rain, snow, drizzle or ice forecast |
| `taf_thunderstorm` | NOAA_TAF | integer | 0 to 1 | thunderstorm forecast |
| `taf_low_visibility_weather` | NOAA_TAF | integer | 0 to 1 | fog, mist, haze or smoke forecast |
| `taf_temporary_precipitation` | NOAA_TAF | integer | 0 to 1 | precipitation in a temporary or probability group for that time |
| `taf_temporary_thunderstorm` | NOAA_TAF | integer | 0 to 1 | thunderstorm in a temporary or probability group |
| `taf_temporary_visibility_sm` | NOAA_TAF | number | 0 to 100 | lowest visibility in those groups |
| `taf_temporary_ceiling_ft` | NOAA_TAF | number | 0 to 60000 | lowest ceiling in those groups |
| `taf_issue_age_hours` | NOAA_TAF | number | 0 to 48 | age of the forecast used |

### extended-features-3.json (33 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|
| `reading_minutes_before_cutoff` | AERODATABOX_BOARD | integer | 0 to 1440 | minutes between receiving the board and the prediction cutoff |
| `provider_update_age_minutes` | AERODATABOX_BOARD | integer | 0 to 20160 | minutes since the provider last changed this flight's row, when read |
| `airport_history_departures_30d` | AERODATABOX_BOARD_HISTORY | integer | 0 to 500000 | departures seen in the last 30 days |
| `airport_history_late_share_30d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | late share over 30 days |
| `airline_history_departures_7d` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100000 | departures of this airline at the departure airport seen in the last 7 days |
| `airline_history_late_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airline at the departure airport, 24h |
| `airline_history_cancelled_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airline at the departure airport, 24h |
| `airline_history_late_share_72h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airline at the departure airport, 72h |
| `airline_history_cancelled_share_72h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airline at the departure airport, 72h |
| `airline_history_late_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airline at the departure airport, 7d |
| `airline_history_cancelled_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airline at the departure airport, 7d |
| `route_history_departures_7d` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100000 | departures of this airport to this destination seen in the last 7 days |
| `route_history_late_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airport to this destination, 24h |
| `route_history_cancelled_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airport to this destination, 24h |
| `route_history_late_share_72h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airport to this destination, 72h |
| `route_history_cancelled_share_72h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airport to this destination, 72h |
| `route_history_late_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airport to this destination, 7d |
| `route_history_cancelled_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airport to this destination, 7d |
| `carrier_network_history_departures_7d` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100000 | departures of this airline across every airport read seen in the last 7 days |
| `carrier_network_history_late_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airline across every airport read, 24h |
| `carrier_network_history_cancelled_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airline across every airport read, 24h |
| `carrier_network_history_late_share_72h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airline across every airport read, 72h |
| `carrier_network_history_cancelled_share_72h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airline across every airport read, 72h |
| `carrier_network_history_late_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share of revised departures at least 15 minutes late, this airline across every airport read, 7d |
| `carrier_network_history_cancelled_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share cancelled, this airline across every airport read, 7d |
| `earlier_reading_age_hours` | AERODATABOX_BOARD | integer | 0 to 48 | hours since the earlier reading, compared with this flight's earlier reading |
| `departure_revision_step_change` | AERODATABOX_BOARD | integer | -1000 to 1000 | change in the departure revision step, compared with this flight's earlier reading |
| `arrival_revision_step_change` | AERODATABOX_BOARD | integer | -1000 to 1000 | change in the arrival revision step, compared with this flight's earlier reading |
| `status_changed` | AERODATABOX_BOARD | integer | 0 to 1 | status differs, compared with this flight's earlier reading |
| `gate_changed` | AERODATABOX_BOARD | integer | 0 to 1 | gate differs, compared with this flight's earlier reading |
| `terminal_changed` | AERODATABOX_BOARD | integer | 0 to 1 | terminal differs, compared with this flight's earlier reading |
| `aircraft_changed` | AERODATABOX_BOARD | integer | 0 to 1 | aircraft model differs, compared with this flight's earlier reading |
| `identity_conditional` | AERODATABOX_BOARD | integer | 0 to 1 | identity tier of the flight: 1 when the provider gave no leg id and the reviewed service identity was used, else 0 |

### extended-features-context.json (0 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|

### extended-features-destination.json (24 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|
| `destination_wx_temperature_c` | NOAA_METAR | number | -90 to 60 | at the destination: air temperature |
| `destination_wx_dewpoint_c` | NOAA_METAR | number | -90 to 40 | at the destination: dew point |
| `destination_wx_wind_direction_deg` | NOAA_METAR | number | 0 to 360 | at the destination: wind direction, missing when variable |
| `destination_wx_wind_speed_kt` | NOAA_METAR | number | 0 to 250 | at the destination: wind speed |
| `destination_wx_wind_gust_kt` | NOAA_METAR | number | 0 to 300 | at the destination: gust, missing when none is reported |
| `destination_wx_visibility_sm` | NOAA_METAR | number | 0 to 100 | at the destination: visibility in statute miles, 10 or 6 where the report only gives at least |
| `destination_wx_altimeter_hpa` | NOAA_METAR | number | 800 to 1100 | at the destination: altimeter setting |
| `destination_wx_ceiling_ft` | NOAA_METAR | number | 0 to 100000 | at the destination: lowest broken or overcast base |
| `destination_wx_precipitation` | NOAA_METAR | integer | 0 to 1 | at the destination: rain, snow, drizzle or ice reported |
| `destination_wx_thunderstorm` | NOAA_METAR | integer | 0 to 1 | at the destination: thunderstorm reported |
| `destination_wx_low_visibility_weather` | NOAA_METAR | integer | 0 to 1 | at the destination: fog, mist, haze or smoke reported |
| `destination_wx_report_age_minutes` | NOAA_METAR | integer | 0 to 360 | at the destination: age of the report used |
| `destination_taf_wind_speed_kt` | NOAA_TAF | number | 0 to 150 | at the destination: forecast wind speed for the scheduled arrival time |
| `destination_taf_wind_gust_kt` | NOAA_TAF | number | 0 to 200 | at the destination: forecast gust |
| `destination_taf_visibility_sm` | NOAA_TAF | number | 0 to 100 | at the destination: forecast visibility in statute miles |
| `destination_taf_ceiling_ft` | NOAA_TAF | number | 0 to 60000 | at the destination: lowest forecast broken or overcast base |
| `destination_taf_precipitation` | NOAA_TAF | integer | 0 to 1 | at the destination: rain, snow, drizzle or ice forecast |
| `destination_taf_thunderstorm` | NOAA_TAF | integer | 0 to 1 | at the destination: thunderstorm forecast |
| `destination_taf_low_visibility_weather` | NOAA_TAF | integer | 0 to 1 | at the destination: fog, mist, haze or smoke forecast |
| `destination_taf_temporary_precipitation` | NOAA_TAF | integer | 0 to 1 | at the destination: precipitation in a temporary or probability group for that time |
| `destination_taf_temporary_thunderstorm` | NOAA_TAF | integer | 0 to 1 | at the destination: thunderstorm in a temporary or probability group |
| `destination_taf_temporary_visibility_sm` | NOAA_TAF | number | 0 to 100 | at the destination: lowest visibility in those groups |
| `destination_taf_temporary_ceiling_ft` | NOAA_TAF | number | 0 to 60000 | at the destination: lowest ceiling in those groups |
| `destination_taf_issue_age_hours` | NOAA_TAF | number | 0 to 48 | at the destination: age of the forecast used |

### extended-features-faa.json (6 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|
| `origin_faa_ground_stop` | FAA_STATUS | integer | 0 to 1 | the FAA listed a ground stop for the departure airport |
| `origin_faa_ground_delay` | FAA_STATUS | integer | 0 to 1 | the FAA listed a ground delay programme for the departure airport |
| `origin_faa_delay` | FAA_STATUS | integer | 0 to 1 | the FAA listed a general arrival or departure delay for the departure airport |
| `destination_faa_ground_stop` | FAA_STATUS | integer | 0 to 1 | the FAA listed a ground stop for the arrival airport |
| `destination_faa_ground_delay` | FAA_STATUS | integer | 0 to 1 | the FAA listed a ground delay programme for the arrival airport |
| `destination_faa_delay` | FAA_STATUS | integer | 0 to 1 | the FAA listed a general arrival or departure delay for the arrival airport |

### extended-features-history.json (9 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|
| `airport_history_windows_24h` | AERODATABOX_BOARD_HISTORY | integer | 0 to 300 | earlier board windows of the same airport that ended in the last 24 hours |
| `airport_history_departures_24h` | AERODATABOX_BOARD_HISTORY | integer | 0 to 50000 | departures on those windows |
| `airport_history_late_share_6h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share at least 15 minutes late on windows ended in the last 6 hours |
| `airport_history_late_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | the same for the last 24 hours |
| `airport_history_late_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | the same for the last 7 days |
| `airport_history_cancelled_share_24h_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | share shown cancelled in the last 24 hours |
| `airport_history_cancelled_share_7d_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | the same for the last 7 days |
| `airport_history_departures_7d` | AERODATABOX_BOARD_HISTORY | integer | 0 to 500000 | departures on windows ended in the last 7 days |
| `airport_history_after_window_share_pct` | AERODATABOX_BOARD_HISTORY | integer | 0 to 100 | of the 7-day departures, share read from a board bought after its window ended |

### extended-features-reference.json (11 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|
| `route_distance_band_250km` | AIRPORT_REFERENCE | integer | 0 to 80 | great-circle distance between the two airports in 250 km steps |
| `route_domestic` | AIRPORT_REFERENCE | integer | 0 to 1 | both airports are in the same country |
| `origin_size_class` | AIRPORT_REFERENCE | integer | 1 to 3 | OurAirports size of the departure airport: 1 small, 2 medium, 3 large |
| `destination_size_class` | AIRPORT_REFERENCE | integer | 1 to 3 | OurAirports size of the arrival airport |
| `origin_runways` | AIRPORT_REFERENCE | integer | 0 to 12 | open runways at the departure airport |
| `destination_runways` | AIRPORT_REFERENCE | integer | 0 to 12 | open runways at the arrival airport |
| `origin_longest_runway_1000ft` | AIRPORT_REFERENCE | integer | 0 to 20 | longest runway at the departure airport, whole thousands of feet |
| `destination_longest_runway_1000ft` | AIRPORT_REFERENCE | integer | 0 to 20 | longest runway at the arrival airport, whole thousands of feet |
| `origin_elevation_band_1000ft` | AIRPORT_REFERENCE | integer | -2 to 15 | departure airport elevation, whole thousands of feet |
| `destination_elevation_band_1000ft` | AIRPORT_REFERENCE | integer | -2 to 15 | arrival airport elevation, whole thousands of feet |
| `origin_world_region` | AIRPORT_REFERENCE | integer | 0 to 2 | departure airport's wide region by longitude: 0 Americas, 1 Europe, Africa and Middle East, 2 Asia and Pacific |

### extended-features.json (48 inputs)

| Input | Source | Type | Range | Meaning |
|---|---|---|---|---|
| `block_quarter_hours` | AERODATABOX_BOARD | integer | 0 to 96 | planned flight length in 15-minute steps |
| `departure_revision_step` | AERODATABOX_BOARD | integer | -96 to 192 | revised minus scheduled departure in 5-minute steps |
| `arrival_revision_step` | AERODATABOX_BOARD | integer | -96 to 192 | revised minus scheduled arrival in 5-minute steps |
| `departure_hour_local` | AERODATABOX_BOARD | integer | 0 to 23 | local hour of scheduled departure |
| `departure_weekday_local` | AERODATABOX_BOARD | integer | 0 to 6 | local weekday, Sunday is 0 |
| `departure_month_local` | AERODATABOX_BOARD | integer | 1 to 12 | local month |
| `weekend_departure` | AERODATABOX_BOARD | integer | 0 to 1 | local Saturday or Sunday |
| `night_departure` | AERODATABOX_BOARD | integer | 0 to 1 | local hour from 22 to 5 |
| `status_code` | AERODATABOX_BOARD | integer | 0 to 12 | reported status, in the order of the fixed status list |
| `shared_service_partners` | AERODATABOX_BOARD | integer | 0 to 20 | other services sold on the same departure and destination |
| `aircraft_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | an aircraft is named on the board |
| `aircraft_size_class` | AERODATABOX_BOARD | integer | 1 to 3 | 1 turboprop or regional, 2 single aisle, 3 twin aisle |
| `gate_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | a departure gate is shown |
| `terminal_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | a departure terminal is shown |
| `checkin_desk_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | a check-in desk is shown |
| `arrival_terminal_assigned` | AERODATABOX_BOARD | integer | 0 to 1 | an arrival terminal is shown |
| `live_departure_data` | AERODATABOX_BOARD | integer | 0 to 1 | the departure times are marked live |
| `departures_previous_hour` | AERODATABOX_BOARD | integer | 0 to 200 | departures scheduled in the hour before |
| `departures_next_hour` | AERODATABOX_BOARD | integer | 0 to 200 | departures scheduled in the hour after |
| `departures_same_quarter_hour` | AERODATABOX_BOARD | integer | 0 to 100 | departures scheduled in the same 15 minutes |
| `board_departures` | AERODATABOX_BOARD | integer | 0 to 1000 | departures on the requested window |
| `board_destinations` | AERODATABOX_BOARD | integer | 0 to 500 | different destinations on the window |
| `board_operators` | AERODATABOX_BOARD | integer | 0 to 200 | different airlines on the window |
| `board_revised_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | share of departures that carry a revised time |
| `board_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | of those, share at least 15 minutes late |
| `board_delay_median_step` | AERODATABOX_BOARD | integer | -96 to 192 | median departure revision in 5-minute steps |
| `board_delay_max_step` | AERODATABOX_BOARD | integer | -96 to 192 | largest departure revision in 5-minute steps |
| `board_cancelled_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | share of departures shown cancelled |
| `board_delayed_status_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | share of departures with status Delayed |
| `earlier_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | late share among departures scheduled before this one |
| `same_destination_departures` | AERODATABOX_BOARD | integer | 0 to 100 | other departures to the same destination |
| `same_destination_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | late share of those with a revised time |
| `same_operator_departures` | AERODATABOX_BOARD | integer | 0 to 500 | other departures of the same airline |
| `same_operator_late_share_pct` | AERODATABOX_BOARD | integer | 0 to 100 | late share of those with a revised time |
| `same_operator_cancelled` | AERODATABOX_BOARD | integer | 0 to 100 | other departures of the same airline shown cancelled |
| `same_terminal_departures_hour` | AERODATABOX_BOARD | integer | 0 to 200 | departures from the same terminal in the hour around |
| `wx_temperature_c` | NOAA_METAR | number | -90 to 60 | air temperature |
| `wx_dewpoint_c` | NOAA_METAR | number | -90 to 40 | dew point |
| `wx_wind_direction_deg` | NOAA_METAR | number | 0 to 360 | wind direction, missing when variable |
| `wx_wind_speed_kt` | NOAA_METAR | number | 0 to 250 | wind speed |
| `wx_wind_gust_kt` | NOAA_METAR | number | 0 to 300 | gust, missing when none is reported |
| `wx_visibility_sm` | NOAA_METAR | number | 0 to 100 | visibility in statute miles, 10 or 6 where the report only gives at least |
| `wx_altimeter_hpa` | NOAA_METAR | number | 800 to 1100 | altimeter setting |
| `wx_ceiling_ft` | NOAA_METAR | number | 0 to 100000 | lowest broken or overcast base |
| `wx_precipitation` | NOAA_METAR | integer | 0 to 1 | rain, snow, drizzle or ice reported |
| `wx_thunderstorm` | NOAA_METAR | integer | 0 to 1 | thunderstorm reported |
| `wx_low_visibility_weather` | NOAA_METAR | integer | 0 to 1 | fog, mist, haze or smoke reported |
| `wx_report_age_minutes` | NOAA_METAR | integer | 0 to 360 | age of the report used |
