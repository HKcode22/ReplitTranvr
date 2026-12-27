# Travnr pilot — NEW combined v3 inbound-plane original model safety audit

## Operational feature denominator consistency — December 22 Pacific

Exact parent `58d2cce2b2cd74618d0b632008db8a853a21c9ec`: [offline #51250896364](https://github.com/HKcode22/ReplitTranvr/actions/runs/51250896364) and [combined-team synthetic #51250896329](https://github.com/HKcode22/ReplitTranvr/actions/runs/51250896329) both SUCCESS. The prior aircraft assignment consistency repair is now exact-head tested. Corrected [recency #51249341377](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377) was still acquiring approved BTS sources; new census regressions passed; no aggregate yet. Do not restart it.

Found a concrete feature inconsistency in the existing shared v2 input builder: an identity-quarantined flight was excluded by outcome states but could still inflate schedule-bank counts, same-day cancellation denominators, historical padding/taxi averages and schedule-history support. The upstream predecessor-airport count also counted unknown operational states as non-disruptions. Fix these paths, retain known scheduled rows with uncertain cancellation in schedule counts, and exclude uncertain cancellation from observed recent flight outcome counts. No new feature schema, model weights or paid data; no new fit or numerical predictive improvement measured. Three new synthetic regression methods, pending exact-head CI. This corrects input semantics, not source authenticity or independent validation. No customer promotion; Stage A synthetic only, Stage B open.

Example: one known disrupted upstream flight plus one unknown cancellation previously counted 1/2; corrected observed support is 1/1, not proof that the whole airport has a 100% disruption rate. Unknown sources remain unknown; no independent full-airport denominator inferred. All seven merged peer PRs remain intact, no new pilot-targeted PR returned.

## Aircraft assignment and rotation consistency — December 22 Pacific

Exact parent [offline #51249341427](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341427) SUCCESS, job 158304611016 (checkpoint and tier verification also passed). The corrected [recency #51249341377](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377) is still executing at inspection; its new source-free label census tests passed, and original BTS reacquisition is ongoing. Do not restart or claim complete aggregate results.

Inspection of Mahid's existing v2 runtime found two concrete aircraft-feature risks: merged board rows silently inherited an older registration when the latest observation omitted it, and the rotation query could pass unrelated or revised flight rows directly into predecessor/plane features. New code treats the most recent missing assignment as unknown, masks equally timed conflicting registrations, and requires a timely same-registration rotation with the exact operating flight, route and departure version. If this fails, today/yesterday rotation and current plane facts are withheld; unrelated FAA/weather/history feature families remain available. The existing V2 runtime and all original saved V3 weights remain unchanged; this is a prerequisite to any V3 dynamic feature evaluation, not a V3 deployment. No new provider calls, no new training, no proof of independent original assignment, no measured uplift. Three synthetic regression tests added; new exact-head CI pending. No new pilot-targeted teammate PRs returned. Stage A remains synthetic-only; Stage B source/independent outcome qualification remains open.

Existing research score outputs and implicit-default warnings remain research-only. Existing historical cache rows created before this change are not independently authenticated; the consistency test cannot establish airline assignment authenticity. No customer promotion.

**Research-only engineering, December 20, 2026 PST.** The newly merged teammate [PR #1102](https://github.com/HKcode22/ReplitTranvr/pull/1102) provides a new combined-v3 bundle; it is part of our single Travnr team, not a competitor or a replacement for separately admissible historical/static baselines. Preserves v1/v2, original FAA/TAF/BTS source materials and original external peer training scripts. Read with [scientific data standard](../governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md), [v3 original source-input definition](../research/round2-v3-inputs.md), [v3 frozen candidate](../research/round2-final-candidate-r3.md), and [one-team model directions](../governance/TEAM_COMBINED_MODEL_DIRECTION.md).

## What genuine model was merged

[The saved original combined-v3 manifest](../models/combined/v3/manifest.json) declares **nine independently saved LightGBM target/horizon heads**, comprising DOT arrival ≥15/cancel/divert, cancellation, and cancellation-or-gate-departure-delay≥60 at T−2, T−6, T−24 hours. New T−2/T−6 heads use an inbound aircraft's previous leg with `z_in_*` source features; the T−24 saved weights, metadata, and calibration are **exact copies of v2**, because the particular plane a day out may not be reliably known. **T−90 minutes is NOT an independently fitted head.**

Original peer [April grade](../reports/combined-round2/sealed-v3-apr-jun-2026/grade_apr.json) and [June grade](../reports/combined-round2/sealed-v3-apr-jun-2026/grade_jun_2m.json) report paired retrospective **DOT** top-decile precision v2→v3 for no-blank-tail flights:

| DOT outcome only | v2 | v3 | Archived daily 95% difference CI |
| --- | ---: | ---: | ---: |
| April 2026 T−2h | 80.4% | 82.9% | +2.15 to +2.79 percentage points |
| April 2026 T−6h | 58.9% | 65.5% | +5.70 to +7.10 points |
| June 2026 T−2h | 91.6% | 93.2% | +1.26 to +2.22 points |
| June 2026 T−6h | 72.8% | 78.8% | +4.96 to +7.17 points |

The **teammate's archived test claims have not been independently rerun using all original external outcomes and feature source files**, and April/June were previously inspected when comparing v2 with v1. June used a **2-million fit-row cap for BOTH v2 and v3** after 3-million-row v3 exceeded the original machine's ~14 GB memory; April used 3-million caps. The caps are ceilings, not measured fitting populations or verified elapsed seconds. These are **not new independently held-out future trials**, and the DOT results say nothing about cancellation and departure≥60 model calibration, model completeness or advisor false-alarm burden on the same cohort.

## Actual imminent aviation data-leakage risk: final operated tail

The original [inbound-feature builder](../scripts/combined-round2/build_inbound.py) starts with historical BTS `tail` from the record of the aircraft that **eventually flew**. Before a flight, an airline can swap aircraft. Following the final tail in hindsight can incorrectly assign the predecessor leg, enabling apparently excellent model predictions that were impossible to know at T−2 or T−6. An inbound leg's original scheduled arrival/actual departed timestamp/FAA/NWS source also has its **own** publication, receipt and durable cutoff that must be independently preserved; a final postflight tail identifier does not repair that. The v3 original source-fit and saved model cannot prove a real operating assignment at T by themselves.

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

The five predecessor-leg values `z_in_turn`, `z_in_left`, `z_in_depdelay`, `z_in_overdue`, and `z_in_late_vs_turn` are **coupled** by the original teammate [builder](../scripts/combined-round2/build_inbound.py). An individually timestamped value can still be wrong when it contradicts other aircraft-status values.

The offline research gate now requires `z_in_left` to be exactly 0 (waiting) or 1 (departed). For departed legs, `z_in_depdelay` must be witnessed and `z_in_overdue` absent; for waiting legs, `z_in_overdue` must be witnessed and nonnegative, while actual `z_in_depdelay` must be absent. In either state `z_in_late_vs_turn = (departed ? z_in_depdelay : z_in_overdue) - z_in_turn`. Invalid/missing/inconsistent arithmetic abstains without a probability. The original cutoff clock gating still applies to each source fact.

The **ten** optional `z_in_o_*` predecessor-origin FAA/NWS fields have a separate source role from the **five critical predecessor aircraft fields**. Missing or unqualified FAA/NWS source receipts cause NULL/masking, **not a blanket critical-aircraft veto** when the actual predecessor core has coherent per-field receipts. No FAA advisory ≠ no restriction, and missing weather ≠ clear weather. No model retraining occurred, frozen weights unchanged, original tail receiver/rights unverified, original team data still research-only. The new exact-head regression must finish before calling this change CI verified.

## Additional original saved V2 versus V3 target-by-target matched-score comparison — December 22, 2026 UTC

**Hypothesis (predeclared before running this readback):** V3 inbound features materially change the original frozen T−2/T−6 cancellation and material60 scores and potentially change the top-decile advisor review ordering. V3 T−24 is unchanged V2, and no retained archived outcome data supports a fresh cancellation/material60 accuracy claim. This is a **source-free already-stored 40-input parity-sample sensitivity study**, not a new fitted candidate, test-label comparison or production as-of validation.

The existing [original-nine-weight readback](../scripts/audit-combined-v3-inbound-science.mjs) now scores **the exact same 40 original stored V3 parity input vectors** with both authentic frozen V2 and V3 models, for DOT, cancellation and material60 independently at all three horizons. It reports absolute probability changes, maximum change, number of changed rows and the **intersection and turnover of each model's top ceil(10% of 40)** ranked items with deterministic tie breaking. No labels or flight identities leave the source run; no headline ROC/Brier/per-flight grade can be inferred from these unlabeled 40 saved inputs. The official prior April/June grade is *DOT only* and was already exposed. The saved V3 T−24 model must still reproduce V2 identically at every row. These are inspectable outputs in [dedicated original model CI](../.github/workflows/pilot-combined-v3-evidence.yml), pending at the time of this checkpoint.

The advisor-side [existing live research presentation](../server/live/alerts.mjs) now refuses an internally contradictory combination when **P(cancel) exceeds P(material60)** or **P(cancel) exceeds P(DOT)**. Those are event-subset consistency checks, not a re-calibration or a claim of model improvement. It also replaces the previous 84%/70%/65% archival DOT threshold figures in individual hypothetical advisor cards with a plainly visible statement that these per-flight T−2/T−6 alerts and TravelPlex intervention precision **lack independently validated original source receipts and a prospective partner trial**. Historical DOT results stay preserved in their original records, but are not customer-specific guarantees. This is conservative safety research; it may reduce score coverage if actual independent target heads disagree. No email, GDS or live feed authorized.

**Current outcome:** code implemented, exact-head CI pending. Measure original score/rank deltas after CI and report them explicitly (including zero changes and negative operational implications). Do not pretend any of this validates live customer-ready cancellation/material60 accuracy.

## Exact original model CI result: no new training, major actual advisor-ranking changes

The hypothesis above is now **engineering verified**, not model-performance validated: [source CI #51001525194](https://github.com/HKcode22/ReplitTranvr/actions/runs/51001525194), original exact model commit `cecd2720549971eeb2078e19a4a7a36cf38f6d5a`, dedicated job **157455544601**, **33/33 tests passed**. Independent [full offline regression #51001525326](https://github.com/HKcode22/ReplitTranvr/actions/runs/51001525326), job **157455543897**, **473/473 PASS**, and [Mahid+Raya synthetic booking/advisor integration #51001526281](https://github.com/HKcode22/ReplitTranvr/actions/runs/51001526281), job **157455547210**, **58/58 PASS**. These runs executed the actual stored V1/V2/V3 weights and previous tests while retaining original artifacts.

Each entry below compares **V2 and V3 predictions on precisely the same 40 genuine saved historical parity inputs**, for the same horizon and target. Top 10% means **four** of those 40 input rows; changed slots are **different ranking selections**, not correctly detected disruptions.

| Head | T−2 mean absolute change in probability | T−2 top-four replacements | T−6 mean absolute change in probability | T−6 top-four replacements |
|---|---:|---:|---:|---:|
| Cancellation | 0.001175 | 2 of 4 | 0.002868 | **3 of 4** |
| Material: cancel or departure ≥60min | 0.026341 | 0 of 4 | 0.048021 | **3 of 4** |
| DOT: arrival ≥15min / cancel / diverted | 0.023708 | 0 of 4 | 0.071037 | 2 of 4 |

At **T−24**, all three v2/v3 head probabilities are **exactly identical on every saved row**, with **zero replacements**, consistent with the unchanged original V2 model weight and meta hashes.

**Actual scientific interpretation, including a negative/inconclusive result:** V3 changes cancellation and material ranking substantially on this tiny historical source input sample, especially at T−6, but **we cannot tell whether the replacement flights are better selections because these parity fixtures do not provide a fresh independent, cutoff-qualified cancellation/material outcome evaluation**. A small mean probability shift can still move top slots when scores cluster. Neither relative Brier/log loss, T−2 cancellation event recall, false advisor review counts, genuine source receipt, future temporal stability nor customer benefit is established by this diagnostic. It would be scientifically incorrect to replace V2 or authorize V3 alerts solely because three of four ranked flights changed. The saved DOT April/June historic claims remain separate and exposed.

The advisor's newly conservative control sets contradictory P(cancel) > P(material) / P(DOT) to **UNSCORED** (with a manually verify message) rather than showing a logically inconsistent numeric risk; CI tested. Former **84%/70%/65%** retrospective DOT threshold numbers no longer appear as a pseudo-live per-flight precision note. Original research-grade source data, Parquets, weights and archived grades are unmodified. **Use this measured ranking instability to prioritize independently captured actual assignment, cutoff-bound prior-leg, FAA and TAF source originals, then an unexposed future same-flight labeled advisor-capacity comparison.**

## Predeclared one-source-family-at-a-time original V3 stress experiment (not retraining)

**Scientific question:** Among the 15 original V3 newly added T−2/T−6 inbound model fields, which **original source family missing** most changes the already-fitted risk outputs and the advisor's four highest-ranked scheduled inputs? Genuine operating aircraft facts and independent FAA/NWS original issued source rights are separately unresolved. We must establish which source uncertainty changes model behavior without conflating different data providers or declaring any accuracy gain.

**Immutable input/model population:** each original saved authentic combined-V3 parity input group contains 40 historical flight input rows. Score each of those same 40 rows with the **exact already-frozen nine V3 heads** and with one family missing at a time: original inbound operating aircraft schedule/status **5 fields**, predecessor-origin FAA programs **6 fields**, predecessor-origin NWS/SPC **4 fields**. Keep all other input fields, original weights, target definitions and ordering unchanged; do not use labels, future evaluation dates or new paid sources.

**Predeclared outputs:** for each family, at T−2/T−6/T−24 separately and for cancellation/material/DOT independently, publish mean and maximum absolute probability change from unchanged full V3, top **ceil(40×10%)=4** ranking selections replaced, and actual original family feature counts. Require all family changes exactly **zero at T−24** because the original V3 model reuses V2 weight and no inbound feature family. Preserve existing all-inbound-masked and V2-vs-V3 matched results separately; isolated family effects can interact, so they must **NOT be summed** as causal or additive feature contributions.

**Decision rule fixed before source CI:** positive changes mean the currently saved model is *sensitive to that input family on these stored records*, not that the family improves predictive accuracy or is legally/technically available in TravelPlex production. Do not choose the 'best' source from exposed April/June labels or release a model based on these 40 unlabeled parity cases. Strong missing-aircraft/FAA/NWS effects would motivate genuine issued/received/durable original source coverage verification and an independently unexposed labeled future trial. Source CI pending for new audit code; use exact job logs for real measured numbers and record negative/zero results too.

## Verified results of the one-family source-missing experiment

[Exact source CI #51001976605 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51001976605), job **157457009077**, **34/34 tests**, and [full exact-head offline #51001976648 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51001976648), job **157457009562**, **474/474 tests**, both at `7b931c73e82b590d5024685c99bca52143061885`. These figures come directly from actual frozen-model original parity-input replays, not simulated guessed model outputs or a newly fitted classifier.

**Mean absolute change in output probability when ONE original inbound source family is deleted, keeping all other original source fields and saved model weights:**

| Prediction time / target | 5 actual aircraft assignment/previous-leg fields missing | 6 FAA predecessor-origin program fields missing | 4 NWS/SPC predecessor-origin forecast fields missing |
|---|---:|---:|---:|
| T−2 cancellation | 0.001894 | 0.000292 | 0.000120 |
| T−2 material60 | **0.063460** | 0.001742 | 0.003592 |
| T−2 DOT | **0.073932** | 0.005110 | 0.003589 |
| T−6 cancellation | 0.004220 | 0.000481 | 0.000315 |
| T−6 material60 | **0.076950** | 0.005093 | 0.005690 |
| T−6 DOT | **0.081036** | 0.006952 | 0.006528 |
| T−24 all three heads | **0.000000** | **0.000000** | **0.000000** |

**Four most at-risk flight selections changed after removal of one family:**

| Prediction time / target | Aircraft missing | FAA missing | NWS/SPC missing |
|---|---:|---:|---:|
| T−2 cancellation | 2 of 4 | 0 of 4 | 0 of 4 |
| T−2 material60 | 1 of 4 | 0 of 4 | 1 of 4 |
| T−2 DOT | 1 of 4 | 0 of 4 | 0 of 4 |
| T−6 cancellation | **3 of 4** | 0 of 4 | 0 of 4 |
| T−6 material60 | **3 of 4** | 0 of 4 | 0 of 4 |
| T−6 DOT | 2 of 4 | 0 of 4 | 0 of 4 |
| T−24 all heads | 0 of 4 | 0 of 4 | 0 of 4 |

**Actionable research decision:** On these existing 40 archived input vectors and currently fitted models, the **five operating-tail and predecessor-leg status fields produce substantially larger probability/ranking changes** than the six FAA or four NWS inbound-origin fields. They are also especially dangerous if an analyst substitutes the **final BTS aircraft tail** for an aircraft *actually assigned and recorded* before T−2 or T−6. Prioritize verification and missing-source robustness for as-of operating aircraft assignment and genuine predecessor source timestamps, **not** more unqualified retrospective aircraft features. FAA/TAF source validity remains important regardless of smaller observed masking changes. These are **out-of-distribution missing-input stress diagnostics**, not an ablation with retrained models, not independent labelled future performance, not causal feature contributions and not a guarantee that replacing FAA/NWS with aircraft data improves any metric. Four ranks among forty input cases are too small to generalize to a TravelPlex advisor population.

**What still needs a genuine future experiment:** original same-leg/horizon source custody and rights, full-population source missingness by family, actual original operating-tail as-of evidence and historical model feature construction at the same cutoff; true previously unseen future labels, model calibration/uncertainty Brier/log loss and missed disruptions/false-review burden under identical advisor capacities. No T−90 independently trained model yet. Do not reuse exposed April/June grade as a new sealed test.

## Next source-quality engineering: distinguish imputed numbers from observed inputs

**Predeclared failure mode:** The team's original `featureVector` intentionally backfills certain unavailable inputs: missing inbound delay with zero minutes, missing inbound/slack category with a valid category index, missing chain delay/cancellation with numeric zero/false, and missing recent history with a smoothed prior. A numeric vector-only coverage fraction can therefore appear more complete than the **raw values actually supplied** to the model. Even supplied values need a different, independent issued/received/durable original source verification process; this change does not attempt to prove it.

**Implementation:** Keep the exact frozen original combined team LightGBM metadata and `features.mjs` numeric builder untouched. A new pure auditor `server/ml/combined/implicit-defaults.mjs` cross-references each original saved feature name and raw supplied input with the actual model vector. The existing `server/live/scoring.mjs` returns, for each of DOT, cancellation and material, both its original numeric `share` and a separate `explicitInputShare`, plus the names and counts of implicitly defaulted but numerically finite values. The advisor low-data warning checks the separate fraction and critical missing aircraft status/chain values; numeric predictions remain unchanged and are research-only. The audit deliberately does NOT mark a supplied raw input as a source-authenticated contemporaneous aircraft/FAA/NWS receipt.

**Experiment contract:** If a synthetic flight omits raw inbound/chain/recent fields, numeric `share` stays backward compatible but `explicitInputShare` must be lower, and the advisor must warn rather than treating default zero as actual observed "on-time inbound." Explicit real zero/false/zero-count observations must NOT be falsely labeled missing. UNKNOWN weather categories encoded as -1 are distinguishable from a witnessed condition. This is an **engineering/data-quality** improvement, not a new trained model, source acquisition, ROC/Brier improvement, calibrated fallback or production approval. CI pending.

## Archived actual V3 input-observation census — predeclared before new source CI

The existing nine-head V3 original-model audit now reads the **actual 40 archived preserved parity inputs per horizon AND target** and passes them through the original frozen feature engineering code. The test hypothesis is that numerical feature completeness can be overstated by implicit zero/false/prior and semantically UNKNOWN encoded fields. The predeclared measurement reports, for each of the nine original saved target/horizon heads, original model feature-column count, 40 original input rows, number of numerically finite feature cells, how many of those have explicitly supplied raw input fields, how many instead reflect implicit default/unknown, and the top defaulted original feature names with row counts. Check that explicitly observed and imputed totals reconcile and that the model score/weights are unchanged.

This does not extract or publish original flight identifiers or targets. These 40 preserved parity samples **are not a representative random cohort**. Even explicitly supplied historical raw fields can be copied from postflight BTS; the new audit does not certify independent airline source issue, receipt, durability, rights, or model correctness. No new fitting, calibration or scientific forecast-grade inference occurs. Core model feature builder is not changed. The human advisor now conservatively marks explicit `none_known` predecessor and `unknown` slack buckets as source-missing, not a bona fide contemporaneous observation. Null, forged or missing recent-history counts cannot be treated as measured source values.

**Status:** Engineering code and negative tests committed, exact-head original-model and offline CI pending. The next continuation must extract real nine-head numeric results from GitHub logs, record inconclusive/negative outcomes honestly, and only mark I185/T192 verified after CI PASS.

## Actual measured original frozen V3 source health — December 22 UTC

The original nine-head input-observation census passed [genuine combined V3 source CI #51008781534](https://github.com/HKcode22/ReplitTranvr/actions/runs/51008781534), job **157479505739**, **35/35 tests**, and [full pilot offline #51008781602](https://github.com/HKcode22/ReplitTranvr/actions/runs/51008781602), job **157479505917**, **482/482 tests**, all at `6fa7cec9e59bcf797af0fcf63b1ca897fec87c60`. [The genuine aggregate-only saved-source JSON artifact #17526185816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51008781534/artifacts/17526185816) was retrieved and independently parsed. The original peers' 40 stored historical parity input vectors per horizon are reused across the three targets; **these nine head views are not 360 independent flights**.

| Archived original V3 head horizon | Actual original model features / head | Original parity source input rows / head | Finite numeric feature cells / head | Model-default or UNKNOWN cells / head | Default/UNKNOWN as % of finite |
|---|---:|---:|---:|---:|---:|
| T−2 (each DOT/cancel/material head) | 159 | 40 | 6,019 | **50** | 0.83% |
| T−6 (each DOT/cancel/material head) | 163 | 40 | 6,151 | **79** | 1.28% |
| T−24 (each DOT/cancel/material head) | 118 | 40 | 4,468 | **83** | 1.86% |

**Concrete default/UNKNOWN source facts from the original saved historical inputs:**
- T−2: `slack_bucket` 34/40 rows unknown, `inbound_bucket` 13/40, `wxfo_cat` 2/40, `wxfd_cat` 1/40.
- T−6: `slack_bucket` **39/40** rows unknown, `inbound_bucket` **37/40**, `wxfo_cat` 2/40, `wxfd_cat` 1/40.
- T−24: `slack_bucket` **40/40** and `inbound_bucket` **40/40** rows unknown even though the V3 T−24 frozen model is unchanged from V2, with `wxfo_cat` 2/40 and `wxfd_cat` 1/40.

**Scientific interpretation, including a negative result:** The total number of implicitly defaulted/UNKNOWN **numeric cells is a small fraction of all finite saved features**, but **a critical operating-aircraft/slack feature is unobserved for nearly every original T−6 row**, and both categorical operating-aircraft fields are unknown for every T−24 example. This explains why a high numeric completeness percentage must not be advertised as high original-source fidelity. It neither proves the model performed poorly nor shows a higher false-alarm rate: no new real outcome labels were evaluated. These are research artifacts generated from archived postflight context, not independently received original airline assignment observations. Real-time source proof, representative actual flight coverage, actual canceled/material outcome accuracy and TravelPlex approval remain unverified. Old model weights, original trainer and original source blobs remain byte-identical.

**Engineering decision from evidence:** preserve the original V2/V3 scores and existing peer models; report both numeric coverage and raw supplied input coverage for each advisor head, warn explicitly when operating-aircraft status is unknown, and prioritize a separate scientifically fitted and later validated static/no-tail baseline for those cases. Do not call masking an already-fitted V3 weight bundle a trained fallback. No model promotion or live customer activation.
