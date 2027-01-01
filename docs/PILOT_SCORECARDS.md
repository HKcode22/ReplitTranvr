# Scorecards for the saved pilot models (X95)

[Run 53155887107](https://github.com/HKcode22/ReplitTranvr/actions/runs/53155887107), artifact `pilot-x95-candidate-audit`. Historical 2025 data, six hubs. Descriptive only: nothing is selected or promoted.

## What it shows
- **X56 serious delay** predicts about what happens overall (calibration error under 1%). Above a 50% score it under-states the risk: for example flights scored near 74% were late or cancelled about 84-85% of the time.
- **X81 serious delay** (the fallback without FAA and weather) over-states risk in September and October and for some airlines and airports.
- **Cancellation** is weak. Its average precision is 0.06 (Jul-Aug) and 0.13 (Sep-Dec), and many airlines and airports are off by more than a quarter. Do not show its number to a customer as a trustworthy percentage; use it at most to rank flights for review.

| Model | Period | Flights | Events | Average precision | Brier | Calibration slope | Caught in top 10% | Groups off by over 25% |
|---|---|---|---|---|---|---|---|---|
| X56, serious delay (all inputs) | Jul-Aug | 53,507 | 7,214 | 0.401 | 0.0996 | 1.07 | 2,248 | 1 |
| X56, serious delay (all inputs) | Sep-Dec | 106,564 | 9,750 | 0.371 | 0.0701 | 1.14 | 2,899 | 2 |
| X81, serious delay (no FAA or weather) | Jul-Aug | 53,507 | 7,214 | 0.343 | 0.1045 | 1.07 | 1,982 | 0 |
| X81, serious delay (no FAA or weather) | Sep-Dec | 106,564 | 9,750 | 0.347 | 0.0720 | 1.17 | 2,771 | 8 |
| X81, cancellation (no FAA or weather) | Jul-Aug | 53,507 | 938 | 0.064 | 0.0169 | 1.14 | 288 | 5 |
| X81, cancellation (no FAA or weather) | Sep-Dec | 106,564 | 1,462 | 0.133 | 0.0129 | 1.57 | 510 | 12 |

## Groups where the prediction is off by more than a quarter
Groups need at least 30 events.

| Model | Period | Group | Flights | Predicted | Happened |
|---|---|---|---|---|---|
| X56, serious delay (all inputs) | Jul-Aug | carrier NK | 909 | 11.8% | 9.4% |
| X56, serious delay (all inputs) | Sep-Dec | carrier AS | 1,292 | 8.0% | 6.0% |
| X56, serious delay (all inputs) | Sep-Dec | carrier B6 | 918 | 11.4% | 16.3% |
| X81, serious delay (no FAA or weather) | Sep-Dec | month 2025-09 | 27,225 | 8.4% | 6.4% |
| X81, serious delay (no FAA or weather) | Sep-Dec | month 2025-10 | 26,867 | 8.7% | 6.8% |
| X81, serious delay (no FAA or weather) | Sep-Dec | carrier AS | 1,292 | 8.9% | 6.0% |
| X81, serious delay (no FAA or weather) | Sep-Dec | carrier DL | 21,558 | 9.0% | 6.8% |
| X81, serious delay (no FAA or weather) | Sep-Dec | carrier MQ | 8,247 | 10.3% | 7.7% |
| X81, serious delay (no FAA or weather) | Sep-Dec | origin ATL | 21,556 | 9.6% | 7.5% |
| X81, serious delay (no FAA or weather) | Sep-Dec | origin DEN | 21,850 | 8.8% | 6.8% |
| X81, serious delay (no FAA or weather) | Sep-Dec | origin STL | 4,425 | 9.4% | 7.5% |
| X81, cancellation (no FAA or weather) | Jul-Aug | carrier AA | 9,539 | 2.2% | 3.3% |
| X81, cancellation (no FAA or weather) | Jul-Aug | carrier OH | 895 | 3.0% | 4.2% |
| X81, cancellation (no FAA or weather) | Jul-Aug | carrier WN | 6,250 | 1.2% | 0.8% |
| X81, cancellation (no FAA or weather) | Jul-Aug | origin DFW | 10,905 | 2.2% | 3.0% |
| X81, cancellation (no FAA or weather) | Jul-Aug | origin ORD | 11,741 | 1.6% | 2.3% |
| X81, cancellation (no FAA or weather) | Sep-Dec | month 2025-09 | 27,225 | 0.9% | 0.5% |
| X81, cancellation (no FAA or weather) | Sep-Dec | month 2025-10 | 26,867 | 0.9% | 0.5% |
| X81, cancellation (no FAA or weather) | Sep-Dec | month 2025-11 | 26,401 | 1.3% | 3.1% |
| X81, cancellation (no FAA or weather) | Sep-Dec | carrier DL | 21,558 | 0.7% | 1.2% |
| X81, cancellation (no FAA or weather) | Sep-Dec | carrier MQ | 8,247 | 1.5% | 2.4% |
| X81, cancellation (no FAA or weather) | Sep-Dec | carrier OO | 15,223 | 1.3% | 1.7% |
| X81, cancellation (no FAA or weather) | Sep-Dec | carrier UA | 17,622 | 0.8% | 0.6% |
| X81, cancellation (no FAA or weather) | Sep-Dec | carrier WN | 12,191 | 0.9% | 0.6% |
| X81, cancellation (no FAA or weather) | Sep-Dec | carrier YX | 2,681 | 2.0% | 3.7% |
| X81, cancellation (no FAA or weather) | Sep-Dec | origin ATL | 21,556 | 0.9% | 1.2% |
| X81, cancellation (no FAA or weather) | Sep-Dec | origin DEN | 21,850 | 0.8% | 0.6% |
| X81, cancellation (no FAA or weather) | Sep-Dec | origin ORD | 24,228 | 1.4% | 2.2% |

## Forecast model X71 (from X94)
[Run 53155887073](https://github.com/HKcode22/ReplitTranvr/actions/runs/53155887073). Serious delay, same flights as X56.

| Period | Average precision | Brier | Calibration slope | Caught in top 10% | Groups off by over 25% |
|---|---|---|---|---|---|
| Jul-Aug | 0.419 | 0.0982 | 1.12 | 2,325 | none |
| Sep-Dec | 0.380 | 0.0696 | 1.15 | 2,943 | carrier AS (7.9% predicted, 6.0% happened), carrier B6 (11.1%, 16.3%) |

## Refitting the percentages on recent months (X96)
[Run 53158185234](https://github.com/HKcode22/ReplitTranvr/actions/runs/53158185234). Not adopted: no model improved in both periods. For serious delays it helped in Sep-Dec and brought the percentages closer to what happened, but made no clear difference in Jul-Aug. It did not help cancellation.

## Recent cancellation rates as inputs (X97)
[Run 53167511560](https://github.com/HKcode22/ReplitTranvr/actions/runs/53167511560). Not adopted. Adding the previous day's and three days' cancellation rates did not improve cancellation prediction in either period. It helped serious delays slightly in Jul-Aug only.

## Limits
No route-level breakdown, no missing-input share per input group, no share of refused requests, and no live data source. Every flight here had a known outcome in BTS.
