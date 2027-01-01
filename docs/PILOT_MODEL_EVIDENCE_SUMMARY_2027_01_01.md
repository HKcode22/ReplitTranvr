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
| Is the cohort clean, and does the pipeline leak the answer? | D1, D2 | 314,050 rows, no duplicates or impossible values; destination weather about 90% missing. Shuffled-label AUC 0.48–0.49. |
| Does weather help on top of schedule and FAA? | X14 | Yes for Material60 in both periods; unresolved for cancellation. The both-target rule was not met. |
| Can warning come earlier with observed data? | X17 | No useful day-ahead signal. Material60 captured at 10% review (Jul–Aug, of 7,214): 1,879 at 2.5 h, 1,375 at 6 h, 1,286 at 24 h; timetable alone 1,326. |
| Do more rows help? | X16 | Half the rows did as well as all of them. |
| Other model families, tuning, traffic/history inputs, calibration? | X18–X21, X15 | Nothing met the fixed rule. CatBoost+LightGBM average is closest. Evening delays are under-predicted. |
| Do disruptions earlier the same day help? | X26–X28 | Material60: yes, in both periods, even with status 4 hours older. Cancellation: rule not met. Needs a live status feed. |

## Later results: incoming aircraft, forecasts and the combined model

| Run | What changed | Serious disruptions caught at 10% review, Jul-Aug / Sep-Dec | Rule met |
|---|---|---|---|
| X23 | Actual incoming aircraft (hindsight, a ceiling only) | 1,683 to 2,668 / 1,910 to 3,676 (departure delay only) | Not deployable |
| X46 | Usual incoming flight's status | 1,879 to 2,222 / 2,208 to 2,682 | Yes |
| X30 | Weather forecast, 6.5 hours ahead | 1,375 to 1,516 / 1,868 to 2,043 | Yes (6.5 h only) |
| X47 | Saved combined model | 1,879 to 2,204 / 2,208 to 2,802 | Yes |
| X56 | Same model, same-day counts over every flight (matches live use) | 1,879 to 2,248 / 2,208 to 2,899 | Yes |
| X59 | Forecasts plus live, 2.5 hours ahead (CatBoost only) | 1,879 to 2,325 / 2,208 to 2,900 | Yes |
| X59 | Forecasts plus live, 6.5 hours ahead (CatBoost only) | 1,375 to 1,560 / 1,868 to 2,181 | Yes |
| X61 | X56 with flight status 90 minutes old | 1,879 to 1,950 / 2,208 to 2,501 | Yes |

X47 depends on fresh status: with status two hours older, Jul-Aug shows no proven gain. Cancellations do not pass in
both periods. All of this is historical; no live data source is connected.

## What this means for TravelPlex
- The review queue should keep ordering flights by the calibrated binary probability.
- The most promising next product step is a live feed of same-day flight status: it is the only new input that
  improved serious-delay prediction beyond weather and FAA notices. No such feed is qualified yet.
- One candidate to watch in a shadow trial: Material60 ordering while the origin FAA feed is down.
- No claim of earlier warning than current tools can be made from this work. That needs real issue and receipt
  times and a shadow trial with real itineraries.

**Same-day result in numbers (X28, clean version; X26 leaked final cancellation status and is superseded):**
CatBoost+LightGBM average with the share of earlier flights already 60+ minutes late or cancelled. Brier (lower is
better) 0.10616→0.10463 (Jul–Aug) and 0.07527→0.07345 (Sep–Dec); disruptions caught in the top 10%: 1,879→1,912
(interval includes no change) and 2,208→2,315. The comparison mixes two changes (averaging two models and the new
input); the new input with CatBoost alone also lowers Brier in both periods.

## Limits
Exposed cohorts, many comparisons without multiplicity correction, simulated outages, sampled schedules,
unverified source clocks, and no partner outcomes.

Evidence: runs 53089652863, 53087966365, 53101582627, 53103607382, 53105524541, 53108764237, 53108853849, 53109366927, 53114897968; details in
[the execution plan](../governance/COMBINED_PRODUCT/EXECUTION_PLAN.md), sections 12.6 to 12.14.
