# The extra record inputs: what you approve

Registry: `config/phase6b/extended-features.json`, version 1, SHA-256
`d6b801d51f424a81e91d36f7813a9574f0749ac315a4a37b2f37867c3cd00c0c`. Storing them starts only when the repository variable
`UV022_EXTENDED_APPROVED_SHA256` holds that value. A changed file has another value, so it needs
a new approval. Removing the variable stops further storage.

Stored in `uv022_research.extended_feature`, keyed by the record's random id, with the record's
research expiry. Expired rows are deleted when the job next publishes. No flight number, airline,
airport, aircraft registration or clock time is stored. The signed records are unchanged.

## From the departure board already bought (36)

- `block_quarter_hours`: planned flight length in 15-minute steps
- `departure_revision_step`: revised minus scheduled departure in 5-minute steps
- `arrival_revision_step`: revised minus scheduled arrival in 5-minute steps
- `departure_hour_local`: local hour of scheduled departure
- `departure_weekday_local`: local weekday, Sunday is 0
- `departure_month_local`: local month
- `weekend_departure`: local Saturday or Sunday
- `night_departure`: local hour from 22 to 5
- `status_code`: reported status, in the order of the fixed status list
- `shared_service_partners`: other services sold on the same departure and destination
- `aircraft_assigned`: an aircraft is named on the board
- `aircraft_size_class`: 1 turboprop or regional, 2 single aisle, 3 twin aisle
- `gate_assigned`: a departure gate is shown
- `terminal_assigned`: a departure terminal is shown
- `checkin_desk_assigned`: a check-in desk is shown
- `arrival_terminal_assigned`: an arrival terminal is shown
- `live_departure_data`: the departure times are marked live
- `departures_previous_hour`: departures scheduled in the hour before
- `departures_next_hour`: departures scheduled in the hour after
- `departures_same_quarter_hour`: departures scheduled in the same 15 minutes
- `board_departures`: departures on the requested window
- `board_destinations`: different destinations on the window
- `board_operators`: different airlines on the window
- `board_revised_share_pct`: share of departures that carry a revised time
- `board_late_share_pct`: of those, share at least 15 minutes late
- `board_delay_median_step`: median departure revision in 5-minute steps
- `board_delay_max_step`: largest departure revision in 5-minute steps
- `board_cancelled_share_pct`: share of departures shown cancelled
- `board_delayed_status_share_pct`: share of departures with status Delayed
- `earlier_late_share_pct`: late share among departures scheduled before this one
- `same_destination_departures`: other departures to the same destination
- `same_destination_late_share_pct`: late share of those with a revised time
- `same_operator_departures`: other departures of the same airline
- `same_operator_late_share_pct`: late share of those with a revised time
- `same_operator_cancelled`: other departures of the same airline shown cancelled
- `same_terminal_departures_hour`: departures from the same terminal in the hour around

## From public NOAA weather reports (12)

- `wx_temperature_c`: air temperature
- `wx_dewpoint_c`: dew point
- `wx_wind_direction_deg`: wind direction, missing when variable
- `wx_wind_speed_kt`: wind speed
- `wx_wind_gust_kt`: gust, missing when none is reported
- `wx_visibility_sm`: visibility in statute miles, 10 or 6 where the report only gives at least
- `wx_altimeter_hpa`: altimeter setting
- `wx_ceiling_ft`: lowest broken or overcast base
- `wx_precipitation`: rain, snow, drizzle or ice reported
- `wx_thunderstorm`: thunderstorm reported
- `wx_low_visibility_weather`: fog, mist, haze or smoke reported
- `wx_report_age_minutes`: age of the report used

## The rights question, stated plainly

The NOAA values are public and carry none of the provider's limits. The board values rest on the
same decision as the signed records (`provider-terms-position.md`): derived before the source
expires, and unable to rebuild a record. That is weaker for these than for the signed bands.
Counts and shares over many departures add analysis. These are close to a single flight's own
values: `block_quarter_hours`, `departure_revision_step`, `arrival_revision_step`, `departure_hour_local`, `departure_weekday_local`, `departure_month_local`, `status_code`, `aircraft_size_class`. Together with the airport-level counts they describe
one flight in more detail than the signed bands do. The provider's terms say nothing about model
training, and this note is an engineering reading, not legal advice.

## Second list, approved separately (39 inputs)

