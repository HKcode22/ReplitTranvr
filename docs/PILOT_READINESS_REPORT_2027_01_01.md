# Pilot readiness report, January 1, 2027

Delivery is January 5, 23:59 Pacific. Science freeze January 4 18:00; code and evidence freeze January 5 20:00.

## Bottom line

| Level | Ready? | Meaning |
|---|---|---|
| L0: demo and historical evidence | Yes, subject to final packaging | Synthetic advisor walkthrough plus honest historical results |
| L1: 4 to 5 traveler human-only trial | No | Needs TravelPlex's written permission, a real itinerary and rights to the data sources |
| L2: proven live prediction | No | Needs outcomes collected on live flights over time |

## What improved today (historical data, six airports, 2025)

| Finding | Strength of evidence |
|---|---|
| Weather on top of FAA notices helps predict serious delays | Held in both test periods |
| Delays earlier the same day help predict serious delays, even with status 4 hours older | Held in both periods; needs a live status feed we do not have |
| A CatBoost and LightGBM average is slightly better calibrated | Not proven by the fixed rule |
| Observed weather alone gives little warning a day ahead | Measured |

## What did not work or is not shown

- Ranking objectives, balanced-mask training, other model families, tuning, traffic and history inputs: no gain by the
  rule fixed beforehand.
- Cancellations: no new input has passed in both periods. The November 2025 spike was badly under-predicted.
- The first forecast test (X22) was inconclusive because the reader lost most forecasts. X30 repeats it.
- The first same-day test (X26) used some future information and is superseded by X28.
- No result is from a live flight, a TravelPlex trip or a customer.

## What TravelPlex asked for

See the [requirement map](PILOT_TRAVELPLEX_REQUIREMENT_MAP_2027_01_01.md). The three biggest gaps:

1. **Waiver data is stale.** 34 stored waivers, latest travel end December 15, 2026; none active now.
2. **No GDS or Concur connection.** Email import is the working intake.
3. **"Earlier than today's process" is not demonstrated.** X31 and live notice measurement address it.

## Risks to the date

- Live validation cannot fit before January 5. Do not promise accuracy for that date.
- Partner items have no engineering workaround.

## Owner actions, in order

1. Ask John for written permission for a 4 to 5 traveler trial, framed as a setup and workflow test, not an accuracy test.
2. Ask for one real itinerary through a private channel, never this repository.
3. Confirm Amadeus or another GDS and correct what he was told.
4. Decide with Mahid about the live FAA advisory switch without disturbing the running experiment.
5. Find out which flight-status source you may use for same-day delays, and its cost and terms, before spending.

## Running

X23 inbound aircraft, X30 full forecasts, X31 warning ladder, X33 to X35 data checks, X36 and X39 alert table, X38
recalibration. Their results are not in this report yet.
