# Four-month real BTS six-head research: independent source-free HOLD audit

**Audited:** December 29, 2026 Pacific. **Branch:** `pilot`. **Status:** source-free verifier authored, exact successor CI pending. This is separate from the E04 2025–March2026 eight-fit source-rich study and separate from the original BTS six-hub identity census.

## Archived original evidence

- [Training CI #52539224333](https://github.com/HKcode22/ReplitTranvr/actions/runs/52539224333) succeeded at source SHA `330a167753c324e488b8e8f72c677d461d3a32bd`. Artifact `18153440276`, ZIP byte SHA-256 `f0cb5f32841ed17516f18f29f87b945ac8a4fd83c6be16e47745396e08c85e9d`. The original training artifact contained six 8,192-weight model heads, a model JSON checksum `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf`, a research report JSON checksum `942254c00278780b4f81df6040f82756aefee2b5180605f45bc91b8b94f85dce`, a synthetic-score refusal document and a source summary.
- Four original BTS monthly source-byte SHA-256 records cover January–April 2024; source row total 2,240,444. The report's development-only original source-outcome audit stops on **March 31, 2024**, and April 2024 is a **31,001-row SEALED holdout** with `protectedHoldoutOutcomesAudited:false`. These are **artifact assertions**, not independent authorization to open April source labels or use affected E01 research. The new verifier consumes **only these already saved artifact JSON bytes**, no monthly BTS provider downloads or protected month label access.
- Historical partitions: 29,428 train, 27,654 calibration, 31,917 exposed-development schedules, 31,001 sealed test rows. No untouched prospective outcome claims, no genuine T-minus source receipts and no model serving authorization.

## Actual exposed-development model admission (six heads)

| Target head | Model Brier | Constant Brier | Beats constant? |
|---|---:|---:|---|
| Cancellation | 0.008567 | 0.009214 | Yes |
| Operated delay ≥15 minutes | 0.162046 | 0.164221 | Yes |
| Operated delay ≥30 minutes | 0.117005 | 0.116190 | No |
| Operated delay ≥60 minutes | 0.066059 | 0.065459 | No |
| Operated delay ≥120 minutes | 0.025708 | 0.025537 | No |
| Material60 | 0.074250 | 0.073544 | No |

**Result:** `RESEARCH_MODEL_FAILS_BASELINE_GATE`. Only **two of six** independently fitted heads beat the simple historical constant-rate benchmark on development Brier. A successful GitHub research workflow does not override the failed admission gate. The prior combined v3.1 shadow incumbent is unchanged.

## Coverage and abstention accounting

| Metric | Preserved artifact value |
|---|---:|
| All selected exposed development schedules | 31,917 |
| Qualified by frozen train-only support for all six families | 14,877 (46.6%) |
| Required six-family abstentions | 17,040 (53.4%) |
| Observed known Material60 events in abstained schedules | 1,215 |
| Total known Material60 events on development schedules | 2,492 |

Qualification is based on **training-only schedule-support maps**, not a trained live feature or verified original prediction-time source. The unsupportable 17,040 rows must not be counted as scored, low-risk or eligible for a customer alert. The 1,215 events show why treating abstentions as negatives would substantially misstate recall. Exact original source receipts and true future independent event labels remain unverified.

## New self-contained verification

- `scripts/audit_pilot_four_month_family_artifact.py`: strict ZIP SHA-256 and member whitelist; model and report content SHA-256 verification; original four-month source row/hashes; six 8,192-dimensional finite weight vectors; exact matched model/constant Brier baselines and expected 2-of-6 admission result; selected train/calibration/development role counts; sealed April holdout metadata; six-family support/abstention and event conservation; explicit no-customer/no-promotion flags.
- `scripts/test_audit_pilot_four_month_family_artifact.py`: source-free negative tests reject absent/mismatched artifact, falsified baseline admission or future customer authority, and NaN model weights.
- `.github/workflows/pilot-four-month-six-head-artifact-hold.yml`: uses only pre-existing GitHub Actions artifact `18153440276`; no original source download, fitted model, customer data, paid AeroDataBox or mutation to model-serving runtime. Successful hosted audit will produce a small source-free HOLD receipt.

**Pinned evidence audit verified after implementation:** [GitHub workflow 52541473937](https://github.com/HKcode22/ReplitTranvr/actions/runs/52541473937) passed at `739affa87a807f213f12a85eac03e7e4d927dc86`, with output artifact `18153711611` downloaded and inspected. [Full offline 52541472699](https://github.com/HKcode22/ReplitTranvr/actions/runs/52541472699), [governance 52541472665](https://github.com/HKcode22/ReplitTranvr/actions/runs/52541472665) and [independent blind gate 52541472733](https://github.com/HKcode22/ReplitTranvr/actions/runs/52541472733) also succeeded. The receipt explicitly states `PINNED_SIX_HEAD_RESEARCH_HOLD_CERTIFIED`, `headsBeatingConstant:2`, `headsFailingConstant:4`, `customerReady:false` and `promotionAllowed:false`. Original protected month labels were not newly inspected. The **research audit** is complete; the **model** still fails its admission gate.

## What remains OPEN

- E01 April 2024 role reconciliation independently documented and authorized; **do not open sealed labels**.
- E11 original signed/custodied combined model matrix and current live feature-as-of provenance; the six-head retrospective research is not an original combined production-grade model.
- E06–E11 scientifically qualified prospective samples, further prior-fold calibration and support-aware model comparison on independent outcomes.
- E12 real partner opt-in/airline status, privacy, hosting, ticket/waiver/policy and human advisor acceptance.

**Release status: LIVE_CUSTOMER_HOLD. No automatic model promotion.**