Registry: `config/phase6b/extended-features-2.json`, version 2, SHA-256
`1f4cb12321b88b8bbff551fbe53218cca1c5643e0ee3a205cc744bb63509173f`. Storing these starts only when the repository variable `UV022_EXTENDED_APPROVED_SHA256_2`
holds that value. The first approval above is unchanged and works without this one.

The board inputs come from the same departure board already bought; the forecast and wind inputs
from public NOAA reports already saved. No request is added. The gate is used only
to find the departure before this one; no gate, time or identity is stored.

- `predicted_departure_step`: provider's predicted minus scheduled departure in 5-minute steps
- `predicted_arrival_step`: provider's predicted minus scheduled arrival in 5-minute steps
- `departure_runway_assigned`: a departure runway is shown
- `arrival_gate_assigned`: an arrival gate is shown
- `baggage_belt_assigned`: a baggage belt is shown
- `live_arrival_data`: the arrival times are marked live
- `arrival_hour_local`: local hour of scheduled arrival
- `clock_offset_change_hours`: destination clock offset minus origin clock offset
- `same_code_region_as_origin`: destination shares the origin's airport-code country prefix; a rough domestic flag
- `board_minutes_before_quarter_hours`: how much of the board lies before this departure, in 15-minute steps
- `departures_previous_three_hours`: departures scheduled in the three hours before
- `previous_hour_late_share_pct`: late share among departures in the hour before
- `previous_three_hours_late_share_pct`: late share among departures in the three hours before
- `previous_three_hours_cancelled_share_pct`: cancelled share among departures in the three hours before
- `same_destination_previous_gap_quarter_hours`: time since the previous departure to the same destination
- `same_destination_previous_revision_step`: revision of that previous departure, 5-minute steps
- `same_destination_next_gap_quarter_hours`: time to the next departure to the same destination
- `same_gate_previous_gap_quarter_hours`: time since the previous departure from the same gate
- `same_gate_previous_revision_step`: revision of that previous departure, 5-minute steps
- `same_operator_delay_median_step`: median revision of the same airline's other departures
- `same_terminal_late_share_pct`: late share of other departures from the same terminal
- `board_live_share_pct`: share of departures whose times are marked live
- `board_predicted_late_share_pct`: share of departures with a predicted time at least 15 minutes late
- `same_country_departures`: other departures to the destination's country
- `same_country_late_share_pct`: late share of those with a revised time
- `wx_crosswind_estimate_kt`: rough crosswind on the departure runway shown on the board; missing without a runway
- `wx_headwind_estimate_kt`: rough headwind on that runway; negative is a tailwind
- `taf_wind_speed_kt`: forecast wind speed for the scheduled departure time
- `taf_wind_gust_kt`: forecast gust
- `taf_visibility_sm`: forecast visibility in statute miles
- `taf_ceiling_ft`: lowest forecast broken or overcast base
- `taf_precipitation`: rain, snow, drizzle or ice forecast
- `taf_thunderstorm`: thunderstorm forecast
- `taf_low_visibility_weather`: fog, mist, haze or smoke forecast
- `taf_temporary_precipitation`: precipitation in a temporary or probability group for that time
- `taf_temporary_thunderstorm`: thunderstorm in a temporary or probability group
- `taf_temporary_visibility_sm`: lowest visibility in those groups
- `taf_temporary_ceiling_ft`: lowest ceiling in those groups
- `taf_issue_age_hours`: age of the forecast used

The NOAA inputs are public and carry none of the provider's limits. The runway is used only for the
wind estimate and is not stored; runway numbers are magnetic and reported wind is true, so the
estimate can be off by the local magnetic variation.

Several describe one flight closely (`predicted_departure_step`, `predicted_arrival_step`,
`arrival_hour_local`, `clock_offset_change_hours`). The rights note above applies to them with the
same or greater force. `same_code_region_as_origin` is a rough rule on airport codes, not reference
data.

## Airport history, approved separately (9 inputs)

Registry: `config/phase6b/extended-features-history.json`, version 1, SHA-256
`51e569f423c1dccc44bba53ce4794b8c613a7b288c18f587ac11cf4a1a6a41f4`. It starts only when the repository variable `UV022_HISTORY_APPROVED_SHA256` holds that value.

This one is different from the two above, because it keeps something that names an airport. For each
departure board already bought, `uv022_research.board_summary` keeps the airport code, the window,
when the board was read, and four counts (departures, with a revised time, at least 15 minutes late,
cancelled). No flight, airline, destination or aircraft. Rows expire with the research they serve.
The airport code is used to work out the inputs below and is not stored with any record.

