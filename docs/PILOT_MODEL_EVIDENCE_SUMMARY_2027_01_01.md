# Pilot model evidence summary (science-freeze input, draft)

Retrospective 2025 historical research on six hubs. Source outages are simulated masks. Nothing here is a
prospective, customer-validated or promoted result. The official V3.1 shadow model stays the incumbent.

| Question | Tested | Answer |
|---|---|---|
| Does balanced-mask augmentation help? | X7 | No. Not adopted. |
| Do ranking objectives beat binary probabilities overall? | X6 | No. |
| Can a ranker be routed by source regime, chosen on an earlier fold? | X9, X11 | Supported for Material60 origin-unavailable on Jul–Aug only; not for cancellation. |
| Does CatBoost depth/learning-rate tuning help? | X10 | No adoptable gain. |
| Does a binary/ranker blend help? | X12 | Exploratory Material60 gain on Jul–Aug. |
| Do the Material60 ordering gains hold on Nov–Dec? | X13 | Only origin-unavailable blend (+169 captures at 10% review, interval [7, 357]). Nominal did not replicate. |

## What this means for TravelPlex
- The review queue should keep ordering flights by the calibrated binary probability.
- One candidate to watch in a shadow trial: Material60 ordering while the origin FAA feed is down.
- No claim of earlier warning than current tools can be made from this work. That needs real issue and receipt
  times and a shadow trial with real itineraries.

## Limits
Exposed cohorts, many comparisons without multiplicity correction, simulated outages, sampled schedules,
unverified source clocks, and no partner outcomes.

Evidence: runs 53089652863, 53087966365, 53101582627, 53103607382, 53105524541; details in
[the execution plan](../governance/COMBINED_PRODUCT/EXECUTION_PLAN.md), sections 12.6 to 12.11.
