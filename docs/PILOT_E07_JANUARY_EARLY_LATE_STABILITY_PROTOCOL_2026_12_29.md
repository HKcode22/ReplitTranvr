# Travnr pilot — E07 within-January chronological calibration stability protocol
**Pre-registered:** December 29, 2026 PST (before launching the new source-backed CI).
**Branch:** `pilot`. **Prior reference:** `fb4fefcff40652aa90ed799c4be0b0380e5c0ebd`.

## Specific question
The December 29 E07 fixed January→exposed February–March Platt/beta experiment found small improvements in cancellation probability calibration with paired Brier intervals crossing zero, unchanged 10% review capture, and mixed Material60 results. Rather than selecting a winner using exposed Feb–Mar metrics, can a January-only *earlier-to-later* historical comparison distinguish these bounded calibration families from the early-January global intercept baseline?

## Prespecified experiment
1. Reuse exactly the existing two SHA-pinned E06 COMPACT native LightGBM model weights. Require original source/derived CSV receipts, FAA index census, source support, model feature schema/weights, original January-intercept metric replay, and identical cohort identity. No new base-model fit.
2. Use **January 1–20, 2026** as an early calibration subfold; fit Platt-logit and monotone beta per target using the existing fixed optimizer bounds and fixed L2 0.002, plus the early-January global intercept (non-optimizer reference).
3. Evaluate the three frozen maps on the strictly later **January 21–31, 2026** dates, requiring at least seven distinct validation dates, ≥100 positive and negative examples during early fitting and ≥20 of each class in later validation. Keep cancellation and Material60 targets separate and pre-frozen. No February or March outcome is admitted to any model fitting or selection.
4. Report **Brier, log loss, AUC, AP, ECE and service-date block paired Brier intervals**. Avoid treating repeated in-month records as independent samples. Preserve the already completed full-Jan→Feb–Mar evaluation independently; do not secretly overwrite previous model weights/calibrators.
5. Exactly **four new calibration-only optimizer fits intended**, two per binary head; resulting historical total from this E07 candidate workflow is eight (four previous full-January fits plus four new early-January fits), **zero new base-model fits**. Distinguish intended from actually completed until the exact CI output and immutable research artifact are verified.

## Disqualifiers and scientific limits
The January BTS labels and retrospective static original flight schedule **lack independently qualified historical publication+durable receipt timing**, so a calendar chronology alone does not establish that outcomes would have been available to a real-time model on January 20. This is a **retrospective stability diagnostic**, not genuine online prequential validation. Original-source rights and T-minus as-issued airline schedule cutoff are not established. February–March is already exposed development, not a pristine blind test; never use its metrics to choose optimizer bounds, release threshold, routing policy or model promotion.

Stop before fitting if full source/weight receipts, exact schema, calendar role, support or native replay mismatch. Never access April 2024 protected outcomes, paid AeroDataBox, customer PNR, production or new live source. Keep V3.1 incumbent, LIVE_CUSTOMER_HOLD and L0/L1/L2 separation unchanged.

## Evidence paths (fill only after real execution)
- Implementation: `scripts/pilot_e07_january_subfold.py`; synthetic negative tests: `scripts/test_pilot_e07_january_subfold.py`.
- Source-backed workflow: `.github/workflows/pilot-e07-faa-regime-calibration.yml`. Original 2025 model weights remain pinned in the existing E07 script.
- CI result, artifact hash and actual January counts: **PENDING**, do not infer a successful result from prior [E07 baseline run 52656048587](https://github.com/HKcode22/ReplitTranvr/actions/runs/52656048587).

## Research-run support failure and preserved protocol (Dec 29 PST)

Original source-backed CI [#52657645700](https://github.com/HKcode22/ReplitTranvr/actions/runs/52657645700) successfully reconstructed all Jan–Mar input data and original E06 weights but refused the fixed January 1–20 vs January 21–31 split at a class support/date requirement, before reporting any new fitted calibrator or publication-safe result. **Do not lower the 100/20-class thresholds or pick a different split in response to the observed outcomes.** The experiment now emits a structured `RETROSPECTIVE_JANUARY_SUBFOLD_SUPPORT_HOLD` with exact support denominators, zero extra optimizer fits and no score/uncertainty claim for a refused target; the other target may fit only if it independently satisfies the originally declared criteria. This is a negative empirical outcome, not a failure of the original four full-January calibrations. The corrected source-backed CI and actual support receipts remain pending verification at this writing.
