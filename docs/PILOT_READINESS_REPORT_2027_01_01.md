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
| The usual incoming flight's status (no hindsight): long delays or cancellations caught at 10% review rose 1879 to 2222 and 2208 to 2682 | Held in both periods; needs live status (X46) |
| Airport weather forecasts help about 6.5 hours ahead: caught 1375 to 1516 and 1868 to 2043 | Fixed rule met at 6.5 hours only (X30) |
| **Saved combined model: serious disruptions caught at 10% review rose 1879 to 2248 and 2208 to 2899** | Held in both periods; needs fresh live status (X56, counting every flight) |
| **Warning 6.5 hours ahead with forecasts and live status: 1375 to 1560 and 1868 to 2181** | Held in both periods (X59) |
| The gain survives status up to 90 minutes old, shrinking as it ages | Held in both periods (X61) |
| Splitting alerts across a day ahead, 6.5 h and 2.5 h flags a quarter of catches early for about 2% fewer caught | Measured on the earlier, simpler model (X31) |
| Labels match the raw government files on 313,932 flights; the sample resembles the full files | Checked (X33, X34) |
| Observed weather alone gives little warning a day ahead | Measured |

## What did not work or is not shown

- Ranking objectives, balanced-mask training, other model families, tuning, traffic and history inputs: no gain by the
  rule fixed beforehand.
- Cancellations: no new input has passed in both periods. The November 2025 spike was badly under-predicted.
- The first forecast test (X22) was inconclusive because the reader lost most forecasts. X30 repeated it.
- Forecasts did not meet the rule at 2.5 hours or 24 hours ahead.
- Recalibrating on recent days (X38) did not meet the rule.
- Destination forecasts exist here only for the six hubs, about 1 flight in 10.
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

## Partner and account items

The owner set these aside on January 1: partner permission, a real itinerary, the Amadeus/GDS statement, the live FAA
switch and the flight-status source. They do not gate model or software work. A trial with real travelers (L1) would
still need the partner's permission and rights to the data used.

## Software built January 1

Saved candidate model (X47), live input calculator (X54) and a private scoring service (X53) that refuses rather than
guesses. Not connected to any live data source. The caller must still supply schedule, FAA and weather values.

## Milestones on January 1

| Done | Status |
|---|---|
| Data checks against raw government files | Passed |
| Weather, same-day and incoming-flight signals measured | Done |
| Saved model for serious delays (2.5 h) | Passes on historical data |
| Early warning 6.5 h with forecasts | Passes on historical data |
| Private scoring service with refusal and stale-data rules | Tests pass |
| Prediction log, drift report, shortlist, reasons, waiver check | Built, not used on live flights |
| Live flight-status source | Not chosen or connected |
| Advisor screen for the model | Not built |
| Cancellation prediction improvement | Not achieved |

## Protocol incident, January 1

My all-airport run read April 2024 outcomes, a month the data standard keeps sealed, and used them in the fits that add
2024 history. Those "with 2024" numbers (2,550 and 3,412 below) must not be used to choose or promote a model. The
2025-only numbers (2,450 and 3,292) did not use them. The loader now refuses that month.

## The most deployable result (X52)

A model using only the schedule and flight status works at every US airport, including Hawaii flights: serious
disruptions caught at 10% daily review rose from 1,502 to 2,450 (Jul-Aug) and from 1,823 to 3,292 (Sep-Dec) against
a schedule-only baseline, on a 1-in-20 sample. It needs a live departure board and inbound flight status; no weather
or FAA feed. Historical data only.

## Running

X52 all airports and more history, X63 candidate review and tuning, X71 saved candidate with forecasts.
