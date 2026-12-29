# UV022 feature inventory

2026-12-28. Counts come from `server/collection/pre.mjs`, the signed field rules (readback run
52268856926), your database census of Dec 28 and main at `7c17d960`.

## Counts

| Level | Count | Note |
|---|---|---|
| Properties of one board flight record in the provider's specification | 11 | nested: 11 per departure or arrival, 3 airline, 4 aircraft, 9 location (below) |
| Provider response stored | the whole departure board, temporarily | deleted within 23 to 168 hours |
| Planned pre-departure inputs (frozen) | 16 | |
| Allowed into long-term records | 10 | one band each |
| Filled in Cycle 2 records from this release | 6 | when the value exists |
| Allowed but not filled | 4 | turnaround, airport delay, route delay, position age |
| Used only to link, not kept | 3 | origin, destination, carrier |
| Temporary record only | 3 | two forecast categories, "not on the ground" |
| Labels | 1 | schedule revision of 15 minutes or more, 6-hour records only; the gate-out delay slot stays empty |
| Record details, not inputs | 7 | record ID, horizon, run day, split, missing marks, quality marks, censoring |
| Model columns | not defined | made by Phase 7B (item 86) |
| Extra inputs beside the records, list 1 | 48 | 36 board, 12 weather. Approved by you; stored once the research tables are installed |
| Extra inputs, list 2 | 39 | 25 board, 2 runway wind, 12 forecast. Waiting for `UV022_EXTENDED_APPROVED_SHA256_2` |
| Extra inputs, airport history | 9 | from boards already bought. Waiting for `UV022_HISTORY_APPROVED_SHA256` |
| Extra inputs seen filled in a real production record | 0 | no production record yet |

Not counted as information: missing marks, copies and encodings of the same value.

## The 6 filled inputs

| Input | Definition | Source | Knowable | Missing when |
|---|---|---|---|---|
| Arrival lead | minutes from departure to scheduled arrival, banded | departure board | at the response | no arrival time given |
| Departure shift | revised minus scheduled departure, banded | departure board | at the response | no revised time given |
| Status | provider status group | departure board | at the response | |
| Busyness | departures scheduled in the 60 minutes around the flight, inside the requested window; cancelled, cargo, private, charter and codeshare rows left out; banded | same board | at the response | window under an hour |
| Visibility | origin report, metres, banded; "10+ miles" and "9999/CAVOK" count as the reporting ceiling | NOAA report saved at least 2 minutes before the response, observed within 6 hours | at the response | no saved report, or none stating it |
| Wind | origin report, knots, banded | same | at the response | no saved report, variable without a speed |

## Why four approved inputs stay empty

A board request covers at most four hours of departures, and it is made before a cutoff that is
itself six hours ahead of the flight. So none of the flights on that board has left yet.

| Input | What it needs that Cycle 2 does not have |
|---|---|
| Airport departure delay median | departures that already happened: a second board or the delay-statistics endpoint (both cost units and need a signed route), or kept history |
| Route departure delay median | the same, for one route |
| Previous-flight turnaround | the arriving aircraft: an arrivals board and the aircraft registration |
| Previous-aircraft position age | the ADS-B job (item 18) |

## What the departure board offers

From the provider's specification 1.15.4.0 (`doc.aerodatabox.com/docs/openapi-rapidapi-v1.json`),
read through a page-reading tool; the property lists came from its summary of that part, so check
a name before coding against it. Availability varies by airport and flight.

| Part | Properties | Used today |
|---|---|---|
| Flight record | movement, departure, arrival, number, callSign, status, codeshareStatus, isCargo, aircraft, airline, location | number and codeshare to identify; status; departure; arrival |
| Departure and arrival | airport, scheduledTime, revisedTime, **predictedTime**, runwayTime, **terminal, checkInDesk, gate**, baggageBelt, runway, quality | airport, scheduledTime, revisedTime |
| Aircraft | reg, modeS, **model**, image | none as inputs |
| Airline | name, iata, icao | code, to link |
| Location | altitude, pressure altitude, pressure, ground speed, track, vertical speed, time, lat, lon | not requested |

