# Model showdown: status

Plain-words status of the overnight test of Murtada's and Hamza's prediction models and the combined model. Updated after each step.

Last update: 2026-12-20 16:30 UTC

## Done
- Test plan written before any scoring: [TEST_PLAN.md](model-showdown-test-plan.md). Emailed to the team.
- Downloaded official BTS on-time files, October 2025 to October 2026 (13 months). October 2026 (623,037 flights) and September 2026 match the SHA-256 fingerprints recorded on pilot in reports/BTS_2026_JUN_OCT_REFERENCE.md.

- Weather: past airport reports (METAR) and forecasts (TAF) for 363 airports, Sept 30 2025 to Nov 2 2026, from the Iowa State archive. Gaps: no METAR from the archive for PBI, PPG, SPN; 18 small airports issue no forecasts.
- Hamza's registered logistic recipe (scripts/train.mjs, unchanged) retrained on Oct 2025 to Aug 2026, Sept 2026 validation, Oct 2026 sealed. Every October flight scored, outcome columns blanked first; predictions saved with SHA-256 cf70d9ae5a25... before any outcome join.
- Trial run of Murtada's pipeline without weather (2 h, October held out): tree model 78.1% hit rate in the riskiest 10%, AUC 0.806. Not the official number; the official runs include weather.
- First combined version on the September development month (no weather yet, 2 h): 82.9% hit rate vs 82.3% for the same data run through Murtada's recipe.

- Head-to-head on October 2026 done: [results/head-to-head-oct2026](../reports/combined-head-to-head-oct2026/README.md). Murtada's model is stronger at every prediction time (78.4% / 56.0% / 48.8% hit rate in the riskiest 10% at 2 h / 6 h / 24 h; Hamza's 34.7%). Emailed to the team.

- Combined model round 1 on September (development): beats Murtada's recipe at 2 h, 6 h and 24 h by 0.6 to 1.2 points. [results/dev-rounds](../reports/combined-development/README.md). Emailed.

- Rounds 2 to 5 on development months, including July 2025 and January 2026: see [results/dev-rounds](../reports/combined-development/README.md). Combined model ahead of Murtada's recipe in 8 of 9 checks; the miss (January, 24 h) traced to the timetable-count and holiday inputs.

- Final grade on sealed October 2026: [results/final-oct2026](../reports/combined-final-oct2026/README.md). Combined 80.9% / 57.7% / 49.0% hit rate at 2 h / 6 h / 24 h vs Murtada 78.4% / 56.0% / 48.8% and Hamza 34.7%. Acceptance rule met at 2 h and 6 h; 24 h is a tie.
- Combined model added as new files: server/ml/combined/, models/combined/v1/, tests/combined-disruption-model.test.mjs. Model card: [combined/README.md](combined-v1-model-card.md). Pilot test suite: 255 of 255 pass.

## Next (needs a person)
- Live test: score real flights prospectively with AeroDataBox inputs (in Replit, key stays in Replit Secrets) and compare with outcomes, to measure the plane gap.
- FAA advisory archive as a training input (www.fly.faa.gov is reachable).
- November 2026 BTS (about mid January 2027): score the frozen v1 once, unchanged.

## Where things live
- This folder, plus new files server/ml/combined/, models/combined/v1/, tests/combined-disruption-model.test.mjs, and the checkpoint index. No existing file of anyone else is changed.
- Raw flight and weather files are not in Git (too large; public sources).
