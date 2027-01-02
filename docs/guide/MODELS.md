# The models, by goal

_Generated 2027-01-02 03:20 UTC. Captures mean: of all serious delays or cancellations, how many were in the 10% of flights an advisor would review each day (Jul-Aug 2025 / Sep-Dec 2025)._

## What are we predicting?
| Name | Means | Share of flights that have it |
|---|---|---|
| Serious delay ("material 60") | cancelled, or left 60+ minutes late | 13% (Jul-Aug), 9% (Sep-Dec) |
| Cancellation | cancelled | 1.8% / 1.4% |
| DOT | arrived 15+ min late, cancelled or diverted | only in the official V3.1 model |
| Connection risk | you miss the next flight | a lookup table, not a trained model |

## The official model versus the research models
- **V3.1 (official, "incumbent")**: the team's combined model in `models/combined/v3`, run by `server/ml/combined/`. It has separate LightGBM models for 2, 6 and 24 hours ahead, each for DOT, cancel and serious delay (9 outputs). It is what the live experiment scores with. Nothing I did changes it.
- **Pilot candidates (research)**: the newer models in `models/candidates/pilot-*`, written in Python. None is promoted. They have **not** yet been compared with V3.1 on the same flights (open item T2).

## Why do several models "combine"?
Two different things, both called combining:
1. **Averaging (ensemble).** Inside one candidate, a CatBoost model and a LightGBM model each give a percentage and the answer is their average. Two different methods make different mistakes, so the average is steadier.
2. **Routing (fallback).** The prediction service holds several candidates and uses the richest one whose inputs are present: X71 (needs forecasts, weather, FAA) -> X56 (needs weather, FAA) -> X81 (needs neither). It never adds them together; it picks one and says which.

Inside each candidate there is also a simpler **reference** model used when no flight status is available.

## Serious delay
| Model | Needs | Caught Jul-Aug / Sep-Dec | State |
|---|---|---|---|
| Timetable only | booking | 1,326 / 1,713 | baseline to beat |
| Schedule + FAA + weather | plus public sources | 1,879 / 2,208 | reference |
| X81 backup | timetable + flight status | 1,982 / 2,771 | saved, replay passed |
| X56 | all of the above | 2,248 / 2,899 | saved, replay passed |
| **X71 (best)** | X56 + airport forecasts | 2,325 / 2,943 | saved, replay passed |
| X84 | any US airport, timetable + status | different sample: 1,697->2,552 / 1,823->3,382 | passes; not in the service |

Out of 7,214 (Jul-Aug) and 9,750 (Sep-Dec) serious delays. So even the best catches about one third in the reviewed 10%. Most flagged flights still leave roughly on time.

## Which live sources does the best model need? (X98)
Each row refits the model without one source. Serious delays caught, Jul-Aug / Sep-Dec; with everything: 2,325 / 2,900 (CatBoost half only, so slightly below X71's 2,943).

| Removed | Caught | Needed? |
|---|---|---|
| Usual inbound flight | 2,078 / 2,546 | yes, matters most |
| Same-day flight status | 2,225 / 2,764 | yes |
| FAA notices | 2,186 / 2,858 | yes |
| Airport forecasts | 2,238 / 2,853 | yes |
| Observed weather reports | 2,352 / 2,922 | no measurable loss |
| FAA notices and observed weather | 2,085 / 2,887 | yes |

"Needed" means removing it made the percentages measurably worse in at least one period ([run 53241077292](https://github.com/HKcode22/ReplitTranvr/actions/runs/53241077292)). Historical data only.

## Earlier warning (about 6.5 hours)
X71's 6.5-hour variant: 1,375 -> 1,604 / 1,868 -> 2,219. Results exist; that variant is **not saved or replayed** (open).

## Cancellation
| Model | Caught | State |
|---|---|---|
| Schedule + FAA + weather | 346 / 423 | reference |
| All inputs including flight status | 372 / 546 | best measured, no accepted saved model |
| X81 backup | 140->288 / 227->510 (against timetable only) | saved; output marked ranking only |
| X56, X71 full versions | did not pass the two-period rule | not saved |

Out of 938 / 1,462 cancellations. **This is the weakest goal.** X89, X96 and X97 tried monthly retraining, recalibration and recent rates without a pass.

## Connection risk
X65 table: history of late arrivals by airline, route, time of day and layover. Beats a flat rate for 45-90 minute layovers. It ignores the next flight running late.

## How good are the percentages?
See [scorecards](../PILOT_SCORECARDS.md).
