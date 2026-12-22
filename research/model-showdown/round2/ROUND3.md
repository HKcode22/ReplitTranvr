# Round 3: airline habits, spare planes and congestion before weather (Dec 22 2026)

Asked by Karim: find more score before the live feed, with airline-specific patterns, spare-plane cover, and airports that are backed up before weather arrives.

## Where v3 misses (September 2026, 2 h, practice month)

Full tables: results/BREAKDOWN_V3_SEP2026.md.

- Quiet-weather days hold 73% of misses; v3 catches 28% of bad flights there. On days with an FAA program it catches 70%.
- By recorded cause: airline-caused delays (crew, mechanical, ground handling) are 36% of misses and 17% caught; air-traffic delays 34% and 23% caught; late-plane delays 23% and 62% caught. Cancellations for weather or air traffic are 70% to 78% caught; airline-caused cancellations 43%.
- Recall by airline runs from 20% (Alaska) to 49% (Republic).

## Each airline's delay causes, Oct 2025 to Sep 2026 (% of its flights, 15+ min)

| Airline | Airline-caused | Late plane | Air traffic | Cancelled, airline | Cancelled, weather |
|---|---|---|---|---|---|
| Southwest | 7.2 | 12.9 | 5.0 | 0.2 | 0.5 |
| Delta | 7.2 | 6.3 | 6.6 | 1.0 | 0.7 |
| American | 8.3 | 12.6 | 6.6 | 0.2 | 1.8 |
| SkyWest | 10.2 | 4.6 | 5.4 | 0.1 | 1.4 |
| United | 6.0 | 7.2 | 10.2 | 0.2 | 0.7 |
| Republic | 5.2 | 8.8 | 9.9 | 0.8 | 2.1 |
| Envoy | 3.9 | 9.0 | 6.7 | 0.0 | 1.4 |
| Alaska | 5.7 | 7.5 | 6.6 | 0.7 | 0.5 |
| PSA | 7.2 | 14.1 | 7.1 | 0.5 | 3.8 |
| JetBlue | 9.1 | 12.2 | 10.9 | 0.9 | 1.5 |
| Frontier | 7.5 | 13.7 | 9.0 | 1.0 | 1.1 |
| Allegiant | 6.4 | 12.5 | 8.2 | 0.1 | 0.5 |

## New inputs tested (scripts/round2/build_r3.py), all as of prediction time

- Airline cause record: each airline's rate of airline-caused, late-plane, air-traffic and weather delays and of each cancellation code, at the origin (28 days), nationwide (14 days) and at the origin in the same 4-hour band (56 days).
- Spare-plane cover: the airline's share of its departures at the origin (hub size) and the planes that start their day there.
- Demand against capacity: scheduled departures in the departure hour and the 3 hours before, and scheduled arrivals in the arrival hour, over the airport's usual busiest-hour count. A NASA study of ground delay programs found this ratio, averaged over the prior 3 hours, the strongest predictor.

## Results, 2 h, top-10% hit rate

| Try | Sep 2026 | Jul 2025 | Jan 2026 |
|---|---|---|---|
| v3 | 88.6 | 95.3 | 91.6 |
| v3 + round-3 inputs | 88.7 | 95.3 | 91.6 |
| v3 + right-now + round-3 inputs | 88.8 | 95.3 | (out of memory) |
| v3, slower learning (1600 rounds) | 88.6 | 95.4 | 91.6 |
| v3, larger trees (255 leaves) | 88.6 | 95.4 | 91.4 |

None moves the score more than 0.2 points, so no candidate was frozen and the fresh months (February and August 2026) stay unused for the next real candidate.

## Why the airline inputs add nothing

v3 already reads each airline's and flight number's recent record, the plane's own record, yesterday's trouble at the airline and airport, and target encodings of airline, route and airport. A separate cause breakdown of the same history repeats what those inputs carry. Congestion before weather works through FAA programs and the scheduled-load inputs v2 already has; the explicit ratio adds no new ranking.

What's left on quiet days is mostly crew and mechanical trouble that leaves no public trace before departure. The one public signal that does see it, the inbound plane running late, is in v3 already.
