# Round 2 candidate, frozen before its sealed grade

Written 2026-12-20 ~19:10 UTC, before any April 2026 or June 2026 prediction is made or any outcome from those months is read for grading.

## Candidate v2

v1 recipe (combined LightGBM, isotonic calibration on the month before) plus the round-2 inputs:
- 2 h: all new inputs (plane facts, plane record, plane's evening before, airline/airport yesterday, schedule padding, busier than usual, FAA programs and morning plan, SPC outlooks, NWS warnings). No holiday input, as in v1.
- 6 h: all new inputs, holiday input kept, as in v1.
- 24 h: all new inputs except anything tied to the exact plane (tail record, evening before, legs today, the plane's type and age). The type and age the flight number usually gets over the past 28 days are kept.

Chosen from practice months only (Sep 2026, Jul 2025, Jan 2026): v2 beat v1 in every practice month at 2 h and 6 h, and at 24 h in the months tested so far.

## Sealed grade (rolling origin, blind)

| Month graded | Trained on | Calibrated on |
|---|---|---|
| April 2026 | Mar 2025 to Feb 2026 | Mar 2026 |
| June 2026 | May 2025 to Apr 2026 | May 2026 |

- v1 and v2 are trained the same way and their predictions are saved and SHA-256 hashed before outcomes are joined (`--blind`).
- Flights whose tail number BTS left blank are removed before scoring (a blank tail always means a cancelled flight, which would hand any tail-based input the answer).
- Main metric: top-10% hit rate on all flights of the month, with a paired 95% interval (days resampled). Also recall, AUC, Brier skill.
- Acceptance per horizon: v2 adopted if the paired interval for v2 minus v1 is above zero in both months.
- Note: April and June 2026 were training months inside the September 2026 practice runs, but no choice was made from a score on April or June. November 2026 (BTS mid-January) is the untouched check.

## What a live system needs for v2

- FAA advisories (fly.faa.gov, free), SPC outlooks and NWS warnings (free), FAA aircraft registry (free, monthly).
- The plane's registration and the airport boards from AeroDataBox, as in v1.
- Inputs from recent outcomes (plane record, airline and airport yesterday, schedule padding) need our own daily store of outcomes, because BTS publishes about two months late. The live shadow test builds that store from the AeroDataBox boards.
