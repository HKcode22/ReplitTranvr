# Pilot progress report, January 1 (after the external audit)

Research only. Nothing uses a live feed, nothing is approved for customers, V3.1 remains the incumbent. I do not think
the models are ready.

## Words used
- **Captured at 10%:** if an advisor reviews the riskiest 10% of flights each day, how many of the real disruptions are
  among them. Higher is better.
- **Brier:** how far the stated chances are from what happened. Lower is better.
- **X numbers:** experiments. A saved model is the file an experiment produced.

## Where the models stand (2025 history, Jul-Aug / Sep-Dec)
| Model | Inputs | 60-min delay or cancel captured | Cancellations captured | Saved |
|---|---|---|---|---|
| Reference with weather and FAA | schedule, FAA, weather | 1,879 / 2,208 | not compared here | - |
| X56 | all inputs | 2,248 / 2,899 | not accepted | yes |
| X81 | schedule and flight statuses | 1,982 / 2,771 (schedule only: 1,326 / 1,713) | 288 / 510 (schedule only: 140 / 227) | yes |
| X52 (all US airports, 1-in-20 sample) | schedule and statuses | 2,552 / 3,382 (schedule only: 1,697 / 1,823), X84 rerun without April 2024 | 404 / 550 (118 / 194) | CI artifact only, too large for Git |

Different rows of flights are used by X52, so its counts cannot be compared with the six-hub rows.

## What the audit found, and what happened
| Finding | State |
|---|---|
| Missing status counted as late; irrelevant data switched on the live model | Fixed, tested |
| Replay could pass on nothing and did not fail CI | Fixed. It failed twice, then passed (run 53138886794): 1,999 of 2,000 flights, all within 0.01 |
| Reduced-source model missing | X81 passed and saved |
| Prediction log too weak | Partly fixed |
| Tuning used later labels to choose | Repaired: the clean choice (X88) does not beat the reference; no later script reused it |
| Cancellation unresolved | X81 helps against schedule only; X89: monthly retraining does not meet the rule for cancellation; November was badly under-predicted |
| No V3.1 comparison | Not run: most test months are inside V3's training months |

## What went wrong
- My all-airport run read April 2024, a month the data standard seals. Its "with 2024 history" numbers are marked
  unusable. The loader now refuses that month. Whether to reconcile the seal is the owner's decision.
- The replay through the real service failed twice before passing. The pass covers X56 and the X81
  reduced-source models on historical data (runs 53138886794 and 53142692273), not X71 or any live feed.
- The demo had scored a flight to Cancun. Unseen airports and airlines are now refused.
- My CI runs share a queue with the live UV022 study. I cancelled runs I did not need.

## Newest results
- Monthly retraining helps serious delays: captured 2,238 to 2,368 (Jul-Aug), 2,853 to 2,945 (Sep-Dec).
- Forecasts added to statuses (X71) capture 2,325 and 2,943, a little above X56. The service can now build the forecast inputs and X71 material-60 is saved.
- X94 compared the two on identical flights: X71 is better than X56 on serious delays in both periods.
- X94's first replay of X71 failed: on 2025-11-30 only 97.2% of scores matched within 0.01 (needs 99%). The test sent no forecasts issued on the next UTC date, which evening flights need. That is fixed and rerunning; until it passes, X71 is not replay-verified.

- [Scorecards](PILOT_SCORECARDS.md): the serious-delay model is close to reality overall and under-states the highest risks; the cancellation model is weak and should only rank flights.

## Still open
X94 rerun of the forecast model replay; X95 scorecards; a live status source; authenticated weather and FAA timestamps; tested
models for each input combination; cancellation accuracy; the V3.1 comparison; the per-candidate run record and
subgroup audit the data standard asks for; booking, policy and waiver integration of the predictions.

The demo's numbers come from made-up flights. They show the program works, not how accurate it is.
