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
