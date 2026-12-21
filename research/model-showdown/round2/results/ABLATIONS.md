# Input groups: what each one is worth (2 h, top-10% hit rate)

Practice months only (September 2026, July 2025, January 2026). Each row trains the same model with one input group removed,
or with one group added. Numbers include blank-tail flights; the blank-tail check is at the bottom.

| Try | Sep 2026 | Jul 2025 | Jan 2026 |
|---|---|---|---|
| v1 recipe, no new inputs | 84.6 | 92.2 | 89.4 |
| All round-2 inputs (v2) | 86.8 | 93.9 | 90.7 |
| minus FAA programs | 85.1 | 93.4 | 90.3 |
| minus NWS outlooks and warnings | 86.8 | 93.9 | 90.6 |
| minus plane type, age, model | 86.6 | 93.9 | 90.6 |
| minus this plane's 7/30-day record | 86.7 | 94.1 | 90.5 |
| minus plane's evening before and legs today | 86.5 | 93.9 | (not run) |
| minus airline and airport yesterday | 86.9 | 94.1 | 90.6 |
| minus schedule padding and taxi | 86.5 | 93.7 | (not run) |
| minus busier-than-usual | 86.7 | 94.0 | (not run) |
| **v2 plus the inbound plane's leg** | **88.6** | **95.3** | **91.6** |
| v2 plus inbound plus the system right now | 88.6 | 95.5 | 91.9 |

## What it says

- FAA ground stops and delay programs are the one group v2 can't lose: 1.7, 0.5 and 0.4 points. Every other single group moves 0.3 points or less, because the groups overlap.
- The inbound plane's leg is the largest single addition so far: +1.9, +1.4 and +0.9 points. It uses only what a flight-status feed shows at prediction time: whether the inbound plane has left yet, its departure delay if it has, how overdue it is if it hasn't, the scheduled turn time, and FAA and storm state at its origin.
- The system right now (each airline's and airport's departures in the last 2 hours) adds 0.0 to 0.3 points on top. A full live departures board for every airport isn't worth buying for this.

## Blank-tail check (flights BTS records with no plane number are all cancellations)

| | Sep | Jul | Jan |
|---|---|---|---|
| v2, blank tails removed | 86.5 | 93.5 | 88.4 |
| v2 + inbound, blank tails removed | 88.3 | 94.9 | 89.6 |
| v2 + inbound + right now, blank tails removed | 88.3 | 95.0 | 89.9 |

The inbound gain holds: +1.8, +1.4 and +1.2 points.

## Caveat

BTS records the plane that actually flew. A live feed shows the plane assigned at prediction time, which is the same plane on most flights, but a swap after that time would make the test look better than live. The live AeroDataBox test measures this, because it stores the assigned plane at each prediction.
