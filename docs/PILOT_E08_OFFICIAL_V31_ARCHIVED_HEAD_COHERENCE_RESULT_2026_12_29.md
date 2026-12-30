# E08/E11 — verified official V3.1 saved-model head nesting and source unavailability sensitivity

**Result date:** December 29, 2026 PT / December 30 UTC.  
**Canonical branch:** `pilot`. **Source-code experiment commit:** `c5945606a31d94982c4df81796a191857d9513fa`.  
**Preregistered input/decision protocol:** [E08 / E11 original native V3.1 audit protocol](PILOT_E08_OFFICIAL_V31_ARCHIVED_HEAD_COHERENCE_PROTOCOL_2026_12_29.md).  
**Real GitHub source-free native audit:** [workflow **52673259673**](https://github.com/HKcode22/ReplitTranvr/actions/runs/52673259673), **SUCCESS**; actual aggregate artifact **18208309223**, `pilot-e08-official-v31-archived-head-coherence-source-only`.  
**Exact source-commit gates:** [full offline **52673259462**](https://github.com/HKcode22/ReplitTranvr/actions/runs/52673259462) **SUCCESS 1,184/1,184 tests**; [ML governance **52673259570**](https://github.com/HKcode22/ReplitTranvr/actions/runs/52673259570) **SUCCESS**; [blind-model protection **52673259478**](https://github.com/HKcode22/ReplitTranvr/actions/runs/52673259478) **SUCCESS**.
**Official saved model artifact-set SHA:** `49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693`.

## Actual tests performed

Read the original **nine** preserved combined-V3 native model component weights through the official loaded binding and original `models/combined/v3/parity.json.gz` archival feature vectors. At each fixed predeclared T24, T6, T2 horizon, 40 `material`-head feature vectors were reused in the **same order** across three score scenarios; **120 model/horizon observations** in total (not 120 independently sampled real current flights):

1. Raw saved V3 `scoreCombined` inputs.
2. Current official V3.1 shadow `score` after its actual original-FAA-plan cutoff quarantine.
3. The **same** V3.1 shadow with FAA-advisory/FAA-plan family numeric `extra` features nulled as a deliberately hypothetical source-outage stress.

The audit's code independently required official artifact SHA, replay of the actual sanitized V3.1 inputs through the same native combined scorer, valid finite [0,1] probability for each head, exact nine groups, no archive mutation and no source masks chosen from outcome labels. The dedicated workflow's negative/probability/refusal tests were **3/3 PASS**, and the broad offline suite **1,184/1,184 PASS**.

### Logical target coherence

The historical composite `Material60` includes cancellation or a 60+ minute material disruption. It is therefore logically coherent to require **P(cancellation) ≤ P(Material60)** for the same input and time. DOT 15+ is a *different* outcome definition and is **not** assumed to contain cancellation.

| Horizon | Distinct archived input vectors | Raw V3 violations | Official V3.1 violations | Simulated FAA missing violations |
|---|---:|---:|---:|---:|
| T24 | 40 | 0 | 0 | 0 |
| T6 | 40 | 0 | 0 | 0 |
| T2 | 40 | 0 | 0 | 0 |
| **Total scenario-row checks** | **120 unique horizon-input observations** | **0/120** | **0/120** | **0/120** |

No coercion, recalibration, projection, clipping or model corrections were applied to produce these zeros. **This is not proof of global head coherence for all possible flight/source cases**, nor observed model accuracy.

### Measured shift under controlled hypothetical FAA unavailability

The following **mean absolute probability changes** compare the exact same 40 archival inputs at each horizon under V3.1 official plan quarantine versus the declared simulated FAA-null variant. Values are raw probability units, not relative percentage improvements or statistical confidence estimates.

| Horizon | Cancellation Δ absolute | Composite Material60 Δ absolute | DOT15 Δ absolute | FAA feature cells masked | Pre-mask finite FAA cells |
|---|---:|---:|---:|---:|---:|
| T24 | 0.002082831 | 0.043401837 | 0.086272014 | 1,080 | 840 |
| T6 | 0.015115723 | 0.088643718 | 0.151076993 | 1,320 | 1,038 |
| T2 | 0.023464640 | 0.109055855 | 0.231955389 | 1,320 | 1,042 |

The descriptive **mean score levels** similarly moved. For Material60, V3.1 official plan quarantine → simulated FAA absence:
- **T24:** 0.07522556 → 0.11826331;
- **T6:** 0.09027131 → 0.17045967;
- **T2:** 0.11818303 → 0.22376003.

These changes **do not demonstrate that losing FAA data increases actual flight-disruption risk**. They show only that the frozen historical model is sensitive to replacing source features with missing values, and that this sensitivity is larger for the saved shorter-horizon model on these archive inputs. The 40 cases/horizon were not sampled to estimate present airline or FAA feed outage patterns. This exercise compares predictions without actual outcome grades: there is no proper score, AUC, calibration, uplift, live source availability or legitimate reason to promote a fallback model here.

### All-head completeness and support

The actual V3.1 all-head feature completeness audit returned **0/40 complete at T24, 0/40 at T6, 0/40 at T2** for both the official V3.1 and the hypothetical FAA-null stress. On the raw V3 `scoreCombined` path, an all-head completeness witness is **not available**, explicitly reported as `null` rather than invented zero. All three scenarios had zero route/carrier/airport out-of-support abstentions on these selected historical archived rows, but **that is categorically not source qualification**. Being in a known historical route is not the same as a lawful original FAA, METAR/TAF, airline schedule, aircraft or outcome receipt at a given T-minus horizon.

The study's finding is therefore **head-nesting coherent on a bounded saved archive, but all original V3.1 sample inputs are incomplete under the strict active model-input contract**. A finite probability and no `outOfSupport` marker alone must not be shown to a client as a qualified prediction.

## Decision and remaining work

- **Scoped E08/E11 retrospective official V3.1 native-head logical consistency and FAA-missing-source sensitivity: PASS, verified.** No logical union-head violation among 120 archive observations × three scenarios. The archive is too small/selected to conclude model-wide coherence. Distinct hypothetical FAA-null sensitivity is material for DOT/Material60 on this saved sample, but cannot identify real-world harm/accuracy without original source timing and independently matured labels.
- **New model fitting: 0. Model selection: none. Model promotion or auto booking: none.** Existing official V3.1 numeric probabilities, calibration, route support, frozen score chain, scoring code and teammate work are unchanged.
- **Scientifically unresolved:** independent original source **issue, receipt, entitlement, TTL and horizon clock**; complete all-scheduled model population frame; actual authorized flight and partner scope; authenticated source outage frequencies; independent prospective model/capture outcomes; verified actual human advisor/customer acceptance. Genuine source-specific fallback requires separately prespecified training/validation and lawful original data, not opportunistic missing-value replacement or model promotion.
- **Explicit final flags:** `actualNewModelFitCount=0`, `originalModelWeightsAltered=false`, `actualOriginalSourceReceiptVerified=false`, `independentProspectiveAccuracyMeasured=false`, `customerReady=false`, `modelPromotionAllowed=false`; `LIVE_CUSTOMER_HOLD` unchanged.

**Source evidence:** [exact published CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/52673259673), artifact **18208309223**, input-sha/loaded-model/source-role verification in `scripts/audit-pilot-e08-v31-head-coherence.mjs`, corruption tests in `tests/pilot-e08-v31-head-coherence.test.mjs`. All three comparison scenarios are **original archive replay and synthetic FAA masking**; no protected April2024 label use, paid source acquisition, live customer data or external provider call.
