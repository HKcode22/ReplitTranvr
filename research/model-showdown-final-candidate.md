# Final combined candidate (frozen before October 2026 is scored)

Written 2026-12-20 14:30 UTC. Chosen only from development months: September 2026, July 2025 and January 2026. October 2026 has not been read for anything yet.

| Horizon | Model | Development checks vs Murtada's recipe (hit rate in riskiest 10%) |
|---|---|---|
| 2 h | LightGBM on Murtada's as-of inputs + where the inbound plane is now + timetable counts + cancellations so far today; no holiday input | Jul 2025 92.2 vs 91.1; Sep 2026 84.6 vs 82.7; Jan 2026 89.4 vs 88.3 |
| 6 h | same, with the holiday input | Jul 2025 71.5 vs 69.9; Sep 2026 63.3 vs 61.1; Jan 2026 73.0 vs 72.4 |
| 24 h | average of three calibrated models: Murtada's recipe, combined with holiday input, combined without it | Jul 2025 62.2 vs 60.6; Sep 2026 53.6 vs 52.4; Jan 2026 59.3 vs 58.9 |

All heads: trained Oct 2025 to Aug 2026, isotonic calibration on Sep 2026 (Hamza's later-month calibration), scored blind on Oct 2026.
Extra heads (from Hamza's three-family design): cancellation, and cancelled or departed 60+ min late, at 2 h and 6 h; at 24 h the average of the two combined models.

Candidates tried on development months before this choice: 27 runs (rounds 1 to 9, listed in results/dev-rounds). October 2026 is scored once, with this exact configuration.
