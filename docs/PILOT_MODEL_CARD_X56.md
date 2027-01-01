# Model card: pilot research candidate X56

**Status:** research candidate. Not promoted, not customer ready, not connected to live data. The official V3.1
shadow model is unchanged.

## What it predicts
For a scheduled departure from STL, ORD, ATL, DEN, DFW or LAX, 150 minutes beforehand: the chance of a departure delay
of 60 minutes or more, or cancellation (`material_60`). It also gives a cancellation chance, which has **not** passed
our test and should not be relied on.

## Inputs
Schedule; retained FAA notices; airport weather observations; share of that day's earlier departures already badly
delayed (origin, airline, destination airport); status of the flight that usually brings the aircraft.

## How it was built
Average of CatBoost and LightGBM. Fitted January to April 2025, calibrated May to June, tested July to August and
September to December. Saved files are hash-checked when loaded. Files: run 53126862741, artifact
`pilot-x56-census-candidate`.

## Measured (serious disruptions caught when reviewing the riskiest 10% each day)
| Period | Events | Schedule, FAA, weather | Candidate |
|---|---|---|---|
| Jul-Aug 2025 | 7,214 | 1,879 | 2,248 |
| Sep-Dec 2025 | 9,750 | 2,208 | 2,899 |

Most flagged flights are still not disrupted, and most disrupted flights are not flagged. Do not present a flag as a
prediction that the flight will be disrupted.

## When it falls back or refuses
- Status older than 30 minutes, undated, or pulled before T-150: reference model, with the reason.
- No status at all: reference model.
- Other airports, missing schedule fields, or at/after departure: no score.

## Limits
- One year of data, six airports; live receipt times of notices and weather were never recorded.
- The sample is about one fifth of six-hub departures.
- Results come from data already looked at many times during development, so they are likely optimistic. Only a
  forward test on new flights can confirm them.
