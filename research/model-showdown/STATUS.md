# Model showdown: status

Plain-words status of the overnight test of Murtada's and Hamza's prediction models and the combined model. Updated after each step.

Last update: 2026-12-20 10:35 UTC

## Done
- Test plan written before any scoring: [TEST_PLAN.md](TEST_PLAN.md). Emailed to the team.
- Downloaded official BTS on-time files, October 2025 to October 2026 (13 months). October 2026 (623,037 flights) and September 2026 match the SHA-256 fingerprints recorded on pilot in reports/BTS_2026_JUN_OCT_REFERENCE.md.

- Weather: past airport reports (METAR) and forecasts (TAF) for 363 airports, Sept 30 2025 to Nov 2 2026, from the Iowa State archive. Gaps: no METAR from the archive for PBI, PPG, SPN; 18 small airports issue no forecasts.
- Hamza's registered logistic recipe (scripts/train.mjs, unchanged) retrained on Oct 2025 to Aug 2026, Sept 2026 validation, Oct 2026 sealed. Every October flight scored, outcome columns blanked first; predictions saved with SHA-256 cf70d9ae5a25... before any outcome join.
- Trial run of Murtada's pipeline without weather (2 h, October held out): tree model 78.1% hit rate in the riskiest 10%, AUC 0.806. Not the official number; the official runs include weather.
- First combined version on the September development month (no weather yet, 2 h): 82.9% hit rate vs 82.3% for the same data run through Murtada's recipe.

- Head-to-head on October 2026 done: [results/head-to-head-oct2026](results/head-to-head-oct2026/README.md). Murtada's model is stronger at every prediction time (78.4% / 56.0% / 48.8% hit rate in the riskiest 10% at 2 h / 6 h / 24 h; Hamza's 34.7%). Emailed to the team.

- Combined model round 1 on September (development): beats Murtada's recipe at 2 h, 6 h and 24 h by 0.6 to 1.2 points. [results/dev-rounds](results/dev-rounds/README.md). Emailed.

## In progress
- Round 2: inbound plane's current airport, no month input, larger model, airline-wide input test.
- Downloading Jan to Sep 2025 flights and weather for winter and summer checks.

## Next
1. Retrain Murtada's v0.6 tree model (train_horizon_v3.py) at 24 h, 6 h and 2 h with October 2026 held out; save every test prediction and its fingerprint before outcomes are joined.
2. Score both on the same October flights; leak checks; results table.
3. Build and test the combined model; add it here as new files.

## Where things live
- This folder only. Nothing outside research/model-showdown/ is changed on this branch.
- Raw flight and weather files are not in Git (too large; public sources).
