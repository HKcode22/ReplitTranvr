# v3 vs v2, blind, April and June 2026 (top-10% hit rate, blank-tail flights removed)

v3 = v2 plus the inbound plane's leg as of prediction time. Frozen in FINAL_CANDIDATE_R3.md before grading.

| Check | v2 | v3 | v3 minus v2, 95% interval |
|---|---|---|---|
| April, 2 h | 80.4% | 82.9% | +2.2 to +2.8 |
| April, 6 h | 58.9% | 65.5% | +5.7 to +7.1 |
| June, 2 h (2M rows) | 91.6% | 93.2% | +1.3 to +2.2 |
| June, 6 h (2M rows) | 72.8% | 78.8% | +5.0 to +7.2 |

AUC rises in every check (April 2 h 0.830 to 0.840, 6 h 0.753 to 0.778; June 2 h 0.846 to 0.855, 6 h 0.777 to 0.800).
v3 meets the frozen rule at both horizons. 24 h stays v2.

June ran at 2M training rows for both models because v3 at 3M needs more than the machine's 14 GB (addendum in FINAL_CANDIDATE_R3.md).
Loader memory fixes in scripts/round2/train_combined.py reproduce the September practice result to the last digit.

Live caveat: BTS records the plane that flew. A swap after prediction time would flatter this test; the live AeroDataBox test measures it.