- `airport_history_windows_24h`: earlier board windows of the same airport that ended in the last 24 hours
- `airport_history_departures_24h`: departures on those windows
- `airport_history_late_share_6h_pct`: share at least 15 minutes late on windows ended in the last 6 hours
- `airport_history_late_share_24h_pct`: the same for the last 24 hours
- `airport_history_late_share_7d_pct`: the same for the last 7 days
- `airport_history_cancelled_share_24h_pct`: share shown cancelled in the last 24 hours
- `airport_history_cancelled_share_7d_pct`: the same for the last 7 days
- `airport_history_departures_7d`: departures on windows ended in the last 7 days
- `airport_history_after_window_share_pct`: of the 7-day departures, share read from a board bought after its window ended

A share needs at least 20 departures, otherwise it is missing. There is nothing to look back on for
the first day of a cycle, and an airport's history only covers the windows that were bought. Boards
bought before their window show forecasts; the last input above says how much came from boards
bought afterwards. Counts without this approval are not kept, and the provider deletes its source
after 7 days, so windows passed before the approval are lost.

## Airport facts from independent reference data (10), a fourth file

Registry: `config/phase6b/extended-features-reference.json`, version 1, SHA-256
`5b129440a137673714855f8cd71ac1c2b1dcc861c8ca9bec43b29588429158e2`. Storing them starts only when the repository variable
`UV022_REFERENCE_APPROVED_SHA256` holds that value. The registry names the airport table it uses
by its own SHA-256, so a changed table needs a new approval.

- `route_distance_band_250km`: great-circle distance between the two airports in 250 km steps
- `route_domestic`: both airports are in the same country
- `origin_size_class`: OurAirports size of the departure airport: 1 small, 2 medium, 3 large
- `destination_size_class`: OurAirports size of the arrival airport
- `origin_runways`: open runways at the departure airport
- `destination_runways`: open runways at the arrival airport
- `origin_longest_runway_1000ft`: longest runway at the departure airport, whole thousands of feet
- `destination_longest_runway_1000ft`: longest runway at the arrival airport, whole thousands of feet
- `origin_elevation_band_1000ft`: departure airport elevation, whole thousands of feet
- `destination_elevation_band_1000ft`: arrival airport elevation, whole thousands of feet

The table is `config/phase6b/reference/airports.json`, built on 2026-12-29 from OurAirports
`airports.csv` and `runways.csv`, which OurAirports releases to the public domain without any
warranty. It holds large and medium airports and small ones with scheduled service.

No airport code, name or position is stored with a record. What should be weighed before
approving: the two airports are chosen from the provider's board, and size, runway count, longest
runway, elevation and distance taken together can narrow down which airports they were. The
other three approvals do not depend on this one.

## FAA airport programmes (6), a fifth file

Registry: `config/phase6b/extended-features-faa.json`, version 1, SHA-256
`5bf5ee1503827bd44aad2b384a2b36aa4632feb47ec1e1db6acf5383bb92f25c`. Storing them starts only when the repository variable
`UV022_FAA_APPROVED_SHA256` holds that value.

- `origin_faa_ground_stop`: the FAA listed a ground stop for the departure airport
- `origin_faa_ground_delay`: the FAA listed a ground delay programme for the departure airport
- `origin_faa_delay`: the FAA listed a general arrival or departure delay for the departure airport
- `destination_faa_ground_stop`: the FAA listed a ground stop for the arrival airport
- `destination_faa_ground_delay`: the FAA listed a ground delay programme for the arrival airport
- `destination_faa_delay`: the FAA listed a general arrival or departure delay for the arrival airport

Read from the FAA's public airport status feed, a US government source, at most every five
minutes while a record job runs, and used only if read within 15 minutes of the record. Only US
airports have a value. No airport code is stored. No paid request.

## Destination weather (December 29, 2026)

`config/phase6b/extended-features-destination.json`: 24 inputs, the current report and the forecast for
the scheduled arrival time at the destination airport. Source: NOAA aviationweather.gov (public US
government data, same terms as the origin reports). The collector asks for all large airports at once, so
no request names a flight's destination. No airport code is stored. Stored only when
`UV022_DESTINATION_APPROVED_SHA256` holds this file's sha256.
