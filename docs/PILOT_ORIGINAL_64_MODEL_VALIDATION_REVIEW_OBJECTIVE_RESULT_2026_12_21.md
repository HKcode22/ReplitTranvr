# Real original 64-model experiment: validation advisor review selection vs Brier

**Source-backed research; NOT a release candidate.** Exact [new source fit CI #50984060690](https://github.com/HKcode22/ReplitTranvr/actions/runs/50984060690) and prior unmodified [64-fit original baseline #50779070366](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366) used the same official **14,764** April 2026 three-origin BTS service rows, original IEM issued TAF archive and team FAA Parquet; all 64 real algorithms were fitted in the new workflow. Source SHA, identical reference metrics and candidate identities were independently read back. Neither study proves live airline schedule/receipt source rights or future performance.

**Why test this?** The previously selected best validation-Brier T−6 cancellation model caught **0 out of 52** historically known April 6–7 cancellations in **428** top-10% daily advisor review slots. A lower Brier does not necessarily mean a useful action ranking for rare customer events.

Two **predeclared for this new run** (but post-hoc relative to already-seen evaluation days) policies: choose lowest **April 5 raw validation Brier**; versus choose most **April 5 positive events among 10%-of-all-scheduled** review slots, tiebreak fewer unknown label reviews and April 5 Brier. Neither policy sees Apr 6–7 outcomes before model selection. Fit Apr 1–4; review-only selection Apr 5; retrospective diagnosis Apr 6–7.

| Target | Horizon | April 5 review slots | Prior Brier-selected model | Test hits / false reviews (out of 428) | New validation-review model | Test hits / false reviews (out of 428) | Δ known events caught |
|---|---|---:|---|---:|---|---:|---:|
| cancel | T−2h | 218 | EXTRA_TREES / FAA_TAF | 5 / 423 | EXTRA_TREES / FAA_TAF | 5 / 423 | 0 |
| material | T−2h | 218 | EXTRA_TREES / FAA_TAF | 41 / 387 | EXTRA_TREES / FAA_ONLY | 37 / 391 | -4 |
| cancel | T−6h | 218 | LGBM_REGULARIZED / FAA_TAF | 0 / 428 | EXTRA_TREES / TAF_ONLY | 6 / 422 | +6 |
| material | T−6h | 218 | LGBM_REGULARIZED / FAA_TAF | 21 / 407 | LOGREG_BALANCED / FAA_ONLY | 22 / 406 | +1 |

## Validation-only three-objective Pareto candidates (research; no new selection)

A candidate is nondominated on April 5 validation Brier, disruptions caught at 10% of **all scheduled** daily flights, and unknown-outcome reviews. This frontier never reads Apr6-7 outcomes, but those dates were previously exposed and no model is qualified for customer release.

| Target | Horizon | Nondominated algorithm/source | Apr5 Brier | Apr5 caught | Apr5 unknown reviews |
|---|---|---|---:|---:|---:|
| cancel | T−2h | EXTRA_TREES / FAA_TAF | 0.024759 | 6 | 0 |
| material | T−2h | EXTRA_TREES / FAA_TAF | 0.075799 | 36 | 0 |
| material | T−2h | EXTRA_TREES / FAA_ONLY | 0.076020 | 39 | 0 |
| cancel | T−6h | LGBM_REGULARIZED / FAA_TAF | 0.024950 | 0 | 0 |
| cancel | T−6h | EXTRA_TREES / STATIC | 0.025243 | 1 | 0 |
| cancel | T−6h | EXTRA_TREES / FAA_TAF | 0.025312 | 2 | 0 |
| cancel | T−6h | EXTRA_TREES / TAF_ONLY | 0.026221 | 3 | 0 |
| material | T−6h | LGBM_REGULARIZED / FAA_TAF | 0.081787 | 18 | 0 |
| material | T−6h | LOGREG_L2 / FAA_TAF | 0.088694 | 19 | 0 |
| material | T−6h | LOGREG_L2 / FAA_ONLY | 0.094097 | 23 | 0 |
| material | T−6h | LOGREG_BALANCED / FAA_ONLY | 0.208881 | 26 | 0 |

## New actual-source measured conclusions

The rare cancellation T−6 comparison improves **0 → 6/52** observed event captures in identical 428 review slots with review-based selection, but **T−2 material gets worse 41 → 37/256**, and the T−6 material change is small (21 → 22/256). T−2 cancellation remains 5/52. A naive claim that this review-first policy wins universally would be false; post-hoc selection after previous examination of Apr6–7 introduces additional experimenter leakage risk, even if the code reads no evaluation labels for selecting the model.

In this source subset 10% review means **218** available April 5 review slots and **428** on April 6–7. These count all published schedules and report unknown outcomes separately. The 64 variants and original comparator already have the same immutable source hashes and prior evaluation scores; differences arise solely from the candidate selection objective, not an expanded dataset or training time claim.

## Decisions for the next genuinely new study

Retain the original Brier and review-utility objectives as **parallel research**. Neither a per-head Apr5 choice nor repeated Apr6–7 experimentation authorizes model routing, commercial notifications, financial waiver predictions, or false-confidence thresholding. Any later policy must be fixed **before** a new uncontaminated future cohort, use original issued/published/received/durable source clocks and airline schedule versions, and measure source coverage, daily reviewer capacity, recall of all eligible flights, Brier, average precision, false reviews, missed cancellations, partner decisions and costs.

**Study status:** Actual original 64-fitted source experiment verified, all outcomes historical exposed and **customerReady=false**. No new paid sources, real PNR/traveler, GDS, production database or UV022 changes.
