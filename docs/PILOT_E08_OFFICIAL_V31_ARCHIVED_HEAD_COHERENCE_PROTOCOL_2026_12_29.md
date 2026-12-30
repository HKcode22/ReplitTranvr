# E08 / E11 — official V3.1 real saved-weight head-nesting and FAA-source-mask retrospective audit

**Design freeze:** December 29, 2026 Pacific (December 30 UTC). **Branch:** `pilot`.
**Experiment:** one *read-only*, reproducible analysis of the original already archived combined-V3 nine head/horizon parity inputs, not new flight acquisition, model fitting, masked-label training, or prospective validation.

## Question and scope

The historical binary target `Material60` is the union of **cancellation or 60+ minute disruption**. For any actual probability model purporting to estimate those nested target events coherently, `P(cancel) <= P(Material60)` must hold for the same schedule and prediction issue time. The original V3 model contains separately trained DOT15, cancellation, and Material60 heads at T24/T6/T2. A calibrated marginal head can violate the union constraint even when all three probabilities are individually between zero and one.

This study checks the **actual officially bound V3/V3.1 saved native weights and archived input vectors**, not new model weights or artificially synthesized outcomes. It measures the **logical gap only**; nothing is projected, corrected, rounded into coherence, promoted or used to decide flight risk.

**Important distinction:** DOT15 is a separate historical event head, and this audit does *not* require DOT15 to include cancellation. Inferring `P(cancel)<=P(DOT15)` would be a false target-definition assumption.

## Fixed design, input and no-outcome guard

- Exactly 9 original persisted `models/combined/v3/parity.json.gz` feature/target groups; 3 matching archived heads for each T24/T6/T2.
- Fixed evaluation pool at each horizon: the saved `material` group feature vectors (minimum 30, maximum 500 archive rows). Reuse these **identical frozen rows in identical order** for three scenarios; no feature fitting.
- **Scenario A: RAW saved V3 model** `scoreCombined(bundle,input,h)` using all saved archived model inputs. It has no all-head coverage readback and reports that as **unknown**, not as zero complete.
- **Scenario B: official V3.1 plan-quarantined shadow**, `score(bundle,input,h)`. The actual official scoring route clears `z_o_plan`, `z_d_plan` and `z_in_o_plan` unless independently permitted posting-clock flags prove a real cutoff (none claimed in the archive). The score source must equal `scoreCombined(bundle,qualifiedInput,h)`.
- **Scenario C: prospective hypothetical FAA source-unavailable shock**, with only archived numeric `extra` feature keys classified by the existing `featureFamily` as `faaAdvisories` or `faaPlans` replaced by null **before** running the official V3.1 scoring. No label- or score-conditioned masking, no retrofitted model and no inference about real outage prevalence.
- The exact native loaded V3 weight identity must match the official `49789cc5ebad6a09615bade42c827d027a36c8e653d807d41b17fd11f7593693` artifact-set SHA, all 24/6/2 heads are finite bounded probabilities, original input JSON is unmodified, and the source archive ZIP has a retained SHA receipt.

## Fixed reporting and refusal

At each horizon/scenario, report:
- matched archive row count;
- number of rows where `P(cancel)>P(Material60)+1e-10`;
- maximum and average **positive** cancellation-over-Material60 excess; mean of each of three numerical heads;
- available score component input-completeness and out-of-support counts (actual V3.1 only);
- FAA feature mask cell counts before/after, and per-head changes/changed rows against the exact same saved input;
- a separated completeness-only nesting observation where known, with no claim that finite input is independently original-source/rights qualified.

Refuse malformed probabilities, nonmatching horizon/group count, wrong loaded model SHA, nonreplayable V3.1 sanitized scores, mutated source archive or missing original source fields. Output only aggregate JSON (no customer records, passenger names, individual itinerary, original per-flight data, score-to-traveler mapping, or protected labels), and publish only via exact-head source-free native GitHub CI and uploaded aggregate artifact. `customerReady=false`, `modelPromotionAllowed=false`, `actualNewModelFitCount=0` always.

## Decision rules and interpretation

1. An observed probability nesting violation is a **retrospective model coherence limitation** in the archived input regime. It is not observed prediction inaccuracy, no flight-by-flight truth, and does not itself justify naive `max()`, calibration or promotion.
2. Zero violations is **only** zero on these bounded archived inputs, not a guarantee for every future source combination or customer.
3. Differences when FAA numerical evidence is removed are **stress sensitivity only**; unavailable source values do not prove original FAA posting time, original independent receiver receipt or commercial rights.
4. Any source/model experiment needing new weights must be separately prespecified with qualified fresh data; the incumbent V3.1 research/shadow policy remains unchanged. All commercial/partner L1, L2 and autonomous booking remains `LIVE_CUSTOMER_HOLD`.

**Implementation:** `scripts/audit-pilot-e08-v31-head-coherence.mjs` plus `tests/pilot-e08-v31-head-coherence.test.mjs`. New `.github/workflows/pilot-e08-v31-head-coherence.yml` uses no paid API, credentials, customer data, original aviation downloads or training. At authoring, native result/count and CI are **PENDING**, never invented.
