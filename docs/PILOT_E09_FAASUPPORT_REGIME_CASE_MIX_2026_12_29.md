# Travnr pilot — E09 FAA-feature-support case-mix and calibration harm (December 29 PST)

**Status: retrospective exposed-development diagnostic.** The same 51,878 selected BTS schedules on Feb–Mar 2026 were used for cancellation (1,124 known events) and Material60 (5,584). No independent held-out future cohort, original live source-clock validation, new model fitting or serving model promotion.

## Evidence and reproducibility
- Immutable completed E07 [run 52656048587](https://github.com/HKcode22/ReplitTranvr/actions/runs/52656048587), original artifact **18200559187**, downloaded GitHub ZIP SHA-256 `1beee535c8246f9c1b898ef9d3c44f0b42b903d0ab6a9908fd85eb62618c776f`.
- The artifact's E06 source base is original artifact 18061402008. The pinned E07 record reports exactly two reused E06 native weights, four January optimizer calibrators, zero new base fits and source/derived receipt verification. Role remains exposed Feb–Mar 2026, development identity SHA-256 `563c1c7da4496722749bfd5e623ab8881b4e51f28f5b542a504f7f8df12fc086`.
- Implemented a **source-free E09 aggregate audit** (`scripts/audit_pilot_e07_source_regime_case_mix.py`, dedicated GitHub Action) to refuse altered source population, January model-fit accounting, source-regime roster, target event totals, subgroup metric support, and any candidate Brier score whose weighted regrouping cannot reproduce the source model aggregate. Original flight-level data/PII unavailable and not requested.
- `NEITHER`, `ORIGIN_ONLY`, `PEER_ONLY`, `BOTH` mean observed **retained historical FAA notice-feature presence**, not operational FAA feed health, rights or a causal instrument.

## Historical case mix (identical schedules for both targets)

| Retained FAA feature support | Scheduled flights | Cancellation events | Cancellation rate | Material60 events | Material60 rate |
|---|---:|---:|---:|---:|---:|
| Neither | 21,364 | 192 | 0.90% | 1,484 | 6.95% |
| Origin only | 3,870 | 117 | 3.02% | 677 | 17.49% |
| Peer only | 20,420 | 283 | 1.39% | 1,709 | 8.37% |
| Both | 6,224 | 532 | 8.55% | 1,714 | 27.54% |
| **Total** | **51,878** | **1,124** | **2.17%** | **5,584** | **10.76%** |

**Key research observation:** `BOTH` contains just **12.00% of scheduled flights**, but **47.33% of cancellation events** and **30.69% of Material60 events** in this sampled exposed cohort. Source-available and source-absent flight populations are not interchangeable; an apparent calibration lift may reflect differing underlying risk and source-collection selection. This is association, **not** proof the FAA features were independently available at original T-minus time or that FAA caused risk.

## Per-source calibration direction, Brier score difference vs global January-intercept model

Negative delta is retrospectively lower Brier; positive is worse. Values are within-regime descriptive estimates; **not** independent paired uncertainty estimates for subgroup differences.

| Target | Support | Platt minus global | Beta minus global | FAA-regime-shrunk minus global |
|---|---|---:|---:|---:|
| Cancellation | Neither | +0.000004 | +0.000005 | +0.000000 |
| Cancellation | Origin only | −0.000073 | −0.000075 | −0.000011 |
| Cancellation | Peer only | −0.000012 | −0.000013 | −0.000018 |
| Cancellation | Both | **−0.000164** | −0.000136 | **+0.003541** |
| Material60 | Neither | −0.000041 | −0.000038 | −0.000255 |
| Material60 | Origin only | **+0.000172** | +0.000219 | **+0.000921** |
| Material60 | Peer only | −0.000072 | −0.000088 | +0.000244 |
| Material60 | Both | **+0.000298** | −0.000021 | **−0.001804** |

The FAA-regime shrink model worsens cancellation Brier in the `BOTH` group and Material60 Brier in the `ORIGIN_ONLY` group, despite improvements elsewhere. A naive single overall Brier could hide these trade-offs. The previous full-year E07 experiment's **59-date paired aggregate intervals all crossed zero**; the subgroup table does not establish significance or superiority. The Platt/Beta transformations preserve within-head ranking, so prior 10% review captures did not improve.

## Decision and next scientifically valid test

**Do not promote any source-regime route, threshold, weight, calibrator or score merely because these source-presence strata differ.** Retain incumbent V3.1 and the existing prediction no-score safeguards. For a real product decision, require: label-independent reliable source presence/rights at actual freeze timestamp, as-issued airline schedule and receipt clocks, a genuinely future unseen roster, and source-stratum calibration/error plus advisor review effort, fairness and coverage.

This E09 analysis consumes *only the already saved aggregate source-backed E07 artifact*. It is an investigation of case mix and model risk, not another native training run or independent prospective success. Its new workflow/checkpoint should be marked **IN PROGRESS until exact CI and output are verified**. No affected April2024 labels, paid AeroDataBox, actual customer/PNR, notifications, bookings, live API or model writes.

## Exact verified audit readback (Dec 29 PST)

[Source-only E09 workflow #52659364684](https://github.com/HKcode22/ReplitTranvr/actions/runs/52659364684) **SUCCESS** on `da43138dec17beecdb33eb172ba0f51f73742f5a`. Its artifact **18203401275** (`pilot-e09-source-regime-case-mix`) was downloaded and `e09-source-regime.json` independently inspected. It verifies the exact original E07 artifact ZIP SHA `1beee535c8246f9c1b898ef9d3c44f0b42b903d0ab6a9908fd85eb62618c776f`, 51,878 scheduled rows, 6,224 BOTH-support rows (11.997%), 47.33096% cancellation-event share and 30.69484% Material60-event share, with correct two-target weighted Brier reconciliation. **No independent prospective evaluation, no causal/source-rights claim, no serving selection and no real partner GO.** Negative tampering tests and original science-bound flags all pass. [Exact offline #52659364542](https://github.com/HKcode22/ReplitTranvr/actions/runs/52659364542), governance #52659364600 and blind #52659364505 also SUCCESS. This scoped E09 audit is complete; broader E09 and customer readiness remain open.
