# E04 — 15-month six-hub original BTS source sampling transport diagnostic

**December 29, 2026 Pacific. Branch `pilot`. Implementation authored; exact hosted source-free CI PENDING.** This is an audit of **schedule identity counts**, not flight-outcome or model accuracy performance. Original archived data remain unchanged; no BTS/FAA/METAR redownload, paid access or sealed outcomes.

## Original source and retained sample evidence

Two independently preserved source artifacts are compared in a single new verifier. First is the original retained E04 full-year rich source experiment [successful source run 52518563368](https://github.com/HKcode22/ReplitTranvr/actions/runs/52518563368), original ZIP artifact `18148758218`, SHA-256 `c177f38e66fd2769c671f8d29c438d6e8eda75884b596fcdbe6b78be18fd8c63`. Its `bts-receipts.json` contains the actual monthly 120,000-row **national schedule-only reservoir** and resulting six-hub sample, before any selected outcome analysis. Second is the full original six-origin published BTS population [source CI 52539224579](https://github.com/HKcode22/ReplitTranvr/actions/runs/52539224579) and independently archived, source-checked [durable 15-month aggregate JSON](../reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json). The new audit rejects any mismatch in all 15 monthly original BTS CSV SHA-256 receipts and all six hub counts.

- Original national eligible historical BTS rows across the same 15 months: **8,672,760**; scanned original rows: **8,672,761** (July 2025 has one scanned but ineligible source row). The difference must not be hidden by an equality assumption.
- Original eligible **six-hub** normalized source identities: **1,892,037**, zero observed repeated identities in this source frame.
- Retained E04 national-reservoir-selected **six-hub** rows: **392,054**, or **20.7213%** of the original BTS six-hub source-only population.
- Exactly **90 original origin×month strata**, not 90 independent months and not 90 uncertainty observations.

## Role-aware comparison

| Historical role | Selected six-hub schedules | Original six-hub eligible identities | Selected/original |
|---|---:|---:|---:|
| Jan–Dec 2025 training | 314,050 | 1,529,675 | 20.53% |
| Jan 2026 calibration | 26,126 | 117,937 | 22.15% |
| Feb–Mar 2026 exposed development | 51,878 | 244,425 | 21.22% |
| **All retrospective roles** | **392,054** | **1,892,037** | **20.72%** |

Source-sampling retention ranges from **18.78%** in **DEN, July 2025** (5,528 retained of 29,433 eligible original) to **24.42%** in **STL, February 2026** (1,095 retained of 4,484 eligible). Aggregated by origin over all months, rates range from **20.66% DEN** to **20.87% STL**. The origin-month mismatch is more meaningful than a headline overall retention percentage.

The descriptive inverse-count expansion factor for one source stratum is `originalEligible / retained`. Its Kish-style *nominal* effective sample size across 392,054 **frequency-counted** original sample rows is **~390,468** (99.60% of selected sample); `0.5 * Σ|sample_stratum_share - original_stratum_share|` is **~0.02685** total variation. These quantities summarize **month×origin schedule-identity frequency balance only**. They do not provide effective independent-flight information under route/airline/day clustering, label response bias, model calibration or uncertainty intervals.

## Verified new pinned source-only report

[Original 90-stratum audit 52546539077](https://github.com/HKcode22/ReplitTranvr/actions/runs/52546539077) SUCCESS at `b5736249f7c63ab30d68deaf22157b684644c806`. Its original-source-only GitHub Actions artifact `18156375011` was downloaded and independently inspected. `status` = `E04_BTS_HISTORICAL_SOURCE_SAMPLE_TRANSPORT_DESCRIPTIVE_ONLY`. All **90** original BTS sample/source hub-month records checked, 15 original CSV SHA-256 receipts matched, 392,054 selected records / 1,892,037 original eligible normalized source identities; original role denominators and exact 2025–March2026 chronological roles conserved. Observed nominal Kish ESS = **390,468.08337382827**, stratum TV = **0.02685454573335744**. Source-weighting `weightsAppliedToModel:false`, `independentProspectiveValidation:false`, `sourceReceiptClockVerified:false`, `customerReady:false` and `promotionAllowed:false` were verified. The original first run also passed [full offline 52546538897](https://github.com/HKcode22/ReplitTranvr/actions/runs/52546538897), [ML governance 52546538942](https://github.com/HKcode22/ReplitTranvr/actions/runs/52546538942) and [blind guard 52546538929](https://github.com/HKcode22/ReplitTranvr/actions/runs/52546538929). Only original-source retrospective **count/sampling representation** auditing is done, not model or operational release.

## New implementation, tests and hard boundaries

- `scripts/audit_pilot_e04_sample_transport.py`: strict original E04 ZIP SHA and member checks; 15 original CSV SHA joins with durable original census; national eligibility and 6-hub monthly/origin conservation; original frozen roles; selected-before-label sampling assertions, 90 stratum expansion/count/distribution diagnostics, and explicit `weightsAppliedToModel:false`, `independentProspectiveValidation:false`, `customerReady:false`.
- `scripts/test_audit_pilot_e04_sample_transport.py`: source-only tamper tests for malicious changed origin counts, original digest, role, use of labels in sampling, promoted customer claim and original prediction-time clock flags, and exact numeric verified sample transport results.
- `.github/workflows/pilot-e04-sample-transport.yml`: automatically reopens **only the already existing GitHub model-source ZIP artifact**, verifies exact SHA and source-free reports against the checked-in original BTS census JSON, and uploads a small aggregate-only receipt. No actual BTS download, no label field, no ML training or provider rights expansion.

**Research next step:** Retained per-row predictions and a legally/chronologically qualified original population evaluation frame would be needed to test *outcome* transport, conditional calibration or source-specific model improvement. Do **not** poststratify the trained heads by these counts, extrapolate customer error rates or assert the national reservoir is an independent prospective cohort. Model-choice/evaluation remains anchored to frozen matching cohorts and independent future observations.

**Release: LIVE_CUSTOMER_HOLD.** E01 April2024 original labels SEALED; original airline issue/receipt clocks and external rights unverified, E11 signed combined predecessor lineage and E12 authorized TravelPlex partner approval OPEN.
