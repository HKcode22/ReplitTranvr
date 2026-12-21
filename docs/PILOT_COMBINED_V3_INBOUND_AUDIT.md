# Travnr pilot — NEW combined v3 inbound-plane original model safety audit

**Research-only engineering, December 20, 2026 PST.** The newly merged teammate [PR #1102](https://github.com/HKcode22/ReplitTranvr/pull/1102) provides a new combined-v3 bundle; it is part of our single Travnr team, not a competitor or a replacement for separately admissible historical/static baselines. Preserves v1/v2, original FAA/TAF/BTS source materials and original external peer training scripts. Read with [scientific data standard](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md), [v3 original source-input definition](../research/model-showdown/round2/V3_INPUTS.md), [v3 frozen candidate](../research/model-showdown/round2/FINAL_CANDIDATE_R3.md), and [one-team model directions](../governance/TEAM_COMBINED_MODEL_DIRECTION.md).

## What genuine model was merged

[The saved original combined-v3 manifest](../models/combined/v3/manifest.json) declares **nine independently saved LightGBM target/horizon heads**, comprising DOT arrival ≥15/cancel/divert, cancellation, and cancellation-or-gate-departure-delay≥60 at T−2, T−6, T−24 hours. New T−2/T−6 heads use an inbound aircraft's previous leg with `z_in_*` source features; the T−24 saved weights, metadata, and calibration are **exact copies of v2**, because the particular plane a day out may not be reliably known. **T−90 minutes is NOT an independently fitted head.**

Original peer [April grade](../research/model-showdown/round2/results/sealed-v3-apr-jun-2026/grade_apr.json) and [June grade](../research/model-showdown/round2/results/sealed-v3-apr-jun-2026/grade_jun_2m.json) report paired retrospective **DOT** top-decile precision v2→v3 for no-blank-tail flights:

| DOT outcome only | v2 | v3 | Archived daily 95% difference CI |
| --- | ---: | ---: | ---: |
| April 2026 T−2h | 80.4% | 82.9% | +2.15 to +2.79 percentage points |
| April 2026 T−6h | 58.9% | 65.5% | +5.70 to +7.10 points |
| June 2026 T−2h | 91.6% | 93.2% | +1.26 to +2.22 points |
| June 2026 T−6h | 72.8% | 78.8% | +4.96 to +7.17 points |

The **teammate's archived test claims have not been independently rerun using all original external outcomes and feature source files**, and April/June were previously inspected when comparing v2 with v1. June used a **2-million fit-row cap for BOTH v2 and v3** after 3-million-row v3 exceeded the original machine's ~14 GB memory; April used 3-million caps. The caps are ceilings, not measured fitting populations or verified elapsed seconds. These are **not new independently held-out future trials**, and the DOT results say nothing about cancellation and departure≥60 model calibration, model completeness or advisor false-alarm burden on the same cohort.

## Actual imminent aviation data-leakage risk: final operated tail

The original [inbound-feature builder](../research/model-showdown/scripts/round2/build_inbound.py) starts with historical BTS `tail` from the record of the aircraft that **eventually flew**. Before a flight, an airline can swap aircraft. Following the final tail in hindsight can incorrectly assign the predecessor leg, enabling apparently excellent model predictions that were impossible to know at T−2 or T−6. An inbound leg's original scheduled arrival/actual departed timestamp/FAA/NWS source also has its **own** publication, receipt and durable cutoff that must be independently preserved; a final postflight tail identifier does not repair that. The v3 original source-fit and saved model cannot prove a real operating assignment at T by themselves.

The new [actual saved v3 nine-head audit](../scripts/audit-combined-v3-inbound-science.mjs) hashes original compressed weights/meta, inspects and scores authentic **40-archived-input per-head parity fixtures**, verifies original v2/v3 T−24 exact equality, detects unknown inbound feature provenance, quantifies changed score when **all `z_in_*` inputs are masked**, and reads original April/June DOT report claims with their population/intervals. Such **missing-input score sensitivity is NOT measured test accuracy drop** and 40 archived samples are not a representative population. The [new dedicated CI](../.github/workflows/pilot-combined-v3-evidence.yml) checks real v3 weights/feature schema/Python→Node parity and emits inspectable aggregate-only JSON.

The [existing joint source-clock research scorer](../scripts/research-score-combined-asof.mjs) now additionally permits the genuinely archived **v3** bundle only with explicit original schedule evidence **and independent self-declared original operating-tail assignment/receive/durable evidence at T−2/T−6**. It requires source-clock-proven current inbound `z_in_turn`, `z_in_left`, `z_in_late_vs_turn`, masks/abstains on missing/after-cutoff or contradictory inbound status (e.g. no departure yet plus actual departure delay), and preserves the earlier v2 source-clock gates unchanged. T−24 still uses unchanged saved v2 model; T−90 returns **UNTRAINED_INDEPENDENT_HORIZON**, not a substitute model. All source witness timestamps/rights are **self-declared research envelopes, not independently authenticated provider receipts**, and every allowed numeric score explicitly has `customerReady=false`, `qualifiedLivePrediction=false` and `sourceProvenanceIndependentlyVerified=false`. This is an engineering gate, not a customer alert.

## Next true scientifically defensible comparison

Use an immutable **pre-cutoff operating aircraft assignment**, genuinely received T−2/T−6 incoming flight status and original issued/received/durable FAA/NWS/TAF, rights, and true original schedule version. Separate records with known/missing/reassigned tails and missing inbound evidence. Conduct same-flight target-specific cancellation, composite ≥60 and DOT future evaluation on a genuinely fresh time block with identical eligible flight populations, calibration, Brier, PR-AUC, top-decile precision, recall, uncertainty and false-positive advisor burden. Compare correctly fitted v2/v3 and the independent BTS static baseline; do not declare v3 customer-ready from a retrospective DOT grade. Keep new paid API collection, production DB, booking, alert email or deployment disabled absent explicit authorization.

**Current status of this engineering audit:** new exact-head v3 audit CI pending at the time this document was written. Do not invent original peer full fitting time, original source receipt, new prospective accuracy or v3 promotion based on previously green v2 CI alone.


## Actual independent real v3 engineering CI results — December 20 PST

[New exact-source combined-v3 science and v2/v3 research-as-of regression CI **#50751760546**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751760546) **PASSED** at `32b9c857a4e32d40f1ad5bdb1c9981b7e5a1d6d9`, job **156610082473**: **29/29 tests passed**, verifying nine actual compressed stored teammate v3 LightGBM heads, frozen real Python→Node 40-row/head parity, original v2/v3 **T24 model file SHA, metadata and scored probability exact equality**, source group identity, historical claimed DOT grades, and actual research scorer refusal for missing/future original operating-tail and inbound statuses. The actual [30-day aggregate JSON proof artifact #17416986839](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751760546/artifacts/17416986839) was downloaded and independently parsed. Initial [CI #50751541438](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751541438) had failed 3/29 only because an *audit* asserted eight paired DOT grade groups per individual month instead of the real four per April and four per June. Corrected without weakening any source clock or model safety checks; final 29/29 green. [Exact-head offline #50751760507](https://github.com/HKcode22/ReplitTranvr/actions/runs/50751760507) also **PASSED**.

**What the genuine archived 40 parity flight-input samples showed (NOT observed test-label performance):**

| Source observation | T−2h | T−6h | T−24h |
| --- | ---: | ---: | ---: |
| Real bundled predecessor `z_in_*` input columns per head | **15** | **15** | **0** |
| Nonmissing finite inbound field observations among 40×15 potential | **511/600** | **508/600** | **0** |
| Archived input rows with at least one finite predecessor field | **39/40** | **39/40** | **0/40** |
| Mean absolute change in **DOT predicted probability** after masking **all** original inbound fields | **0.07533** | **0.09265** | **0** |
| Mean absolute change in **material (cancel OR departure≥60m) probability** after masking all inbound fields | **0.06804** | **0.07164** | **0** |
| Maximum absolute material probability change among those **40** samples | **0.22784** | **0.60722** | **0** |
| Cases cancelling more likely than material or DOT among 40 frozen parity input rows | **0** | **0** | **0** |

The 15 inbound source fields per original v3 T2/T6 target head split into **5 actual previous-aircraft schedule/status facts requiring proof of the operating tail at T**, **6 predecessor-origin FAA issued advisory/plan facts requiring original issue/receipt/durable evidence**, and **4 predecessor-origin NWS/SPC issued weather facts likewise requiring source proof**. Original stored 40 archived parity rows are not a population sample, original receiver receipt or a measured change in prediction accuracy. Removing a feature family from a fitted model **without retraining** creates a missing-input/OOD sensitivity experiment; it is NOT the performance of a newly trained model with those fields withheld. Huge individual probability shifts, especially 6h max material 0.607, further justify not allowing final BTS tail facts to be presented as contemporaneous true flight forecasts. At T24 the actual peer v3 reuses exact original v2 weights and source meta, and the real score is identical.

**What is and is not completed:** Engineering SHA/parity, source clock **self-declaration-only** research refusal, and historic peer DOT-grade JSON integrity are **CI verified**. The original 2026 peer fitting times and actual training populations are still not independently verified; April/June DOT historical result is not re-run with its full external dataset; cancellation/material prospective target accuracy, originally issued/received/durable airline schedule/aircraft assignment, source licensing, and true customer-ready performance are **OPEN**. No source/weight/production changes were commissioned, no paid AeroDataBox collection or new databases/providers/schedulers. Genuine separate T90 model remains **untrained**.

## December 21: executable v3 predecessor consistency gate

The five predecessor-leg values `z_in_turn`, `z_in_left`, `z_in_depdelay`, `z_in_overdue`, and `z_in_late_vs_turn` are **coupled** by the original teammate [builder](../research/model-showdown/scripts/round2/build_inbound.py). An individually timestamped value can still be wrong when it contradicts other aircraft-status values.

The offline research gate now requires `z_in_left` to be exactly 0 (waiting) or 1 (departed). For departed legs, `z_in_depdelay` must be witnessed and `z_in_overdue` absent; for waiting legs, `z_in_overdue` must be witnessed and nonnegative, while actual `z_in_depdelay` must be absent. In either state `z_in_late_vs_turn = (departed ? z_in_depdelay : z_in_overdue) - z_in_turn`. Invalid/missing/inconsistent arithmetic abstains without a probability. The original cutoff clock gating still applies to each source fact.

The **ten** optional `z_in_o_*` predecessor-origin FAA/NWS fields have a separate source role from the **five critical predecessor aircraft fields**. Missing or unqualified FAA/NWS source receipts cause NULL/masking, **not a blanket critical-aircraft veto** when the actual predecessor core has coherent per-field receipts. No FAA advisory ≠ no restriction, and missing weather ≠ clear weather. No model retraining occurred, frozen weights unchanged, original tail receiver/rights unverified, original team data still research-only. The new exact-head regression must finish before calling this change CI verified.
