# E05 — original Jan–Oct 2025 two-forward-fold native specialist-vs-dropout results (pre-independent readback)

**Source experimental code:** [b928afc65318](https://github.com/HKcode22/ReplitTranvr/commit/b928afc65318057e635e84ac409e52c91aa7e2ba)  
**Original source-backed CI:** [#52683620977](https://github.com/HKcode22/ReplitTranvr/actions/runs/52683620977) **SUCCESS**, completed Dec 29, 2026 PT / Dec 30 UTC.  
**Original artifact:** **18212814296**, `pilot-e05-2025-forward-two-fold-source-routing`, 12,782,869 bytes as returned by GitHub artifact metadata.  
**Independent saved-native SHA/model scorecard verification:** Separate archive-audit CI is **IN PROGRESS**; its first [source-free unit run #52686052167](https://github.com/HKcode22/ReplitTranvr/actions/runs/52686052167) FAILED from the auditor's local ZIP handle being shadowed by an inner dictionary variable. This is an *audit script* defect, not a failed original model fit. The variable has been corrected in the next pilot push, and the original artifact will be read there after unit CI passes. Preserve the failed CI as audit evidence.

## Actual original training operations and exact chronological roles

Ten publicly archived original BTS/FAA months loaded and original source-only access controls passed. Jan–Jun 2025 scheduled training sample **153,979**, Jul–Aug 2025 validation **53,507**. Expanded Jan–Aug training sample **207,486**, Sep–Oct validation **54,092**. The original source logs emitted `ACTUAL_E05_FORWARD_FIT` for all **20 LightGBM fit executions**, every five prespecified original source-compatible candidate designs × both targets × both folds, and `E05_FORWARD_2025_ONLY_COMPLETED` with `fits:20, folds:2`. These are refits of *existing* model families, not twenty new architectures, independent release candidates or proof of access to current live data. The old source selection is a capped 120k national schedule reservoir before six-hub selection, **not** the full eligible six-hub census.

All simulated FAA availability masks are outcome-blind source-family removals. The original FAA issued-time archives are *retrospective proxies*, not independently durable received-at proofs or lawful current provider rights. No 2026 outcome/calibration/exposed development or protected April2024 labels were opened for this 2025-only trial.

## Raw historical paired Brier-score contrasts from the original successful native job log

Below, **negative = fixed source-compatible route lower Brier than standard training dropout** (better point loss), **positive = worse**, on the same fold/target/scenario known-outcome rows. Values are raw predictions before any new independent archive verification, not production-ready calibration.

| Target | Synthetic source condition | Fold 1: Jul–Aug 2025 routed minus dropout | Fold 2: Sep–Oct 2025 routed minus dropout | Direction |
|---|---|---:|---:|---|
| Canc | NOMINAL | -0.000193659 | +0.000093408 | Conflicting folds |
| Canc | ORIGIN_UNAVAILABLE | +0.000187069 | +0.000205409 | Worse both folds |
| Canc | PEER_UNAVAILABLE | -0.000129372 | -0.000103165 | Better both folds |
| Canc | ALL_FAA_UNAVAILABLE | +0.000031304 | +0.000104578 | Worse both folds |
| Material60 | NOMINAL | -0.000932543 | -0.001607910 | Better both folds |
| Material60 | ORIGIN_UNAVAILABLE | -0.002308485 | +0.000489314 | Conflicting folds |
| Material60 | PEER_UNAVAILABLE | +0.000480571 | -0.000456284 | Conflicting folds |
| Material60 | ALL_FAA_UNAVAILABLE | -0.001154301 | +0.000434566 | Conflicting folds |

### What the first complete training result means

- For cancellation, the **peer-FAA-unavailable** routed origin-FAA specialist was slightly better on both earlier folds. The **origin-FAA-unavailable** peer specialist and **all-FAA-unavailable** static route were worse on both folds. Nominal had conflicting folds.
- For Material60, normal-source clean/full model was better than dropout in both earlier folds. All three missing-FAA conditions **disagreed between folds**. A single blanket specialist fallback rule is not established by these findings.
- These results are **point differences**, not claims of statistical significance or safety. Original artifact has descriptive 2025 paired-date intervals, original native SHAs, Brier/AUC/AP/ECE and unknown-outcome-aware 5/10/20% scheduled advisor capacities. The independent verifier checks these before an exact scientific conclusion/checkbox closure. No label-based post hoc router selection on these validation folds.

## Next verifications and decision

The new source-free audit verifies original **10 BTS monthly hash/selection receipts**, fold roster consistency, **20 actual native file SHA256 checks**, original fixed predeclared source route, per-date Brier paired descriptive intervals, and 5/10/20% known/unknown reviewer-slot conservation. Its unit audit is now repaired with a one-time original source readback marker; do not rerun the 15-month/10-month expensive original source acquisition or refit weights. If it passes, close only this historical two-forward-fold model-study and report bounded comparisons. Further source-valid historical calibration and independently authorized prospective partner outcomes remain separate.

**Release boundary:** No model promotion; no real TravelPlex customer data or real-schedule T-minus source receipts/rights; no paid AeroDataBox; no automatic traveler contact or booking. `LIVE_CUSTOMER_HOLD` unchanged.

## Independent original native auditor first real ZIP readback and finite CI repair (Dec 29, 2026, 09:25 PM PST)

New original native artifact audit [CI #52686343261](https://github.com/HKcode22/ReplitTranvr/actions/runs/52686343261) ran the corrected nine source-free unit tests **PASS**, downloaded the **single** pinned original source artifact #18212814296, and produced `VERIFIED_TWENTY_2025_NATIVE_FITS_NO_PROMOTION` from `scripts/audit_pilot_e05_2025_forward_archive.py`. The Python source completed all twenty native SHA256 checks and all two-fold source/month/date/paired-loss and reviewer-slot consistency checks; its aggregate printed both-fold scorecard in the job log. **But the overall Actions job FAILED** at a final workflow-only field assertion mistakenly expecting `noPromotion` in the output instead of its canonical `canPromote:false`. Original model fitting #52683620977 and native SHA/readback function were NOT the failing step. A new one-time readback workflow CI with corrected `canPromote:false`/source-right flags is now pending, and this checklist must **remain [ ] IN PROGRESS** until that exact source-backed job is green. Keep failed #52686343261 immutable as diagnostics.

The original actual 10% all-scheduled advisor review slots were **5,379 for Jul–Aug 2025** and **5,435 for Sep–Oct 2025**, including exact known/unknown accounting (zero unknown outcome reviews in the selected archived historical rosters, **not** a promise that customer outcomes are always known). The source report documents a real multi-objective trade-off: with all FAA missing in fold 1, static Material60 route lowered Brier by 0.001154301 (descriptive paired interval [−0.001646085, −0.000701094]) but caught **1,279** versus dropout's **1,301** known disruptions in the same 5,379 reviewer slots. In fold 2, static Material60 route increased Brier by 0.000434566 (worse, paired interval [+0.000078283,+0.000801684]) but caught **708** versus dropout's **695** in 5,435 review slots. Neither proper-loss nor capture alone establishes advisor value or a release choice. No prospective validation/real permission.
