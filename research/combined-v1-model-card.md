# travnr-combined-v1: model card

Research model. Historical US BTS backtest only. Not approved for customer alerts.

- Code: server/ml/combined/ (plain Node, no dependencies). Weights: models/combined/v1/ (gzip JSON, about 20 MB). Tests: tests/combined-disruption-model.test.mjs (Node output matches the Python-trained models on 520 real October 2026 flights, to 1e-6).
- Trainer: research/model-showdown/scripts/train_combined.py; features: build_features.py (Murtada's train_horizon_v3.py feature code, unchanged, plus new inputs).
- Training: BTS Oct 2025 to Aug 2026; isotonic calibration on Sep 2026; graded once on Oct 2026 (results/final-oct2026).

## What came from where
| From | Part |
|---|---|
| Murtada's model | as-of inputs: inbound plane, airports today and last hour, arrivals, the plane's earlier legs, weather reports and forecasts; tree learner; the 24 h blend includes a retrained copy of his recipe; horizon picking rule |
| Hamza's model | separate heads (cancellation; cancelled or 60+ late); calibration on a later held-out month; out-of-support flags (same minimum counts as scripts/train.mjs); timetable-pressure inputs (schedule_pressure.py); holiday input at 6 h and 24 h; sealed test and day-resampled intervals |
| New | where the inbound plane is now (its departure airport's state), cancellations so far today, LightGBM |

## Using it
```js
import { loadCombined, scoreCombined } from './server/ml/combined/combined-model.mjs';
const bundle = loadCombined('models/combined/v1');
const r = scoreCombined(bundle, input, hoursUntilDeparture); // { dot, cancel, material, horizonHours, outOfSupport, abstain }
```
`input` fields are documented in server/ml/combined/features.mjs. Live, the same counts come from airport boards and the plane lookup (Murtada's airportBoard.ts and aircraftDay.ts compute most of them).
