# What Cycle 2 keeps for Phase 7B after the provider's data is deleted

Written 2026-12-28 from the stored field rules (run 52268856926) and `server/collection/packet.mjs`.
This is what the released software keeps, not what the original design asked for.

## Each kept row
Coarse bucket numbers, never original values, plus: horizon, run day, train/validation/test,
quality flags, a missing marker per field, and (6-hour only) the schedule-revision label.

| Feature (16 in the frozen design) | At launch | Kept long term as |
| --- | --- | --- |
| scheduled_arrival_utc | collected | bucket of minutes from departure |
| provider_revised_departure_utc | collected | bucket of minutes from departure |
| reported_pre_departure_status | collected | status group number |
| origin_icao, destination_icao, operating_carrier | used to link | **not kept** |
| origin_metar_visibility_m, origin_metar_wind_kt | **not collected** | rules would allow a bucket |
| origin and destination TAF category | **not collected** | temporary record only |
| prior_aircraft_turnaround_minutes | **not collected** | rules would allow a bucket |
| prior_aircraft_adsb_not_ground_reported | **not collected** | temporary record only |
| prior_aircraft_adsb_position_age_seconds | **not collected** | rules would allow a bucket |
| prior route and airport delay medians | **not collected** | rules would allow a bucket |
| airport_congestion_1h | **not collected** | rules would allow a bucket |

So Cycle 2 rows carry **3 of the 16 features**. A value not captured before its cutoff cannot be
added later. A model trained on these rows alone would be narrow: no airport, airline, route, time
of day, weather or history.

## Recorded as LONG_TERM_RIGHTS_REQUIRED (Packet B)
Packet B says a model input that is not approved for long-term keeping is recorded as needing
rights, never dropped silently. As model inputs, these are in that state for Cycle 2:
`origin_icao`, `destination_icao`, `operating_carrier`, and every value derived from them. They are
used only to link a record to its outcome and are not in the kept row.

## The wider original design (V3.9 sections 6 and 12)
Historical feature store, warm-up period, airborne positions and arrival estimate, aircraft
rotation and network features: none of these run at launch. They stay on the remaining-work list
under items 14, 17, 18 and 47.

## What would widen it, for a later cycle
The provider's terms let airport and airline codes be kept indefinitely to identify and link, not
as model inputs (see `config/phase6b/reviews/provider-terms-position.md`). Adding them, or anything
computed from them, needs a new signed field rule before that cycle starts.
