# Pilot scientific review-capacity sensitivity to unknown flight outcomes

**Engineering date:** 2026-12-23T06:40:43.653Z UTC (Tuesday, December 22, 2026 at 10:40:43 PM PST), source branch `pilot`, parent `70037d39633afe09c1c90556b3fbffa677cf0d74`.

## Why this is real model evaluation work

Our existing advisor-ranking report allocated 5%, 10%, and 20% of **all frozen scored flights** to review without using outcome labels to select them. But it reported caught-known-events and known-event recall as if pending and censored labels were harmless. They are not: an unknown reviewed flight could later turn out to be a disruption or a false alarm; an unknown unreviewed flight could be a missed disruption. Merely reporting `knownEventRecall=1` from a single positive observation when eight other outcomes are missing can be dangerously misleading to an advisor.

## Code implemented

`server/live/frozen-review-capacity.mjs` now outputs an **additional, non-breaking** `byHead.<target>.outcomeUncertainty[rate]` table (existing capacity metrics and team model scoring are unchanged). For each of cancellation, material60, and DOT, each model version, each T−2/T−6/T−24 horizon, and each 5%/10%/20% daily UTC proxy review allocation, it computes:

- **Known/unknown coverage among actual reviewed flights** and unknown outcomes not reviewed.
- **Worst-case true recall:** all unreviewed unknowns are real disruptions, all reviewed unknowns are non-disruptions; fraction `caughtKnown / (knownEvents + unreviewedUnknown)`.
- **Best-case true recall:** all reviewed unknowns are real disruptions, all unreviewed unknowns are non-disruptions; `(caughtKnown + reviewedUnknown) / (knownEvents + reviewedUnknown)`.
- **Worst/best precision:** `caughtKnown / actualReviewed` to `(caughtKnown + reviewedUnknown) / actualReviewed`. No reviewable rows means precision is **null**, not zero.
- **Known-positive random reviewer reference:** for each UTC review day choose the **same number** of candidates from the **same rankable pool**; the exact random expectation is `selectedCount × rankableKnownEvents / rankableCount`. Aggregate over days. This is *descriptive*, not a statistically qualified A/B control or proof of real-life effectiveness. Missing labels may not be random.

In the 10-flight test case there is one known positive, one known negative, eight unknown labels. At 10% capacity the model reviews one unknown, catches zero known and has possible true recall between **0% and 50%**; at 20% it reviews two (one unknown and one known positive), giving a **12.5%–100%** recall interval. Neither number can be presented as a commercially qualified hit rate.

A fully labeled synthetic 20-flight comparison correctly collapses best/worst intervals to one observable value, while an unknown-only or entirely unrankable cohort does not claim useful precision.

## Scope and evidence

This is actual evaluated model-output analytics code, with three new numerical synthetic tests added to the original test suite, not a new model training run or invented improvement. It protects users against reporting an inflated advisor benefit from nonrandom label loss; it neither changes probabilities nor uses labels to choose flights. Existing original teammate weights, previously frozen historical rows, operational source budgets, and partner status remain unchanged.

Previous exact-head [offline CI #51267564821](https://github.com/HKcode22/ReplitTranvr/actions/runs/51267564821) **552/0** and [Mahid+Almurtada #51267564898](https://github.com/HKcode22/ReplitTranvr/actions/runs/51267564898) **100/0**. New exact-head CI still to be verified after commit. `customerReady=false`.
