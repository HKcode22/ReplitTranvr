# What Cycle 2 keeps for Phase 7B after the provider's data is deleted

Updated 2026-12-28 from the stored field rules (run 52268856926) and `server/collection/packet.mjs`.
Counts, definitions and the comparison with main: [UV022_FEATURE_INVENTORY.md](UV022_FEATURE_INVENTORY.md).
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
| origin_metar_visibility_m, origin_metar_wind_kt | collected from saved NOAA reports | bucket |
| origin and destination TAF category | **not collected** | temporary record only |
| prior_aircraft_turnaround_minutes | **not collected** | rules would allow a bucket |
| prior_aircraft_adsb_not_ground_reported | **not collected** | temporary record only |
| prior_aircraft_adsb_position_age_seconds | **not collected** | rules would allow a bucket |
| prior route and airport delay medians | **not collected** | rules would allow a bucket |
| airport_congestion_1h | counted from the departure board | bucket |

So Cycle 2 rows carry **6 of the 16 features** where the value exists. A value not captured before its cutoff cannot be
added later. A model trained on these rows alone would be narrow: no airport, airline, route, time
of day or history.

## Recorded as LONG_TERM_RIGHTS_REQUIRED (Packet B)
Packet B says a model input that is not approved for long-term keeping is recorded as needing
rights, never dropped silently. As model inputs, these are in that state for Cycle 2:
`origin_icao`, `destination_icao`, `operating_carrier`, and every value derived from them. They are
used only to link a record to its outcome and are not in the kept row.

## The wider original design (V3.9 sections 6 and 12)
Historical feature store, warm-up period, airborne positions and arrival estimate, aircraft
rotation and network features: none of these run at launch. They stay on the remaining-work list
under items 14, 18, 47, 56 to 66 and 72.

## What would widen it, for a later cycle
The provider's terms let airport and airline codes be kept indefinitely to identify and link, not
as model inputs (see `config/phase6b/reviews/provider-terms-position.md`). Adding them, or anything
computed from them, needs a new signed field rule before that cycle starts.

## What Cycle 2 loses, in one list (December 29, 2026; checklist item 96)

- Signed records keep no airport, airline, destination, route, flight number or exact time, so results
  cannot be split by them and a model cannot learn them directly.
- Kept instead: airport size, runways, distance, domestic or international, world region of the origin,
  activity and history counts for the airline and destination, and coverage counts by airport, airline
  and destination (no per-record link).
- Not recoverable later: anything about a specific airport or airline that was not turned into one of
  those inputs, aircraft rotation chains, and real departure delay.
- What would change it: a plan that allows extended caching (items 80, 107).
