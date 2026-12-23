# Pilot daylight-saving source-board completeness: local half-days, not 12-hour UTC spans

**Engineering date:** 2026-12-23T06:25:53.146Z UTC (Tuesday, December 22, 2026 at 10:25:53 PM PST), source parent `f3908f390c4393aa04c6aaf03ffb80699abfff3d`.

## Real defect and scientific effect

The weather and flight-delay model depends on whether each airport's morning/afternoon board has actually been covered by an eligible source pull. `halfCovered` correctly used local midnight/noon for the start, but computed the local 12:00 or next-midnight end as `start+12 elapsed UTC hours`. During US daylight-saving transitions, the local midnight-to-noon half lasts **11 real hours** at the spring transition and **13 real hours** in the fall. The previous calculation rejected complete morning board coverage in the spring and incorrectly accepted incomplete morning coverage in the fall, contaminating airport pressure, airline disruption denominators and their source-missingness report.

## Actual code and tests

- `server/live/feed.mjs`: compute source half endpoints with **local wall-clock** noon and next local midnight through existing `zonedToUtc` and `addDays`, not `12 * HOUR` after local midnight. Keep the documented one-hour pull recency margin and future-half semantics unchanged.
- `tests/live-feed.test.mjs`: 2026-03-08 Los Angeles midnight 08:00Z to noon 19:00Z (11 hours); 2026-11-01 midnight 07:00Z to noon 20:00Z (13 hours); two accepted/rejected original pull proofs on each; second-half and future-half boundary regression. These are source-free fake timestamps, not provider queries.
- Previous no-active frozen grade recovery also passed [offline #51265467851](https://github.com/HKcode22/ReplitTranvr/actions/runs/51265467851) and [combined team #51265467858](https://github.com/HKcode22/ReplitTranvr/actions/runs/51265467858) at parent `f3908f390c4393aa04c6aaf03ffb80699abfff3d`. No paid APIs, live data or real customers were used.

## Limits

Correct boundary geometry **does not** prove all original airport-board rows exist or that their provider timestamp is reliable. Two-hour authentic airline-issued schedule, aircraft assignment and legal source permissions remain open. This patch does not alter weight files, validate a new model, fit or retune on exposed dates, promote a partner alert, or establish prospective AUC/Brier/capture improvement. `customerReady=false`.
