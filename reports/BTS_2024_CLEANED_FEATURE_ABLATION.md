# Authentic BTS cleaned schedule feature ablation — December 19, 2026

**Source-backed CI PASS:** [GitHub Actions 50476070226](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476070226) at exact source commit `b9f2c8c721fd21de39d7294b68bea798d9559209`; [preserved actual-source reports, two fitted model families, and SHA-matched synthetic scores](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476070226/artifacts/17305830282). Separate exact-head offline [50476070188](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476070188) and registered historical-model preview [50476070132](https://github.com/HKcode22/ReplitTranvr/actions/runs/50476070132) also PASSED.

## 1. Cleaned source before model comparison

- Exactly **2,240,444 official BTS raw flight rows** from January–April 2024; **one row excluded** for invalid schedule/identity, 2,240,443 source records eligible for outcome-blind reservoir, 120,000 selected (559,545 passed the fixed sampling fraction before the cap).
- January fitted-schedule sample **29,428**; February independent intercept-only calibration **27,654**; March development comparison **31,917**; April **31,001**, with protected outcome evaluation **SEALED**.
- The unsampled, valid-identity source QA covers **Jan–Mar only**, 1,658,258 raw source records; it publishes no April outcome distribution or label statistics.
- Cancellation was reported for all 1,658,258 audited development source rows. No contradiction was observed between reported DepDel15 and valid DepDelay in the eligible January–March data. This says nothing about worldwide non-BTS coverage.
- The bounded research-operated-delay cleaning rule [-1440,+2880] minutes flagged **six** extreme numeric reported delays: **four January, zero February, two March**. Those six are not automatically declared source errors or converted into negative/on-time examples. A known cancellation label remains independently usable.
- One selected January record became operated-delay-unknown due to this rule: **28,332** eligible January operated examples versus **29,428** for cancellation and **29,427** for direct material, with explicit per-head missingness. This is an actual changed training cohort, so compare the new models to each other **on the same newly cleaned sample**, not claim their numeric Brier scores are directly comparable with the older unbounded study.
- January/source QA: 547,271 valid identities, 20,389 cancellations, four rejected extreme departure-delay values; February 519,221 identities, 3,002 cancellations, zero extreme; March 591,766 identities, 5,120 cancellations, two extreme.

This is a legitimate bounded source-cleaning choice but could reject genuine multi-day delays. A sensitivity analysis and external definitions are required before considering the chosen bounds a universal physical truth.

## 2. Frozen features and honest hash-collision accounting

`BASELINE_9` remains the original nine schedule-only tokens. The experimental `SCHEDULE_INTERACTIONS_V1` adds **five** predeclared static interactions (carrier×route, origin×departure hour, carrier×hour bin, route×weekday, destination×departure hour bin). Neither uses actual outcomes, final tail or postflight weather.

| Training-only feature hash | BASELINE_9 | SCHEDULE_INTERACTIONS_V1 |
| --- | ---: | ---: |
| Distinct feature tokens | 5,421 | 33,230 |
| Occupied 8,191 non-intercept hash buckets | 4,002 | 8,051 |
| Distinct tokens sharing an occupied bucket beyond the first | 1,419 | 25,179 |
| Fraction of distinct tokens colliding | **26.18%** | **75.77%** |

This measured saturation is a major downside of adding high-cardinality interactions to an unchanged 8,192-dimensional hashed model. The figures describe **unique training tokens**, not duplicate raw rows or collision frequency per prediction.

## 3. Same-source, same-head March benchmark — actual model errors

Both versions use **identical** BTS source SHA catalog, cleaned 120k schedule sample, Jan fit, Feb calibration, March development records, April sealed partition, per-family label denominators, train-only smoothed-rate and constant comparators, and fixed 5/10/20% daily reviewer capacity. All ECE and grouped results are descriptive development metrics. Lower Brier/log loss/ECE is better; higher AUC and AP is better.

| Historical outcome head | Brier BASE | Brier INTER | ROC AUC BASE → INTER | AP BASE → INTER | ECE BASE → INTER | Conclusion |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Cancellation | **0.008567** | 0.008595 | 0.4609 → 0.4625 | .00726 → .00739 | **.00177 → .00235** | Interactions worse Brier; both weak AUC |
| Operated ≥15 min | **0.162046** | 0.167121 | .6354 → .6227 | .28666 → .28140 | **.06127 → .08194** | Interactions worse |
| Operated ≥30 min | **0.117005** | 0.119930 | .5974 → .5861 | .16877 → .16455 | **.04769 → .05748** | Interactions worse |
| Operated ≥60 min | **0.066059** | 0.066867 | .5760 → .5713 | .08391 → .08473 | **.02951 → .03874** | Interactions worse |
| Operated ≥120 min | **0.025708** | 0.025818 | .5664 → .5674 | .03047 → .03122 | **.00768 → .01180** | Interactions worse |
| Direct material: cancel OR ≥60 | **0.074250** | 0.075117 | .5563 → .5521 | .08710 → .08795 | **.04163 → .04850** | Interactions worse |

**Interaction model worsened Brier for every single head (0/6 improved) and worsened ECE for all six.** It should not replace the baseline. Nor does a small isolated AP gain justify changing the predeclared Brier-focused comparison after inspecting March.

For direct material, the January-only constant Brier was **0.073544** versus cleaned BASE **0.074250** and INTER **0.075117**. The baseline does **not** beat the constant-risk reference. The cleaned 31-service-date bootstrap interval for BASE-minus-constant is **[-0.000797, 0.002211]**, crossing zero; no reliable material improvement is established.

Other required metrics were also measured: for material, BASE→INTER log loss **0.293663→0.310116** (worse); the logistic backend now reports per-family development calibration bins, monthly and carrier subgroup errors, Brier, log loss, ROC AUC, AP, and paired date-block uncertainty for all six families. Neither variant is a qualified T−6 forecast.

## 4. Actual advisor-capacity benchmark — no threshold cherry-picking

| Predeclared percent of eligible March flights reviewed each date | Reviews | Material disruptions in month | Captured BASE | Captured INTER | Uniform daily random expected |
| --- | ---: | ---: | ---: | ---: | ---: |
| 5% | 1,614 | 2,492 | 115 | 143 | 125.97 |
| 10% | 3,207 | 2,492 | 258 | 285 | 250.30 |
| 20% | 6,397 | 2,492 | 591 | 585 | 499.45 |

Interaction ranking modestly improved capture at 5/10% but worsened capture at 20% and **did not** improve probability error, AUC on material or ECE. Selecting only the favorable review capacity after looking at March would be biased. There are still thousands of missed events and non-actionable flags, and the random benchmark is a mathematical expectation, not an observed competing airline feed or agency decision outcome.

## 5. Scientific decision and remaining Sunday boundaries

**Engineering acceptance: PASSED. Model-selection/customer-release gate: NOT PASSED.** The cleaner, per-family denominators, frozen input variant, hash footprint, source-paired six-head benchmark, source QA and error metrics are all executed and inspectable. Keep `BASELINE_9` as the frozen development comparator; **do not adopt the richer hashed interaction variant** in the historical model or public reference.

Current historical research remains limited by BTS final/revised schedules, absence of independently issued-as-of T−24/T−6/T−90 evidence, no airline-policy/waiver verification, no real traveler labels or advisor labor measurements, and incomplete representative population/long-season future acceptance. The existing larger multi-season CatBoost research [has already reported stronger but still insufficient historical ranking](BTS_2024_2026_RICH_FEATURES.md); its different cohort/time split makes it **not a paired comparison** to this 2024 four-month ablation. Next high-value step is an exact matched multi-season/future-date model benchmark and externally time-qualified feature receipts, rather than uncontrolled feature proliferation.

**No customer model promotion, paid provider acquisition, database write, public deployment or UV022 changes occurred.**
