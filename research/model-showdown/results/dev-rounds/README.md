# Development rounds (October 2026 stays sealed)

Every round: train Oct 2025 to Jul 2026, calibrate Aug 2026, judge on Sep 2026 (development month). Gains must also hold on earlier months (Jan to Sep 2025, being added) before a candidate gets its single October score.

## Round 1
| Horizon | Murtada recipe (same months): hit rate riskiest 10% / AUC | Combined r1: hit rate / AUC |
|---|---|---|
| 2 h | 82.7% / 0.812 | 83.3% / 0.815 |
| 6 h | 61.1% / 0.736 | 62.3% / 0.739 |
| 24 h | 52.4% / 0.710 | 53.4% / 0.713 |

Combined r1 = Murtada's as-of inputs and weather + Hamza's schedule pressure and holiday inputs + cancellations so far today + LightGBM; separate heads for cancellation (2 h AUC 0.922) and cancelled-or-60+-late (2 h AUC 0.868). Isotonic calibration on August did not improve Brier over the raw model (kept raw as the option to compare).

## Round 2 (September 2026, 2 h unless noted)
| Variant | Hit rate riskiest 10% | AUC |
|---|---|---|
| r1 combined | 83.3% | 0.815 |
| + where the inbound plane is now (its departure airport's state so far today and last hour) | 84.5% | 0.819 |
| same, no month input | 84.6% | 0.817 |
| same, + airline-wide state today (needs a national feed live) | 84.6% | 0.819 (no gain, so not needed) |
| same, larger model (2,000 rounds, 255 leaves) | 84.6% | 0.819 |
| 6 h with inbound-airport inputs | 63.3% (Murtada recipe 61.1%) | 0.743 |

## Round 3: other seasons (train Jan to May 2025 / calibrate Jun / judge Jul 2025; train Jan to Nov 2025 / calibrate Dec / judge Jan 2026)
| Check | Murtada recipe | Combined r2 |
|---|---|---|
| July 2025, 2 h | 91.1% | 92.3% |
| July 2025, 6 h | 69.9% | 71.5% |
| July 2025, 24 h | 60.6% | 62.7% |
| January 2026, 2 h | 88.3% | 89.2% |
| January 2026, 6 h | 72.4% | 73.0% |
| January 2026, 24 h | 58.9% | 55.2% (miss) |

## Round 5: the January 24 h miss
Learner swap does not explain it (Murtada inputs with LightGBM: 58.6%). Removing the four timetable-count and holiday inputs fixes it (59.6%). Removing the airport-bank inputs instead makes it worse (53.7%). Round 6 isolates which of the four and what removing them costs in other months.

Note: training on 19 months (Jan 2025 to Aug 2026) ran out of memory on this machine; that test is set aside.
