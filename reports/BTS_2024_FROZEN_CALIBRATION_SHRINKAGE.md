# January-fit / February-calibrated probability shrinkage — actual BTS research results

**Result verified December 20, 2026 UTC.** February-only, five-alpha shrinkage improved retrospective March Brier for five of the six frozen schedule-side classifier heads against each head's own January training-prevalence constant; **the operated >=60 head still narrowly failed**, and unchanged ranking/workload plus missing authentic T-minus receipts prevent customer use. This is a *calibration postprocessor experiment*, not a retrained or registered customer model.

## Source and immutable artifact identity

- **Original bounded [GitHub CI 50578842727 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578842727)**, source-run job `156067223539`, exact initiating code `48748332edaab9b9ab2030a83ab022649543ec11`.
- [Actual 4-file fitted-model/report archive 17346847525](https://github.com/HKcode22/ReplitTranvr/actions/runs/50578842727/artifacts/17346847525), 30-day temporary GitHub Actions retention. Source contract: **2,240,444** four-month official BTS CSV rows, schedule-first capped cohort **120,000**.
- The unmodified fitted model JSON SHA-256 is **`ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf`**. Full report JSON SHA-256 **`91d31ae137dbafcbbaae8d8dc782daa59048973f3bbf8750e7fb20ab43d5bf40`**.
- The original downloaded workflow ZIP was independently read back and both raw-file SHA-256 hashes were recomputed and **equaled the attached summary fields**. The report also reconciled six head-specific denominators, fitted-alpha bounds, original model Brier, constant Brier and observed candidate gain. No outcome rows or passenger data are committed in this source card.

## Exact immutable chronological roles

- January 2024: **29,428** sampled schedule-first fitted rows (per-target eligibility varies).
- February 2024: **27,654** sampled calibration rows. Independently fitted intercept corrections are already applied to model probabilities; **the same February outcomes also select this shrinkage alpha**, so their Brier scores are *training/fitting statistics*, not a second clean calibration test. Operated-delay heads use **27,454** eligible February rows.
- March 2024: **31,917** sampled exposed development schedules, **31,647** with eligible known operated delays. No March outcomes choose alpha. The observed March results are NOT pristine project-wide evidence.
- April 2024: **31,001** sampled protected rows, outcome labels **SEALED**. No April target, evaluation or alpha selection was permitted.
- Six frozen heads: cancellation, operated delay >=15/30/60/120 **conditional on flight operating**, and direct material cancellation OR operated delay >=60.

## Exactly predeclared method (no March tuning)

Five fixed candidate mixing fractions: **0 / 0.25 / 0.50 / 0.75 / 1.00**. Each probability is `JanuaryTrainPrevalence + alpha × (OriginalFebruaryInterceptCalibratedProbability − JanuaryTrainPrevalence)`. For each target, minimize February Brier on its frozen grid, ties deterministically favor stronger shrinkage. Apply that **same frozen alpha** to March **on identical eligible flight rows** and compare original calibrated model and train-only prevalence constant. All selected alphas are greater than zero; they **cannot change within-head flight ranking** relative to the original calibrated model, so retrospective reviewer capture does not improve through this shrinkage itself. No model binary was rewritten or registry/website switched.

## Actual real March metrics: no cross-cohort comparisons

Brier is lower better. Exact report values below rounded to six decimals.

| Target | March eligible | February-fitted α | Original Brier | Frozen shrinkage Brier | Jan-only train constant Brier | Shrinkage beats constant? |
|---|---:|---:|---:|---:|---:|---|
| Cancellation | 31,917 | 1.00 | 0.008567 | 0.008567 | 0.009214 | Yes; **no change** |
| Operated >=15 | 31,647 | 0.75 | 0.162046 | **0.159495** | 0.164221 | Yes |
| Operated >=30 | 31,647 | 0.75 | 0.117005 | **0.115475** | 0.116190 | Yes |
| Operated >=60 | 31,647 | 0.75 | 0.066059 | 0.065459367 | **0.065459129** | **No, by 0.000000238** |
| Operated >=120 | 31,647 | 0.50 | 0.025708 | **0.025496** | 0.025537 | Yes |
| Direct material >=60 OR cancellation | 31,917 | 0.75 | 0.074250 | **0.072877** | 0.073544 | Yes |

For **direct material** the same March observations show absolute Brier improvement over the unchanged calibrated model **0.0013732** (1.85% relative) and over Jan constant **0.0006677** (0.91% relative skill). Observed March material **log loss fell by 0.0157405** versus the original calibrated model. Those point gains are descriptive, **not** date-cluster confidence evidence or an independent forward-time guarantee.

For the nearly tied operated >=60 head, tiny below-baseline performance must not be reported as passing or rounded into success. The original `familyResearchAdmission` gate remains **2/6** on unchanged raw fitted scores; only the separate frozen-shrinkage candidate is **5/6** against matched train-only constants. Both all-six gates FAIL. Do not tune alpha on this exposed March month just to obtain a green gate.

## Ranking and qualification limits

Shrinkage is a positive affine score transform within each head. This improves measured proper probability loss but **does not create new discrimination**. In the original support-constrained March research on the same 31,917 schedules, 14,877 were qualified by all six training-support rules; at 10%-of-all-schedules daily capacity **3,207** selected supports captured **343 / 2,492** known material outcomes with **2,864** false reviews and **2,149** missed outcomes. Candidate shrinkage alone does not improve that ranking. The synthetic/anonymous demo still serves its original registered historical composite logistic weights, **not this six-head research candidate**.

Additional deficiencies: February labels were used both for the intercept and alpha fitting, original BTS schedules are final-published histories rather than independent T−6 source snapshots, research-exposed March results cannot establish truly future performance, per-date uncertainty for this source experiment has not been produced, and no operating-leg association, policy authorization, legal data rights for airline signals, advisor benefit or live action eligibility is demonstrated. A 30-day CI artifact is not durable model storage.

## Engineering/evidence decision

**SOURCE-BACKED HISTORICAL CALIBRATION RESEARCH VERIFIED; PRODUCTION / CUSTOMER MODEL RELEASE REFUSED.** Software engineering and original source execution succeeded. The observed 5/6 benchmark improvement is meaningful as a research lead, but not customer readiness. Preserve the frozen alpha grid and independent April / July–October seals; obtain future authorized source receipts and a truly fresh, chronological, group-aware external evaluation before any promotion request. No UV022 main data, paid acquisition or private traveler records were accessed.

## Genuine service-date clustered paired uncertainty — second source-backed study

[**Exact original-source CI 50579561292 PASS**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579561292), job **156069454589**, code SHA `2b4b16a7d22648b3f993d6bab53c0c2132f99dce`, [artifact **17346548398**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50579561292/artifacts/17346548398). Its downloaded archived **model SHA `ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf` is identical to the earlier actual model binary**. New archived report SHA `57fce6b2e96c2d7174a90dbb2b4335f44140c9a61d0a192b1293e530249f2dd6` was recomputed and independently matched against the CI summary. The same 2,240,444 official BTS source rows, 120,000 schedule-first sample and sealed 31,001 April rows were preserved. All March descriptive intervals use **31 service-date blocks**, 320 deterministic bootstrap replicates and an identical observed population per head; they are NOT prospective or independent confirmation, and confidence bands reflect only retrospective day-resampling variability.

| Head | α | Matched March rows | Candidate − original Brier, 95% date-bootstrap interval | Candidate − Jan-only constant Brier, 95% date-bootstrap interval |
|---|---:|---:|---|---|
| Cancellation | 1.00 | 31,917 | 0.000000 [0,0], no postprocessing | −0.000648 [−0.000869,−0.000412] |
| Operated delay ≥15 | .75 | 31,647 | −0.002551 [−0.003195,−0.002077] | −0.004726 [−0.006130,−0.003152] |
| Operated delay ≥30 | .75 | 31,647 | −0.001530 [−0.001960,−0.001169] | −0.000715 [−0.001691,+0.000429] **crosses 0** |
| Operated delay ≥60 | .75 | 31,647 | −0.000600 [−0.000779,−0.000446] | **+0.000000238** [−0.000420,+0.000507] **crosses 0** |
| Operated delay ≥120 | .50 | 31,647 | −0.000212 [−0.000292,−0.000137] | −0.000041 [−0.000117,+0.000034] **crosses 0** |
| **Direct material cancel OR delay ≥60** | **.75** | **31,917** | **−0.001373 [−0.001769,−0.000968]** | **−0.000668 [−0.001762,+0.000442] crosses 0** |

**Research interpretation (important):** Material-risk shrinkage improves paired March Brier over the unchanged previously calibrated model by an interval entirely below zero, but the comparison against its own **train-only prevalence baseline does not** exclude zero. It is scientifically incorrect to declare dominance over the simple constant, generalization, a new ranking advantage, or a production-ready calibration. Cancellation has α=1 so no postprocessing; all other α>0 preserve each head's score order and therefore do **not** improve advisor-review capture. The exposed March month was inspected in earlier experiments; date bootstrap does not reverse that selection history or remedy double-use of February labels for intercept and alpha.

### Engineering closure and explicit external non-closure

The date-bootstrap reporting code, numerical regression, full source acquisition/fit and original-binary/extended-report hash readback are **VERIFIED**; this concludes the scoped I095/T090 engineering. The original `familyResearchAdmission` remains at 2/6, the separate frozen candidate has only 5/6 point Brier heads above constant, and the direct material baseline uncertainty crosses zero. Independent fresh, qualified T-minus receipts, operating leg identity and materially better authorized advisor workflow are still absent. **No model release.**