The bold ones arrive in responses already paid for and are not used (item 66). Each needs a new
signed rule before a record can hold it. The specification also lists delay-statistics and
route-statistics endpoints, which cost further units and could fill "airport delay" and "route
delay" without history of our own.

## Independent sources' terms

| Source | What its page says | Before use |
|---|---|---|
| NOAA Aviation Weather | 100 requests a minute; 30 days of history; no licence statement in the page text | in use; read its disclaimer page |
| ADSB.lol | ODbL 1.0 (share-alike on a published derived database); 500 requests a day without a key | keep its values separable; decide on share-alike |
| BTS on-time data | no official reuse statement found by search; US federal works are generally not copyrighted (general rule, not BTS's own words) | read [transtats](https://transtats.bts.gov/ontime/Index.aspx) terms by hand |
| FAA airport status | no single public-domain statement; release of airspace-status data is governed by [Order 1200.22F](https://www.faa.gov/documentLibrary/media/Order/Order_1200.22F.pdf) (search result, not read in full) | read that order before item 63 |

## Compared with main before the restart

| Part of the original design | On main | In UV022 |
|---|---|---|
| 16 planned inputs, 10 allowed, 1 label | same | same |
| Inputs actually present in records (71 records, owner census) | state 71, arrival lead 70, departure shift 66, other 7 empty | 3, now 6 |
| Historical feature store | table and reading code; only a test ever wrote to it; 0 rows | table present, 0 rows; reading code not carried over |
| Warm-up and minimum support (f.8 12.2.1) | rules in code (airport, route 7 days; tail 1; at least 5 flights) | **not carried over** (item 65) |
| ADS-B and airborne tables | six tables, 0 rows; the one collector was a finite trial that ended Nov 1 | code for one input, no job (item 18) |
| Arrival estimate (airborne) | designed, never run | not built |
| Three horizons | 24, 6 and 1.5 hours | 6 labelled, 1.5 features only, 24 paused |

So the narrow record did not start with the restart. What the restart left behind is code that had
rules for history but no job feeding it.

## Proposed inputs, not built

Rights: **R** one provider record (needs an extended-caching plan to keep exactly), **D** computed
across many responses or with independent data, **I** independent source. None of these is in the
signed rules, so none can enter a record before new rules are signed.

| Family | Inputs | Source | Rights |
|---|---|---|---|
| Calendar | scheduled hour, weekday, weekend, month | board | R |
| Schedule | scheduled duration, great-circle distance, domestic or international | board and reference data | R, I |
| Revisions | departure and arrival shift size, revision count, trend, minutes since last; status changes; gate, terminal and aircraft changes | repeated boards | R, D |
| Airport | size class, runway count, position, elevation, typical daily departures | reference data, own history | I, D |
| Airport history | departure delay median and share over 15 minutes, last 1, 6 and 24 hours; cancellation share; destination the same | own outcomes, BTS (US) | D, I |
| Route history | delay median and share over 15 minutes, cancellation share, flights per week | own outcomes, BTS (US) | D, I |
| Carrier history | delay and cancellation share, 1, 3, 7 and 30 days; at the origin airport | own outcomes, BTS (US) | D, I |
| Aircraft | type, age, seats; flights in 7 days; previous-flight delay and arrival state; turnaround; 30-day tail delay and cancellation share | registry, arrival boards, own history | I, R, D |
| Inbound | distance left, arrival slack, speed, height, position age | ADSB.lol | I |
| Weather | gusts, direction, crosswind, ceiling, temperature, dew point, pressure, rain or snow, storms, report age; forecast category at both ends | NOAA | I |
| Restrictions | ground stop or delay program at either end (US) | FAA | I |

The pilot's 163 columns are a reference for these, not yet checked for what is knowable before the
cutoff (item 82).

## What Cycle 2 does without

- No airport, airline or route in any record. They cannot be added later.
- No time of day, weekday or season.
- No history of any kind, aircraft, inbound flight or forecast.
- No 24-hour records; the 1.5-hour records have no label.
- The label is "the provider changed the schedule by 15 minutes or more", not "the flight left late".
- Cancelled and diverted flights are not marked apart from unknown ones.
