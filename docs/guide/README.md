# Start here

_Generated 2027-01-02 03:20 UTC. Captures mean: of all serious delays or cancellations, how many were in the 10% of flights an advisor would review each day (Jul-Aug 2025 / Sep-Dec 2025)._

1. [Models by goal](MODELS.md): what predicts what, how good, how they combine.
2. [Every experiment](EXPERIMENTS.md): question, result, decision, number of runs.
3. [Code and data map](CODE_AND_DATA_MAP.md): `server/` versus `scripts/`, data sources.
4. Daily progress: [Dec 28](progress/2026-12-28.md), [Dec 29](progress/2026-12-29.md), [Dec 30](progress/2026-12-30.md), [Dec 31](progress/2026-12-31.md), [Jan 1](progress/2027-01-01.md).
5. [The plan and checklist](../../governance/COMBINED_PRODUCT/EXECUTION_PLAN.md): open work first.

## In five lines
- We predict US domestic serious delays and cancellations a few hours ahead, to help a travel advisor decide which booked flights to check.
- The best serious-delay model (X71) catches about a third of them in the 10% of flights reviewed, clearly better than timetable, FAA and weather alone.
- Cancellation prediction is weak.
- Everything so far is 2025 historical data. Nothing is connected to a live feed or to a real booking.
- So: **not customer ready.**

## How these files stay current
Each time work advances, the day's report gets a timestamped entry saying what was built, what was run, what it showed and what is next.
