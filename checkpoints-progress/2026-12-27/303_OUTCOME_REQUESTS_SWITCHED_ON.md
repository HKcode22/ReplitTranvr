# 303. Outcome requests switched on (2026-12-27 Pacific)

- Released 4662825203, login audit matched (run 52242436025).
- Set `UV022_OUTCOME_REVIEW_APPROVED_SHA256` (the owner-approved file, unchanged) and
  `UV022_POST_LIFECYCLE_INTENT_ENABLED=1`. To switch off: delete the second variable.
- First wake (run 52242766268): three outcome jobs succeeded, `NO_OUTCOME_DAY_DUE`, no provider call.
- The first request cannot be sent before Jan 2.

## To correct at the next review
The approved review says 8 requests a day over 2-hour windows. Cycle 2 needs 4 (26 days) or 8
(5 days), over 2- or 4-hour windows: 8 to 16 units. It overstates the cost.

## Not proven
Matching and the label bundle with composed values, and any real flight.
