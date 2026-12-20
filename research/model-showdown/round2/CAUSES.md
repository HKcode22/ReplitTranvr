# Every known cause of a flight delay or cancellation, and whether the model can see it

Round 2, started 2026-12-20. This list is the input audit Karim asked for. Each row says how often the cause shows up, whether a live system could know it 24, 6 or 2 hours before departure, where historical data for a fair test lives, whether the combined model v1 uses it, and the test priority.

## How often each cause shows up (BTS, Oct 2025 to Oct 2026, 7,680,733 flights)

- 22.5% of flights arrive 15+ minutes late, 1.80% are cancelled, 0.29% are diverted.
- Cancellations by the airline's own cause code: weather 60.0%, airline (crew, maintenance, ops) 22.3%, air traffic system 17.6%, security 0.1%.
- Delay minutes by cause: late-arriving aircraft 40.4%, airline 32.7%, air traffic system 21.1%, weather at the airport 5.8%, security 0.1%.
- BTS cause codes are used only to explain misses, never as model inputs (the airline reports them after the flight).

## What the September 2026 2-hour misses look like (dev model)

- Missed disruptions by cause: airline 35.2%, air traffic system 34.9%, late aircraft not caught 22.1%, weather 3.4%.
- Share caught in the top 10%: late aircraft 62.7%, air traffic system 18.6%, airline 15.5%.
- 41.5% of misses are small 15 to 29 minute delays; 61.9% had an on-time plane so far that day.
- 55% of false alarms arrived late by under 15 minutes; 38% left 15+ late and made the time up in the air. Most false alarms are near-misses.

## The list

Legend for "Live": Y = a live system can know it at that horizon; P = partly; N = no. "In v1": Y / P / N.

| # | Cause | Live 24/6/2 h | Historical source for a fair test | In v1 | Priority |
|---|---|---|---|---|---|
| 1 | Weather at origin and destination, now | N/P/Y | Iowa State METAR archive | Y | done |
| 2 | Forecast weather at both ends (TAF) | P/Y/Y | Iowa State TAF archive | Y | done |
| 3 | Severe thunderstorm outlook for the day (SPC day 1, 2, 3) | Y/Y/Y | Iowa State SPC outlook by point | N | high |
| 4 | Winter storm, ice, blizzard, hurricane, fog, wind watches and warnings | Y/Y/Y | Iowa State NWS warning archive (VTEC) by point | N | high |
| 5 | En-route storms between the two airports | P/P/Y | SPC outlook along the route midpoint; convective SIGMETs | N | medium |
| 6 | FAA ground stop at origin or destination | N/P/Y | FAA ATCSCC advisory archive (fly.faa.gov) | N | high |
| 7 | FAA ground delay program, airspace flow program, arrival and scheduling delays | N/P/Y | FAA ATCSCC advisory archive | N | high |
| 8 | FAA morning operations plan (expected programs for the day) | N/Y/Y | FAA ATCSCC advisory archive | N | high |
| 9 | Air traffic control staffing shortages | N/P/Y | "STAFFING" in FAA advisory text | N | high |
| 10 | Government shutdown flight cuts (Nov 2025 FAA order) | Y/Y/Y | FAA order dates, airport list | N | medium |
| 11 | Plane type (regional jet vs mainline, model) | P/Y/Y | BTS tail number + FAA aircraft registry | N | high |
| 12 | Plane age | P/Y/Y | FAA aircraft registry year built | N | high |
| 13 | This plane's own recent record (cancellations and delays in past 30 days) | P/Y/Y | BTS by tail, as of the day before | N | high |
| 14 | How many legs the plane flies today and which leg this is | P/Y/Y | BTS schedule by tail | P | high |
| 15 | Late inbound plane and where it comes from | N/P/Y | BTS, as of prediction time | Y | done |
| 16 | Turn time between inbound and this flight | P/Y/Y | BTS schedule | Y | done |
| 17 | Upstream airport trouble (where the plane is now) | N/P/Y | BTS, as of prediction time | Y | done |
| 18 | First flight of the day (overnight maintenance, crew no-show) | Y/Y/Y | BTS schedule | P | high |
| 19 | Airline schedule padding (scheduled block time vs typical) | Y/Y/Y | BTS, past 60 days | N | high |
| 20 | Scheduled traffic vs typical at that airport and hour | Y/Y/Y | BTS schedule | P | high |
| 21 | Airport capacity under weather (arrival rate) vs demand | N/P/Y | FAA advisories give arrival rates in programs | N | medium |
| 22 | Airline network trouble today (cancellations across the airline) | N/P/Y | BTS as of prediction time; live needs a network feed | P | high |
| 23 | Airline trouble yesterday (crew and planes out of place) | Y/Y/Y | BTS, day before | N | high |
| 24 | Crew duty limits and crew connections | N/N/N | not public; proxy: late arrivals the night before | N | medium (proxy) |
| 25 | Regional airline operating for a major airline | Y/Y/Y | BTS operating carrier | Y | done |
| 26 | Hub vs outstation | Y/Y/Y | BTS counts | Y | done |
| 27 | Day of week, hour, month | Y/Y/Y | schedule | Y | done |
| 28 | Holidays and peak travel days | Y/Y/Y | calendar | Y | done |
| 29 | Big events (Super Bowl, conventions), school breaks | Y/Y/Y | event calendars | N | low |
| 30 | Airport construction, runway closures | P/P/P | FAA NOTAMs (no public archive) | N | low (no archive) |
| 31 | De-icing (snow, freezing rain, cold) | P/Y/Y | METAR and TAF | P | medium |
| 32 | Southern airports in snow (low snow-removal capacity) | P/Y/Y | METAR x airport | P | medium |
| 33 | Heat weight limits (hot days, short runways) | Y/Y/Y | METAR temperature | N | low |
| 34 | Strong crosswind or runway direction change | P/Y/Y | METAR wind | P | low |
| 35 | Airline IT outages | N/N/P | shows up as airline-wide cancellations today | P | via #22 |
| 36 | Volcanic ash, space launches, military airspace | N/P/Y | FAA advisory archive | N | low |
| 37 | Mechanical problems | N/N/P | not public; proxy: #12, #13, #18 | N | via proxies |
| 38 | Passenger loads, bags, medical diversions, bird strikes | N/N/N | not public | N | none |
| 39 | Flight's own on-time record | Y/Y/Y | BTS history | Y | done |
| 40 | Route on-time record | Y/Y/Y | BTS history | Y | done |

## Plan

Test the "high" rows first, one at a time and then together, on September 2026, July 2025 and January 2026. Log every try with what changed and its score in TRY_LOG.md. Grade the winner once on April 2026 and June 2026, which have not been used for any choice, and later on November 2026.

## Status after round 2 (Dec 20, 21:00 UTC)

Now in v2: rows 3 (SPC outlooks), 4 (NWS watches and warnings), 6 and 7 (FAA ground stops, delay programs, arrival and scheduling delays), 8 (morning operations plan), 9 (staffing named as the cause), 11 and 12 (plane type and age; at 24 h the usual plane for the flight number), 13 (plane's 7 and 30 day record), 14 (legs today), 18 (the plane's evening before), 19 (schedule padding), 20 (busier than usual), 22 and 23 (airline and airport trouble the previous day).

Still out: 5 (en-route storms), 10 (shutdown cuts; not in any graded month), 21 (arrival rate vs demand), 24 (crew), 29 (events), 30 (NOTAMs; no public archive), 33 and 34 (heat and crosswind detail), 36 to 38. Sealed April/June 2026 grade and the effect by cause are in results/.
