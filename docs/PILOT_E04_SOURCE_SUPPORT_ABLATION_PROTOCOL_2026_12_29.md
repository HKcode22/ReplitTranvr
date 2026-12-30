# Travnr pilot — E04/E05 historical FAA + METAR source-support mask ablation
**Prespecified:** December 29, 2026 Pacific time, before this successor source-backed workflow runs.  
**Canonical branch:** `pilot`. **Starting parent:** `eb653c79478a4fc040da43d8315aaf69274fa48c`.

## Research hypothesis and actual novelty

Previously verified E04 rich-source research fitted static, FAA, METAR and joint models on a sampled six-origin BTS roster, with 2025 training, January 2026 calibration and exposed February–March 2026 development. E09 demonstrated a strong case mix by FAA source-feature support and nonuniform calibration harm. An explicit flag showing whether a feature FAMILY has a retained historical observation might help a tree distinguish missing source coverage from present values; LightGBM already splits on NaN, so this may yield no benefit. That negative result must be reported faithfully.

## Exact prespecified data/roles

Use the existing E04 public-source reconstruction functions, original 15 role-allowlisted months (2025-01..12, 2026-01..03), original capped monthly national schedule reservoir *before* six-hub filtering, existing BTS target definition and nesting audit, original FAA event-source integrity checks, and 90 original public IEM station-month receipt/hash checks. Before any model fit, download and validate **the pinned E06 original archive artifact 18061402008**, and require exact reconstructed 15-month `cohortIdentitySha256` parity. No 2024 labels or 2026-04 or later. Do not represent the sampled roster as a complete six-hub census.

Training and candidate selection are **frozen**: all 2025 fit only, all January 2026 calibrate intercept, February–March exposed development for *diagnostic* paired comparison only. Two independent binary targets: `cancellation`, `material_60` (the latter includes cancellations). Never use development outcomes for weight, threshold, feature or model promotion.

## Prespecified feature contrast

Two models per target, four new native LightGBM fits **intended**, zero until actual CI confirms:

- `JOINT_NATIVE_NAN`: the exact existing E04 FIELDS + origin/peer FAA + origin/peer/destination METAR numeric retrospective features, with native NaN handling.
- `JOINT_EXPLICIT_SUPPORT`: identical features AND six fixed binary source-only indicators, computed exclusively from the original numerical **feature existence**: origin FAA, peer FAA, origin METAR, at least one observed peer METAR station, destination METAR, and origin FAA-and-METAR combined.

A 1 flag indicates a retained eligible proxy feature was measurable; it **does not certify** an actual active FAA restriction, absence of restriction when zero, true source receiver/custody clock, licensed original T-minus observation, operative GDS quote or live weather. No outcome-derived history or invented lookup. Same fixed original `PARAMS`, train-only categorical dictionary, native weight save/reload parity and identical identity/split for all variants.

### Predeclared support/refusal rules

Do not fit unless two *independent* source families have at least **250 present and 250 absent** rows in **each** 2025 train, Jan2026 calibration and Feb–Mar2026 evaluation window. At least 100 positives/negatives for each target in each role, checked before fitting a head. If missing, create explicit `SOURCE_SUPPORT_HOLD_NO_FIT` and receipt instead of reducing thresholds after examining results. Refuse feature frame alignment mismatch, extra label fields, infinite values, duplicate feature labels, invalid split, wrong original roster or raw-source SHA mismatch.

## Evaluation and scientific acceptance

Evaluate unmodified raw and January-intercept calibrated probabilities on the same exposed development rows. Report Brier, log loss, ROC AUC, AP, ECE, error slices, service-date-block 95% paired Brier interval and **all scheduled** 5%, 10%, 20% daily advisor review capacity/capture (unknown outcome labels stay in denominator, never silently dropped). Record actual native weights' hashes, train rows/positives, features, fit durations, two fit receipts per head and exact source receipts. Do not call the difference causal source availability or prove real temporal T-minus feature entitlement. No model promotion regardless of numerical outcome; original incumbent V3.1 and original E04/E07/E09 artifacts remain untouched.

## Live/product boundary

This is retrospectively observed public BTS+FAA+IEM research with reconstructed schedule proxies. True original airline schedule and source issued/receiver/durable times and partner data license are not qualified. Actual L1 customer trial requires independent partner consent, valid source rights/custody, secure private operations and explicit human-only review. No new paid AeroDataBox, traveler PNR, protected April2024 data, bookings, emails, production writes or automatic release. L0 research-preview delivery can proceed separately.

## Implementation and evidence

- `scripts/pilot_e04_source_support_masks.py`: exact source-only feature derivation, original-source reconstruction, matched native model fits.
- `scripts/test_pilot_e04_source_support_masks.py`: strict synthetic source-only negative tests and support refusals.
- `.github/workflows/pilot-e04-source-support-ablation.yml`: automated source-backed experiment on `pilot` push, original E06 artifact pin and independent model receipts.
- Exact successful workflow run, artifact ID and the FOUR actual fit/metric readback: **PENDING**. This protocol is not the result report.
