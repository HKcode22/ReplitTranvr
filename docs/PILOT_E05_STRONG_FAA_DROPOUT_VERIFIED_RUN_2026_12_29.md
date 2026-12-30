# E05 stronger correlated FAA dropout — actual native training result (Dec 29 PST)

**Original implementation:** [cb7f65e7c01b](https://github.com/HKcode22/ReplitTranvr/commit/cb7f65e7c01b6179c4ea64ff4f5702b92bf2f1af)  
**Source-backed training:** [CI #52679888762](https://github.com/HKcode22/ReplitTranvr/actions/runs/52679888762), **SUCCESS**, artifact **18212466468** (named `pilot-e05-strong-vs-standard-faa-dropout`).  
**Actual execution:** 12 native LightGBM fits on original 15-month source/role cohort, including exactly two new training design candidates (one each target) and ten exact comparator refits; all 12 original saved-weight/native parity asserted by the successful workflow.  
**Independent saved-weight/paired-day/capacity archive readback:** New pinned verifier implemented in this follow-on commit; **NOT YET VERIFIED** until its own exact artifact-readback workflow passes.

## Scope and dataset

The research reconstructs Jan–Dec 2025 train (**314,050** selected six-hub scheduled rows), January 2026 calibration (**26,126**), Feb–Mar 2026 exposed development (**51,878**). It did not open sealed April 2024 labels; the original sampled national roster is **not** a full eligible six-hub census; FAA original receive-time / license qualification remains absent. The 2025 FAA and BTS data are real public historical-source inputs, while unavailable-source scenario assignment is **synthetic and outcome-blind**, not observed real operational outages.

Baseline dropout assigns 25% each nominal/origin missing/peer missing/all missing in training. Challenger trains with 25%/12.5%/12.5%/50% deterministic SHA256 day+origin grouping; evaluation masks the original model inputs independently on matched February–March flight rows. January intercept calibration is fixed by each model's nominal January predictions. **No selection** using the exposed development cohort is authorized.

## Actual calibrated historical Brier results (lower better)

| Target | Source scenario | Clean-full | Standard dropout | New stronger dropout | Strong minus standard |
|---|---|---:|---:|---:|---:|
| Cancellation | Normal | 0.0198133 | 0.0206493 | 0.0205957 | -0.0000536 |
| Cancellation | Origin FAA unavailable | 0.0213266 | 0.0211565 | 0.0214299 | +0.0002735 |
| Cancellation | Peer FAA unavailable | 0.0202340 | 0.0205515 | 0.0208164 | +0.0002649 |
| Cancellation | All FAA unavailable | 0.0214017 | 0.0211841 | 0.0215589 | +0.0003748 |
| Material60 | Normal | 0.0847419 | 0.0859365 | 0.0856644 | -0.0002722 |
| Material60 | Origin FAA unavailable | 0.0936497 | 0.0931708 | 0.0933460 | +0.0001753 |
| Material60 | Peer FAA unavailable | 0.0863555 | 0.0864146 | 0.0865572 | +0.0001426 |
| Material60 | All FAA unavailable | 0.0958603 | 0.0943600 | 0.0947852 | +0.0004252 |

Source: exact `E05_COMPLETE_STRONG_DROPOUT` native job log, not manually invented scores. These are point differences; **do not imply statistical significance**. Per-case descriptive 59-day paired bootstrap intervals and known/unknown-outcome reviewer-slot accounting are in `report.json` of the immutable source artifact; the follow-on auditor independently checks them and emits an inspectable compact report.

## Scientific conclusion and model decision

The challenger improved **normal-source** historical Brier slightly on both heads but was worse in **all three missing-family settings for both heads** under the fixed nominal January calibration. More severe training-source dropout is not automatically more robust, and this negative result limits the value of blind missingness augmentation. **No model is promoted**, no original nine-head V3.1 customer model was changed, and no real source clocks or source rights were certified. Next E05 comparison should prioritize lawful source-compatible specialists and earlier-fold selection with fresh, independently authorized source evidence, not simply increase dropout further.

**Status:** Source-run training **PASS**; finite cross-checked saved archive scorecard **IN PROGRESS** pending its own CI. L0 research demonstration only; L1 partner-authorized limited shadow and L2 validated customer release HOLD. `LIVE_CUSTOMER_HOLD` unchanged.

## Independent archive audit verification — final finite E05 experimental closure (Dec 29, 2026, 08:59 PM PST)

The follow-on pinned original artifact audit [#52682944940](https://github.com/HKcode22/ReplitTranvr/actions/runs/52682944940) **SUCCESS** on source commit `3e689737edcaf1abca4057544718b82d611ca54f`, independently rehashed **all 12 original native saved-weight files**, recalculated model-by-model paired Brier point differences and confirmed the January/February–March role boundaries and every retrospective all-scheduled fixed reviewer capacity. The bounded, nonpersonal derived scorecard artifact is **18212761677**. Exact source-commit [offline #52682944860](https://github.com/HKcode22/ReplitTranvr/actions/runs/52682944860), [ML governance #52682944840](https://github.com/HKcode22/ReplitTranvr/actions/runs/52682944840), and [blind gate #52682944910](https://github.com/HKcode22/ReplitTranvr/actions/runs/52682944910) all **SUCCESS**.

| Target | Source condition | Stronger minus standard Brier | Descriptive 95% paired-day interval | Known events captured in 10% reviewer slots: standard → strong |
|---|---|---:|---|---|
| Cancellation | Normal | -0.0000536 | [-0.0014827, +0.0010634] | 291 → 299 |
| Cancellation | Origin FAA unavailable | +0.0002735 | [-0.0000170, +0.0006395] | 210 → 184 |
| Cancellation | Peer FAA unavailable | +0.0002649 | [-0.0003091, +0.0008530] | 312 → 309 |
| Cancellation | All FAA unavailable | **+0.0003748** | **[+0.0001648, +0.0006167]** | **222 → 207** |
| Material60 | Normal | -0.0002722 | [-0.0015686, +0.0007542] | 1216 → 1218 |
| Material60 | Origin FAA unavailable | +0.0001753 | [-0.0007974, +0.0011354] | 876 → 877 |
| Material60 | Peer FAA unavailable | +0.0001426 | [-0.0007478, +0.0008790] | 1287 → 1292 |
| Material60 | All FAA unavailable | +0.0004252 | [-0.0002898, +0.0010495] | **1006 → 982** |

The cancellation all-FAA-unavailable retrospective interval is wholly positive, supporting a **negative result for this stronger-dropout design on this historical cohort**. This is a descriptive 59-day bootstrap, not an independent confirmatory prospective estimate; other intervals include zero. The fixed reviewer slots retain unknown-outcome accounting, and captured events are known retrospective BTS outcomes, not measured advisor utility. Stop treating the stronger model as an improved candidate; retain its failed challenge scientifically and do not promote or tune using the exposed Feb–Mar comparisons. Full source rights, true as-of clocks, partner permission and L1/L2 release remain HOLD.

**Finite E05 stronger source-dropout experiment status: [x] PASS as a verified negative result.** Historical model training operation count +12, but only 2 new challenger designs, 0 promoted models, 0 new customer/paid-source permissions. `LIVE_CUSTOMER_HOLD` retained.
