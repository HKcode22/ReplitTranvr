# Development rounds (October 2026 stays sealed)

Every round: train Oct 2025 to Jul 2026, calibrate Aug 2026, judge on Sep 2026 (development month). Gains must also hold on earlier months (Jan to Sep 2025, being added) before a candidate gets its single October score.

## Round 1
| Horizon | Murtada recipe (same months): hit rate riskiest 10% / AUC | Combined r1: hit rate / AUC |
|---|---|---|
| 2 h | 82.7% / 0.812 | 83.3% / 0.815 |
| 6 h | 61.1% / 0.736 | 62.3% / 0.739 |
| 24 h | 52.4% / 0.710 | 53.4% / 0.713 |

Combined r1 = Murtada's as-of inputs and weather + Hamza's schedule pressure and holiday inputs + cancellations so far today + LightGBM; separate heads for cancellation (2 h AUC 0.922) and cancelled-or-60+-late (2 h AUC 0.868). Isotonic calibration on August did not improve Brier over the raw model (kept raw as the option to compare).
