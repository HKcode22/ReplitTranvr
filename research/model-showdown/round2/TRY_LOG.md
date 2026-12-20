# Round 2 try log

Every try, in order. Hit rate = share of the riskiest 10% of flights each day that were disrupted (15+ min late, cancelled or diverted). "vs base" = points against the v1 recipe on the same month and horizon. Practice months only: Sep 2026, Jul 2025, Jan 2026.

| try_id | horizon | month | hit_rate | vs_base | auc | brier_skill | change |
|---|---|---|---|---|---|---|---|
| t00_base | 2 h | 2026-09 | 84.6% | +0.0 | 0.819 | 0.318 | v1 recipe, no new inputs |
| t00_base | 2 h | 2025-07 | 92.2% | +0.0 | 0.822 | 0.355 | v1 recipe, no new inputs |
| t01_all | 2 h | 2025-07 | 93.9% | +1.7 | 0.837 | 0.383 | all new inputs (history+plane+FAA+NWS) |
| t00_base | 2 h | 2026-01 | 89.4% | +0.0 | 0.840 | 0.360 | v1 recipe, no new inputs |
| t01_all | 2 h | 2026-01 | 90.7% | +1.3 | 0.856 | 0.392 | all new inputs (history+plane+FAA+NWS) |
| t01_all | 2 h | 2026-09 | 86.8% | +2.2 | 0.837 | 0.349 | all new inputs (history+plane+FAA+NWS) |
| t20_base | 6 h | 2026-09 | 63.3% | +0.0 | 0.743 | 0.159 | v1 6h recipe, no new inputs |
| t21_all | 6 h | 2026-09 | 67.9% | +4.6 | 0.769 | 0.192 | all new inputs |
| t20_base | 6 h | 2025-07 | 71.5% | +0.0 | 0.745 | 0.201 | v1 6h recipe, no new inputs |
| t21_all | 6 h | 2025-07 | 76.1% | +4.6 | 0.764 | 0.231 | all new inputs |
| t20_base | 6 h | 2026-01 | 73.0% | +0.0 | 0.745 | 0.193 | v1 6h recipe, no new inputs |
| t21_all | 6 h | 2026-01 | 78.3% | +5.3 | 0.790 | 0.255 | all new inputs |
| t30_base | 24 h | 2026-09 | 53.4% | +0.0 | 0.713 | 0.109 | v1 24h combined (holiday) component, no new inputs |
| t31_all_notail | 24 h | 2026-09 | 56.7% | +3.4 | 0.727 | 0.123 | new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept |
| t30_base | 24 h | 2025-07 | 62.7% | +0.0 | 0.717 | 0.157 | v1 24h combined (holiday) component, no new inputs |
| t31_all_notail | 24 h | 2025-07 | 64.7% | +2.0 | 0.722 | 0.165 | new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept |
| t30_base | 24 h | 2026-01 | 55.2% | +0.0 | 0.668 | 0.086 | v1 24h combined (holiday) component, no new inputs |
| t31_all_notail | 24 h | 2026-01 | 60.9% | +5.7 | 0.718 | 0.132 | new inputs except plane/tail (not firm at 24h); usual plane for the flight number kept |
