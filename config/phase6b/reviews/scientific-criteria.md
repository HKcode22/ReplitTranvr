# Targets, splits and labels, fixed before any outcome is seen

Adopted 2026-12-28 by an AI agent under the owner's delegation. Written before the first Cycle 2
request, so no result could have shaped it. A change applies only to outcomes not yet examined and
is recorded here with its date. Missing a target never deletes data; it limits what may be claimed.

## Splits
By run day, carried on every kept row: days 1 to 20 train, 21 to 25 validation, 26 to 31 test.
A flight and its group stay in one split and one cycle. The same flight may have a 6-hour and a
90-minute record; both sit in that split and are never counted as two independent flights.
Cycles are pooled only after checking no group appears in two splits. Test rows are not used for
tuning or for choosing features, labels or targets.

## Collection targets, per cycle, per horizon, per split
Shares of the step before, checked daily by airport and horizon:
requested of published 90%, stored of requested 90%, records kept of flights enrolled 50%,
6-hour records verified of those kept 50%. These match `yield-alarm.json`.

## Minimum usable sample (distinct flights with a label)
train 2,000, validation 500, test 600. Below any of these, results are reported as exploratory,
with no accuracy claim for release. These are planning floors, not a power proof: flights from one
airport on one day are correlated, so intervals are computed by resampling whole airport-days.

## Labels
The only supervised label is the 6-hour schedule revision of 15 minutes or more
(`provider_schedule_revision_abs_ge_15_min`). It is not an actual gate-out delay.
90-minute and 24-hour records are kept as features only: no label is attached to them or borrowed
from the 6-hour record. Cancelled, diverted, unknown and not-yet-due are never counted as on time.
