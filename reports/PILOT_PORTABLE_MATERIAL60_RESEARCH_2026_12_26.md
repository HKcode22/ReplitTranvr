# Pilot — portable Material60 research weights and frozen feature reference

**UTC:** 2026-12-27T00:17:33.126Z  
**Pacific:** Dec 26, 2026, 4:17:33 PM PST  
**Parent:** `c93abb5722731b21667842d237a1f90dfed27e49`

The exact product scorecard commit passed [offline #52029652222](https://github.com/HKcode22/ReplitTranvr/actions/runs/52029652222) (925/925, checkpoint 574) and [registered preview #52029652153](https://github.com/HKcode22/ReplitTranvr/actions/runs/52029652153). Previous schedule-support study [#52027779428 job 160866695065](https://github.com/HKcode22/ReplitTranvr/actions/runs/52027779428/job/160866695065) demonstrated a modest matched Material60 improvement but weaker cancellation capture. Original candidate weights were runner-only and deleted. This distinct engineering batch implements model portability, not another search over exposed results.

## Actual implementation

Fixed Material60 21-column LightGBM and CatBoost reproducibility refit (two intended full fits) using the identical public BTS cohort and previously frozen hyperparameters; no additional candidate selection. Train Jan/Apr/Jul/Oct 2025, calibrate Jan 2026, exposed development Feb–Mar 2026. Save actual learner bytes, training-only aggregate schedule support maps, exact training category order and calibration shifts. Compare serialized feature reconstruction exactly with original training-reference implementation across active rows and independently reload SHA-pinned model bytes and compare all 51,878 development probabilities (tolerance 1e-10). Compare observed Brier and 10% capture to prior result, report nonreproduction honestly; no promotion. New bounded anonymous offline inference command refuses private or unexpected fields, inconsistent route/hour bins, unknown critical categories (abstention), untrusted artifact bytes, unverified manifest pin, and inconsistent feature order. Two model fit receipts and a separate-process CLI readback are required in CI. Export only actual model weights, public training-sample aggregate counts, aggregate evidence and anonymous CLI smoke output. No per-flight rows, IDs, provider records or target labels in artifact.

## Execution and limits

New independent push workflow, no owner intervention. Two intended refits are reproducibility/portability work, not new hypotheses or customer validation. Existing 16 joint and eight peer-weather intended full fits still running at inspection, do not change their code. No paid AeroDataBox, private data, emails, customer activation or change to main/UV022. All output strictly research; no live forecast, independent outcome claim, or customer promotion. Scientific freeze Dec 27 18:00 PST, code/evidence freeze Dec 28 20:00 PST, delivery Dec 28 23:59 PST. Exact successor CI and weight artifact pending.
