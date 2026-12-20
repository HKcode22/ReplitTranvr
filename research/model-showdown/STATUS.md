# Model showdown: status

Plain-words status of the overnight test of Murtada's and Hamza's prediction models and the combined model. Updated after each step.

Last update: 2026-12-20 07:55 UTC

## Done
- Test plan written before any scoring: [TEST_PLAN.md](TEST_PLAN.md). Emailed to the team.
- Downloaded official BTS on-time files, October 2025 to October 2026 (13 months). October 2026 (623,037 flights) and September 2026 match the SHA-256 fingerprints recorded on pilot in reports/BTS_2026_JUN_OCT_REFERENCE.md.

## In progress
- Downloading past airport weather reports (METAR) and forecasts (TAF) from the Iowa State archive for every airport in those files.
- Retraining Hamza's registered logistic recipe (scripts/train.mjs) on October 2025 to September 2026.

## Next
1. Retrain Murtada's v0.6 tree model (train_horizon_v3.py) at 24 h, 6 h and 2 h with October 2026 held out; save every test prediction and its fingerprint before outcomes are joined.
2. Score both on the same October flights; leak checks; results table.
3. Build and test the combined model; add it here as new files.

## Where things live
- This folder only. Nothing outside research/model-showdown/ is changed on this branch.
- Raw flight and weather files are not in Git (too large; public sources).
