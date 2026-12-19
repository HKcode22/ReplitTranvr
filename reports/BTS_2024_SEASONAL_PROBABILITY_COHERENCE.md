# Six authentic CatBoost research heads — conditional probability coherence and direct material-composition diagnostics

**Date:** December 19, 2026. **Empirical source CI:** [50485955787 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787), exact science-code commit `56a72b32e3f3b639a83bb4bee04669e1c51333d1`. [Download true source-verified aggregate scientific JSON (temporary GitHub artifact)](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787/artifacts/17309500001). [Current pilot checkpoint CI after prior repair 50486140391 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486140391).

## What was implemented and verified

Previously the historical pilot fit **six distinct categorical CatBoost** probabilities: P(cancelled), conditional P(operated departure delay ≥15/30/60/120 minutes), and *direct* P(cancel OR operated departure delay ≥60). These six independently fitted heads can disagree; it was not enough to merely clamp crossing thresholds in a scorer without measuring the errors on genuine historical flights. The new [executable source audit](../scripts/audit_seasonal_coherence.py), [negative/regression tests](../scripts/test_seasonal_coherence.py), and [official-source CI](../.github/workflows/pilot-seasonal-coherence.yml) reloaded and independently SHA-verified all six actual season-expanded CBM files from [2023-season training 50482298739](https://github.com/HKcode22/ReplitTranvr/actions/runs/50482298739), applied each unchanged February 2024 intercept and scored the **same clean, outcome-independent 120,000 May/June 2024 BTS service identities** already verified in [50483712377](https://github.com/HKcode22/ReplitTranvr/actions/runs/50483712377).

The independently reconstructed dataset had **1,625 genuine cancellations**, **118,375 labeled operated flights**, **12,995 direct material events**, 61 service dates, and **zero contradictory or artificially zero-imputed outcome families** in the sampled cohort. All six raw model score Brier values reproduced the prior immutable research report, confirming identical 2023/2024 source fingerprints, model binary SHA and the known-label populations. No April 2024 protected outcomes, traveler details, provider calls or trained new weights were used.

## Previously unmeasured six-head consistency defects

| Actual source-backed diagnostic | Count / value |
|---|---:|
| At least one crossing in operated ≥15/30/60/120 risks | **2,366 of 120,000** (1.97%) |
| Raw risk P(operated≥30) > P(operated≥15) | 1,686 |
| Raw risk P(operated≥60) > P(operated≥30) | 171 |
| Raw risk P(operated≥120) > P(operated≥60) | 510 |
| Rows changed by non-fitted monotone cumulative-min projection | 2,366 |
| Direct material P(C OR ≥60) < P(cancel) | 0 |
| Mean direct material minus composed material | **−.011139** |
| Average absolute direct/composed risk disagreement | **.013805** |

The four conditional exceedance heads are mathematically nested outcomes for operated flights. For scientific consistency, the fixed composition uses the already-existing **non-fitted cumulative minimum** to project conditional probabilities, then computes **P(C OR D≥60)=P(C)+(1−P(C))×P(D≥60 | operated)**. No downstream outcome labels are used to fit that formula or choose a threshold. The original six individual prediction values and their SHA evidence are **preserved**, not overwritten.

## Exactly matched May/June material-outcome comparison

All three cases are scored against the same **120,000 services and 12,995 observed material outcomes**.

| Metric (lower loss better, higher ranking better) | Direct 2023-season CatBoost | Deterministically composed probability | Original Jan train-only constant |
|---|---:|---:|---:|
| Brier (mean squared probability error) | .09823791 | **.09646205** | .09665147 |
| Log loss | .35844364 | .34521417 | **.34335729** |
| ROC AUC | .60001 | **.63140** | .50000 |
| Average precision | .15559 | **.17172** | .10829 |
| ECE (10-bin absolute expected calibration error) | .05305 | .04190 | **.00932** |

The formula reduces Brier **.001776** relative to the direct material model. A descriptive 320-resample, **61-service-day blocked** interval for composed-minus-direct Brier is **[−.002134, −.001459]**. On previously exposed research data this is real evidence of a better *retrospective model combination*, not an independent prospective error estimate. The composed Brier **.096462** is **only .000189** lower than Jan train-only constant .096651 and still has **worse log loss and worse calibration** than that simple reference. It therefore does **NOT** satisfy multi-metric scientific model admission or customer alert readiness.

The May/June constituent months differ: May direct Brier .101888→composed .100806; June direct .094565→composed .092091. Direct material AUC in June .56417 vs composed **.65957**, but the known May/June exposure across earlier 34-month Travnr analysis means this cannot be used as a clean post-selection independent future test.

## Fixed 5/10/20% service-day human review queue

| Predeclared daily review capacity | Reviews | Direct model captures | Composed captures | Composed recall | Composed false reviews | Uniform random expected |
|---|---:|---:|---:|---:|---:|---:|
| 5% | 6,027 | 1,204 | **1,392** | 10.71% | 4,635 | 652.75 |
| 10% | 12,027 | 2,220 | **2,672** | **20.56%** | **9,355** | 1,302.46 |
| 20% | 24,027 | 4,114 | **4,774** | 36.74% | 19,253 | 2,601.90 |

At 10% a deterministic composition catches **452 more disruptions** than the direct model; it still **misses 10,323 of 12,995**. This is not an early-warning alert, not an actual agency intervention and not a reduction in stranding. An unqualified model must never recommend booking or waiver actions.

## Source/CI conclusion and remaining release gates

- **ENGINEERING VERIFIED:** six actual frozen model hashes, February-only calibration, exact 120k source replay, cancellation/conditional severity label contract, raw nesting-crossover census, valid deterministic composition, Brier/log loss/AUC/AP/ECE, paired 61-day intervals and 5/10/20 capacities. [Real run](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955787).
- **NOT VERIFIED:** truly issue-time-observable T−24/T−6/T−90 source predictors, independently accepted future chronological test, calibrated real customer probability ranges, airline/agency licensed ticket/waiver constraints, prospective advisor interventions, production model promotion and Replit browser deployment.
- **Holdout:** 2024 April protected labels SEALED, and May/June research **not project-wide pristine**. No live alert or customer ready claims; `customerReady:false` remains.
- **CI fixes separate:** first checkpoint job [50485724222 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485724222), [50485839193 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485839193), [50485955738 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50485955738), [50486056121 FAILED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486056121) due checkpoint heading, test matcher and Git checkout depth; resolved by [latest checkpoint offline CI 50486140391 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50486140391). These were engineering test/infrastructure failures, not direct model-quality outcomes.

**Next clean scientific requirement** is a genuinely new, independently clocked future dataset before forecasting claims. Further post hoc selection of favorable May/June configurations must not be portrayed as holdout validation. The raw six CBM files remain historical research artifacts, and the composed diagnostic is not adopted by the customer-serving original demo.
