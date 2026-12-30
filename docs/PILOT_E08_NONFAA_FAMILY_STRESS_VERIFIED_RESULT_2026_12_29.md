# E08/E11 — verified official V3.1 single non-FAA family stress on saved heads

**Result:** December 29, 2026 Pacific / December 30 UTC. **Source:** `8d46ef8b0e9db711183b018f34fd075ebc7e925c`, `pilot` branch.
**Prespecified protocol:** [PILOT_E08_NONFAA_FAMILY_STRESS_PROTOCOL_2026_12_29.md](PILOT_E08_NONFAA_FAMILY_STRESS_PROTOCOL_2026_12_29.md).
**Native source-free experiment:** [GitHub Actions run 52680845841](https://github.com/HKcode22/ReplitTranvr/actions/runs/52680845841) **SUCCESS**, 2/2 tests, uploaded original research artifact **18210653680** (`pilot-e08-official-v31-nonfaa-family-stress`).
**Exact source commit gates:** [full offline and checkpoint 52680845724](https://github.com/HKcode22/ReplitTranvr/actions/runs/52680845724) **SUCCESS**; [ML governance 52680845702](https://github.com/HKcode22/ReplitTranvr/actions/runs/52680845702) **SUCCESS**; [blind protection 52680845699](https://github.com/HKcode22/ReplitTranvr/actions/runs/52680845699) **SUCCESS**.
**Official original V3 weights binding:** `49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693`. No model retraining or selection.

## Source/identity and design

Exact original nine-component official native combined V3.1 scorer, unchanged saved parity archive (40 material-head input vectors per T24, T6, T2 = 120 horizon-input observations; **not** an independent sample of 120 live flights). Existing V3.1 FAA plan quarantine retained. For each original horizon-input row, compute unchanged score then clone `input.extra` and **null only previously finite numeric values** for exactly one prespecified NON-FAA feature family. No alterations to archived rows, source roles, weights, probability calibration or deployed threshold. The six families are predecessor-leg (`planeLegs`), national network/feed (`nationalFeed`), prior outcome-history (`ownOutcomeLog`), origin/destination NWS (`nwsOrigin`,`nwsDest`) and aircraft (`aircraft`). No outcomes are used, so **no AUC/Brier, live outage frequencies, prospective precision or correctness** can be calculated.

Mean absolute shifts below are **absolute probability units on each selected archive**, not improvements, percentage points of customer risk, or causal source contributions. Zero where no finite source-family cells existed means **not tested**, never robust.

## Exact native saved-score sensitivity to family masking

| Horizon | Masked family | Originally finite extra cells nulled | Mean absolute cancellation shift | Mean absolute Material60 shift | Mean absolute DOT15 shift | Cancel > Material60 violations |
|---|---|---:|---:|---:|---:|---:|
| T24 | Predecessor legs | 0 (not testable) | 0 | 0 | 0 | 0/40 |
| T24 | National feed/history | 236 | 0.002180 | 0.020261 | 0.032999 | 0/40 |
| T24 | Prior outcome-history | 480 | 0.003046 | 0.026432 | 0.053218 | 0/40 |
| T24 | Origin NWS context | 320 | 0.000018 | 0.000123 | 0.000486 | 0/40 |
| T24 | Destination NWS context | 320 | 0.000128 | 0.002073 | 0.004706 | 0/40 |
| T24 | Aircraft | 0 (not testable) | 0 | 0 | 0 | 0/40 |
| T6 | Predecessor legs | 332 | 0.140507 | 0.314322 | 0.261958 | **3/40** |
| T6 | National feed/history | 476 | 0.317017 | 0.617948 | 0.499408 | **3/40** |
| T6 | Prior outcome-history | 480 | 0.001487 | 0.019700 | 0.032121 | 0/40 |
| T6 | Origin NWS context | 320 | 0 | 0.000057 | 0.000709 | 0/40 |
| T6 | Destination NWS context | 320 | 0.000236 | 0.000797 | 0.000814 | 0/40 |
| T6 | Aircraft | 157 | 0.000316 | 0.007269 | 0.010385 | 0/40 |
| T2 | Predecessor legs | 344 | 0.083576 | 0.373684 | 0.226121 | 0/40 |
| T2 | National feed/history | 440 | 0.243374 | 0.293099 | 0.291629 | **6/40** |
| T2 | Prior outcome-history | 480 | 0.001596 | 0.011673 | 0.029529 | 0/40 |
| T2 | Origin NWS context | 320 | 0 | 0.000043 | 0.000268 | 0/40 |
| T2 | Destination NWS context | 320 | 0.000109 | 0.000919 | 0.001109 | 0/40 |
| T2 | Aircraft | 157 | 0.000113 | 0.004231 | 0.008926 | 0/40 |

## Finding, refusal, scientific interpretation

**Negative coherence result is substantial on this bounded scenario:** although the previously completed official V3.1 head audit had **0/120 cancel>Material60 logical violations under its raw/V3.1/ALL-FAA stress scenarios**, new single-family NON-FAA stress produced **3/40 at T6 with predecessor-leg masking; 3/40 at T6 with national-feed masking; 6/40 at T2 with national-feed masking**. These are counts **per distinct synthetic scenario**, and must not be aggregated as twelve independent real flights. The deployed human advisor already has an inconsistent-nested-head fail-closed unscored guard; this result strengthens the case for preserving that refusal, not correcting a score by arbitrary clipping or treating arbitrary nulling as an admitted fallback.

**Largest selected-sample numeric sensitivity is the T6 national feed:** average absolute Material60 output change **0.6179475487209805**, cancellation **0.3170173727801094**, DOT **0.4994081311786648**, across 40 original archive inputs with 476 finite numeric family-feature cells removed. This can be large because those counterfactual inputs may be outside training support. It does not show that the *real* source is commonly unavailable, nor that restoring it yields this much real accuracy improvement. The NWS extra-family score changes on these inputs were small, but do not certify that future NWS features are useless. T24 planeLegs and aircraft had **zero originally finite maskable cells** and are explicitly *not tested*. All 120 unperturbed archived rows remain all-head feature-incomplete under strict active V3.1 policy.

**Decision:** the finite source-free original saved-head family stress is **PASS** as a reproducible numerical/refusal audit and identifies a plausible high-priority E05/real as-of-source issue: independently validate a family-aware reduced-source specialist or abstain rather than blindly imputing unavailable predecessor/network families. **NO approved fallback model, NO new fits, NO current customer probability, NO original source receiver timestamp qualification, NO prospective outcomes, NO model promotion.** The real source-specific routing plan, train-time feature schema, independent future evaluation, partner consent and `LIVE_CUSTOMER_HOLD` remain unchanged.

**Explicit flags:** `actualNewBaseModelFits=0`, `originalModelWeightsAltered=false`, `independentlyVerifiedOriginalSourceAvailability=false`, `measuredProviderOutageFrequency=false`, `measuredPredictiveAccuracy=false`, `modelPromoted=false`, `customerReady=false`. All protected April2024 outcomes remain sealed. L0 historical/synthetic review-only, L1 real authorized shadow HOLD, L2 validated predictive release HOLD.
