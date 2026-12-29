# What the pilot branch has that UV022 could use

2026-12-28, pilot at `15fb765d`. Read, not merged: nothing from the pilot is in UV022.

The two are built for different jobs. The pilot scores a flight live for an advisor, from files on
one machine. UV022 keeps cutoff-bound research records with signed field rules in PostgreSQL. Code
does not move across unchanged; the methods and the reference data can.

| Pilot piece | What it does | For UV022 | When |
|---|---|---|---|
| `server/live/national.mjs` | departure and arrival boards at 30 large US airports once a day, kept as daily counts | a ready method for airline and aircraft history (items 59, 65); it is a sample of US flights, not all | Cycle 3, after the unit agreement (item 83) |
| `server/live/faa-registry.mjs` | aircraft seats, age, engines, maker and model from the FAA registry | registry facts for item 61; public source | Cycle 3; needs the aircraft registration and new signed rules |
| `server/live/weather.mjs` | METAR and TAF read from NOAA, with fuller decoding | decoding for gusts, ceiling and forecast category (items 17, 60) | Cycle 3; UV022's reader must stay cutoff-bound |
| `server/live/faa.mjs`, `nws.mjs` | FAA advisories and weather alerts as issued | item 63 | Cycle 3 |
| `server/live/retention.mjs` | deletes provider content past 6 days; longer only if an extended-caching plan is declared | same reading of the terms as UV022; UV022 has its own deletion | nothing to move |
| `server/live/source-receipt*.mjs` | saves and reads back each response before it is used | UV022 already does this in the database | nothing to move |
| PRs 1124 to 1127 | memory fixes: compact registry, slim leg index, per-day cache | relevant only if UV022 builds a 30 or 60 day index | with item 65 |
| Trained models and their 163 input names | real-data models on US history | see below | |

## The 163 saved columns

The pilot's own qualification (`docs/PILOT_163_FEATURE_SOURCE_QUALIFICATION.md`) says the list is a
list of names, not 163 inputs shown to be knowable before a cutoff: many come from final US on-time
files, assigned-after-the-fact aircraft, or notices without a recorded receive time. So UV022 takes
none of them as proven. Each would need its own source, receive time and coverage, one at a time.

By group, counts from that document: schedule 10, earlier-flight outcomes 15, same-day activity 25,
aircraft 21, inbound 5, FAA 27 and 6 inbound, NWS 16 and 4 inbound, METAR 8, TAF 12, schedule bank
11, fleet 3.

## Cost the two branches share

One RapidAPI key and one quota. The pilot's national feed alone is up to 30 airports x 2 half days
x 2 units = 120 units a day before its live watches. If both branches ask for the same airport and
day, the units are spent twice (item 83).

## The 163 columns by group, and what UV022 does about each (Dec 29)

Group sizes are from the pilot's saved model metadata as summarised in the owner's file. A UV022
counterpart is its own measure from its own source and clock, not the pilot's column.

| Pilot group | Columns | UV022 |
|---|---|---|
| Flight schedule and identity | 10 | Built as calendar and board inputs; identity only linked |
| Earlier flight outcome history | 15 | Not built: needs kept outcomes per flight, which the retention rule does not allow |
| Same-day airport and operator activity | 25 | Built from the departure board, plus airline and route history (third list) |
| Aircraft and previous legs | 21 | Not built: needs arrivals (item 94) |
| V3 inbound aircraft | 5 | Not built: arrivals or ADS-B (items 94, 18) |
| FAA origin and destination | 27 | Six status flags built (FAA list) |
| V3 inbound FAA | 6 | Not built: needs the inbound aircraft |
| NWS and SPC airport advisories | 16 | Not built: US airports only (4 of the 20 drawable); a later candidate |
| V3 inbound storm advisories | 4 | Not built: needs the inbound aircraft |
| METAR weather | 8 | Built from NOAA |
| TAF forecasts | 12 | Built from NOAA |
| Historical schedule and calendar | 11 | Calendar built; schedule history partly (airport, airline, route counts) |
| Fleet historical aggregates | 3 | Not built: needs aircraft history |
