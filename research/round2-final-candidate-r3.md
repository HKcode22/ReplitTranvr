# Round-3 candidate, frozen before grading (Dec 21 2026, 03:05 UTC)

Candidate v3 = v2 plus the inbound-leg inputs (scripts/combined-round2/build_inbound.py, z_in_*), at 2 h and 6 h. 24 h stays v2 (no firm plane).
Chosen on practice months only (Sep 2026, Jul 2025, Jan 2026); see results/ABLATIONS.md.

- 2 h: included (gain in 3 of 3 practice months).
- 6 h: included only if t51_inbound beats t21_all in at least 2 of 3 practice months. Decided from practice months before grading.

Grade: blind April and June 2026 runs, same windows as round 2 (train 2025-03..2026-02 / calibrate 2026-03 / test 2026-04, and
train 2025-05..2026-04 / 2026-05 / 2026-06). Blank-tail flights removed. Measure: top-10% hit rate, paired day bootstrap 95% interval
of v3 minus v2. v3 replaces v2 at a horizon only if the interval's lower end is above zero in both months.

Note: April and June were already used once to grade v2 against v1. Nothing about v3 was tuned on them.
November 2026 (BTS publishes about mid-January) stays untouched as the next fresh check.

## Addendum, Dec 21 04:45 UTC (before any June result was seen)

The v3 June runs ran out of memory at 3M fit rows (machine limit 14 GB), even after loader changes that leave results identical
(checked on September to the last digit). For June only, both v2 and v3 are rerun blind at 2M fit rows with the same seed and
windows, and v3 is compared with that v2 run. April stays at 3M for both.
