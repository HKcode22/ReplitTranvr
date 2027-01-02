# Start here

_Generated 2027-01-02 03:20 UTC. Captures mean: of all serious delays or cancellations, how many were in the 10% of flights an advisor would review each day (Jul-Aug 2025 / Sep-Dec 2025)._

1. [Models by goal](MODELS.md): what predicts what, how good, how they combine.
2. [Every experiment](EXPERIMENTS.md): question, result, decision, number of runs.
3. [Code and data map](CODE_AND_DATA_MAP.md): `server/` versus `scripts/`, data sources.
4. [Daily progress reports](../../checkpoints-progress/daily-reports/README.md).
5. [The plan and checklist](../../governance/COMBINED_PRODUCT/EXECUTION_PLAN.md): open work first.

## In five lines
- We predict US domestic serious delays and cancellations a few hours ahead, to help a travel advisor decide which booked flights to check.
- The best serious-delay model (X71) catches about a third of them in the 10% of flights reviewed, clearly better than timetable, FAA and weather alone.
- Cancellation prediction is weak.
- Everything so far is 2025 historical data. The new pilot models are connected to no live feed and no real booking. The official V3.1 model does have a live feed, in Mahid's experiment.
- So: **not customer ready.**

## How these files stay current
Each time work advances, the day's report in `checkpoints-progress/daily-reports/` gets a timestamped entry saying what was built, what was run, what it showed and what is next.
