# Real historical operated-delay quantile regression — source-backed December 19 experiment

**Conclusion: genuine quantile regression was fitted and compared on official BTS, but is NOT a qualified live T−24/T−6/T−90 model and NOT approved for customer alerts.** Lower pinball is better; a technical CI pass does not establish a good model or an independent forward-time test.

## Authentic run / immutable artifact readback

| Evidence | Observed |
|---|---|
| Official Jan–Apr 2024 BTS training CI | [50491964171 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491964171) |
| Exact source code SHA | `03b9a17edabbdb67815341d664b550c908aaa8a6` |
| Real fitted family + quantile model SHA256 | `c8046a41e74165ceb5c3d0337907a9a56827f836af815399f4621b98e16e8730` |
| Complete original source-model research report SHA256 | `da53d4497de46fc2f9c1b171071738cf9615ba0400f3baad0eaac21153f18c63` |
| Downloadable model/report/summary archive, GitHub temporary retention | [Artifact 17311133883](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491964171/artifacts/17311133883) |
| Exact-head corrected offline regression | [50491964185 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50491964185) |
| Later strengthened identity-order research scorer CI | [50492146626 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146626) |
| Source readback for deterministic ordering change | [50492146658](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146658) — **in progress at time of this report**; its future hash and result must be recorded separately |

This was the existing capped **120,000-row schedule-first sample from 2,240,444 official 2024 BTS CSV records**. January 2024 fitted all six binary logistic heads and a separate three-quantile model, February independently calibrated binary intercepts, March provided a historical development-only comparison, and April flight outcomes remained SEALED. **28,332** Jan training flights had known operated departure-delay minutes for the quantile model; **31,647** March flights were eligible for the conditional-on-operated comparison. Cancellations and unknown delay labels were never coerced to 0 minutes. No weather issued-at snapshots, tail-assignment receipts, live status or airline waiver evidence entered the nine-feature model.

## Actually fitted algorithm

`server/ml/quantile-regression.mjs` implements three different linear **pinball-loss SGD** models q10, q50 (median), q90 using the frozen nine static BTS schedule features and 8,192 FNV-hashed dimensions. Training hyperparameters are **3 fixed epochs and step 0.08**, not chosen by looking at March outcomes. Initialization uses only Jan operated-delay empirical quantiles; predicted independent quantiles are sorted to avoid crossings. The comparison is the earlier **Jan-only hierarchical empirical carrier-route/carrier/global quantile reference** on precisely the same observed March flights.

This IS a trained quantile regression model, unlike the older training-only empirical q10/q50/q90 summary. It is still purely retrospective: final BTS schedule is not an original airline T−6 issue-time observation and the outcome here is BTS reported departure-delay minutes, not the original signed UV022 physical gate-out label.

## Real March retrospective pinball comparison

| Quantile | Genuine fitted pinball-SGD model | Frozen empirical train-only comparator | Model minus comparator | Interpretation |
|---|---:|---:|---:|---|
| q10 | **2.245780** | 2.249771 | −0.003991 | Tiny descriptive improvement |
| Median | 9.108765 | **9.084210** | +0.024555 | **Worse** than empirical baseline |
| q90 | **10.042552** | 10.361481 | −0.318929 | Descriptive improvement, not necessarily future calibrated |

All numeric losses were calculated **on the same 31,647 known-operated March flights**; none is a protected April holdout evaluation. The fit was independent of February, March and April outcomes. Raw unprojected quantiles crossed in **42 March observations**; deterministic sorting yielded noncrossing reported estimates. Actual observed cumulative coverage at nominal q10/q50/q90 was **7.71% / 45.60% / 88.51%** respectively, rather than ideal 10/50/90. This signals residual calibration mismatch, and mean pinball improvement alone cannot authorize predictive intervals or actionable traveler risk.

The real source workflow emitted `REAL_BTS_OPERATED_DELAY_PINBALL_SGD_RESEARCH_PASS` with training=28,332, development=31,647, the model/reference numeric losses above and rawCrossingCount=42. It also emitted `REAL_BTS_FAMILY_RESEARCH_TRAINED_NO_LIVE_PROMOTION` and completed model/report upload. An offline source-evidence scoring path was subsequently added to verify exact model+report SHA and serve *only research* estimates on historical anonymous inputs with sufficient training support; this is not public customer serving.

## Related material-disruption research and release refusal

The six binary direct/operated heads remained the historical control in this exact source cohort. On March 2024 the main direct material risk still recorded **Brier .074250 vs a better .073544 training-prevalence constant**, with 10% daily review **258/2,492** disruptions captured and 2,949 false reviews. The subsequent source-backed support census [50490781278](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490781278) showed only 14,877/31,917 (46.61%) historical March schedules qualify for all-six research scores. These adverse product metrics cannot be repaired by treating a conditional known-operated quantile as an unconditional cancellation/operational prediction.

## Scientific acceptance

**NO PROMOTION; customerReady:false; liveForecast:false; holdoutEvaluated:false.** Quantile models require an independent future temporal assessment, genuinely issued-at/receipt clocks at each lead time, legal rights, verified operating-leg same-flight outcome, sufficient calibration/interval coverage and acceptable risk ranking/review costs. Re-tuning on March (already reviewed) does NOT turn it into a pristine test. The anonymous prototype and synthetic booking CI remain separate from any commercial TravelPlex/waiver workflow. Model and report artifacts are temporarily retained by GitHub; the exact SHA and numerical card are durable here, but a durable full model registry is a separate uncompleted requirement.

Original source and user-controlled branch boundaries: *pilot only, not UV022*, no paid API calls, no new database/scheduler, no production writes, no protected April labels, no traveler PII/PNR, no booking or provider authorization.

## Latest exact-source reproducibility rerun — 50492146658, updated weights identity

After adding a stable flight-identity tiebreak for flights sharing date + all nine predictor tokens (and an independently SHA-verified research-only quantile scoring path that explicitly abstains on insufficient training support), **[real official BTS 50492146658 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146658)** on `pilot` source SHA `ea95b8c213c52dd470ddd818d019ff2e1efcaa85`, with original Jan–Apr BTS source total unchanged **2,240,444**, same 120,000 schedule-first cohort, 28,332 operated Jan fit and 31,647 operated March evaluation, April SEALED.

**This latest artifact supersedes the old regressor weights for reproducible offline research** (but does not deploy or promote them): model `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf`, report `3fbbc65defd4b5bcc6f45720594356fbb46803314090881847590873942443e0`, [actual four-file archive 17310974827](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146658/artifacts/17310974827), GitHub Actions only **30-day temporary retention**. The prior source run 50491964171 and its model/report SHA remain immutable historical evidence of the earlier SGD order, not overwritten.

Re-run q10/median/q90 pinball model: **2.2457800404 / 9.1087653764 / 10.0425519544**; frozen reference **2.2497709104 / 9.0842101937 / 10.3614813410**. These are numerically essentially unchanged; the model still performs worse at the median and has 42 raw crossed quantile cases. Genuine source batch reported `REAL_BTS_OPERATED_DELAY_PINBALL_SGD_RESEARCH_PASS` and `REAL_BTS_FAMILY_RESEARCH_TRAINED_NO_LIVE_PROMOTION`; the model/report SHA-matched offline scorer accepted the bundle but returned `ABSTAIN_TRAINING_SUPPORT` for the designated anonymous test schedule. That is correct refusal, not a customer forecast success. [Exact 156/156 offline regression 50492146626](https://github.com/HKcode22/ReplitTranvr/actions/runs/50492146626). **No change to customer model release NO-GO.**
