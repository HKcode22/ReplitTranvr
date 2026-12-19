# Travnr pilot — real 2024 BTS six-head and severity benchmark, December 19

**Result: REAL SOURCE-BACKED RESEARCH ENGINEERING SUCCESS — MODEL CUSTOMER RELEASE REFUSED.**

| Provenance | Verified identity |
|---|---|
| GitHub exact-source workflow | [50489924170 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170) |
| Exact Git head that trained | `55d72c550a4b8899f5ce5795ebafd08cbeb3113b` |
| Model artifact SHA-256 | `a5dccab1336799d64dbdf26413835a8b93dc69c428fca33ce59171fa56ed215e` |
| Research report SHA-256 | `f926012bc358a5bb687f6045d6f9d16990db1613e42ebc6f99f57d1add44e672` |
| Actual temporary four-file archive | [artifact 17309928804](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170/artifacts/17309928804), GitHub Actions retention 30 days |
| Zip-upload SHA-256 reported by workflow | `fe3183f64a36dab26e601153031b73f3f5cf7959328746746b19e96e34a9124e` |
| Companion same-head offline CI | [50489924139 — SUCCESS, 141/141 tests](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924139) |

## Official input and cohort

The completed source-backed GitHub Action downloaded **January, February, March and April 2024** from the official Bureau of Transportation Statistics archive using the existing checksum-aware downloader. The source parser examined **2,240,444 raw monthly CSV rows**; the schedule-first eligibility count was 2,240,443. It sampled **120,000** schedule+identity rows using the frozen 0.25 seeded reservoir with a 120k cap, **before** conditioning on label availability.

| Chronological role | Valid schedule rows in bounded 120k cohort | Use |
|---|---:|---|
| January 2024 fit | 29,428 | Fits six schedule-only logistic classification heads and support maps |
| February 2024 calibration | 27,654 | Fits intercept-only shifts, not the development labels |
| March 2024 development | 31,917 | Same-cohort six-family evaluation and daily review comparison |
| April 2024 sealed | 31,001 | **Outcome labels not evaluated; not an independent validated test** |

Feature representation: exactly nine retrospective BTS schedule fields in 8,192 feature-hash dimensions. The training subset had **5,421 distinct tokens**, only **4,002 distinct buckets**, i.e. **1,419 token collisions (26.18% of distinct training tokens)**. This is a measurable limitation, not proof the model learned 5,421 independent parameters. This static BTS final schedule is **not an archived T−6 issued-at feature snapshot**.

## Actually measured March 2024 classification metrics

Brier lower is better. **All numbers below refer to the same head-specific labeled March rows**, but cancellation/material and conditional operated-delay heads have different eligible denominators. The model was not trained on March labels.

| Head | Eligible March labels | Learned model Brier | Jan-only prevalence Brier | Train-only smoothed rate Brier | Beats naive prevalence? |
|---|---:|---:|---:|---:|---|
| Cancellation | 31,917 | 0.008567 | 0.009214 | 0.010138 | Yes |
| Operated ≥15 minutes | 31,647 | 0.162046 | 0.164221 | **0.161733** | Yes, but **loses to smoothed rate** |
| Operated ≥30 minutes | 31,647 | 0.117005 | 0.116190 | 0.115261 | **No** |
| Operated ≥60 minutes | 31,647 | 0.066059 | 0.065459 | 0.065244 | **No** |
| Operated ≥120 minutes | 31,647 | 0.025708 | 0.025537 | 0.025537 | **No** |
| Direct material (cancel OR operated ≥60) | 31,917 | **0.074250** | **0.073544** | 0.074472 | **No** |

Exactly **2/6 heads beat training-only prevalence**. Crucially, the direct material classifier, the desired advisor prioritization target, is **worse than a constant prevalence reference** on this development cohort. This run is **not** a model-quality success or a valid customer-alert model, despite the green scientific execution.

## Fixed advisor review budgets — actual outcome capture

On 31 March service dates, the source-backed model ranks the same 31,917 labeled development flights. Daily review capacity is fixed before seeing labels; ceil per day means the realized review fraction can slightly exceed the nominal 5/10/20%.

| Nominal per-day review | Flights reviewed | Material outcomes captured / 2,492 | Recall | False reviews | Comparison to equal-capacity random daily expected capture |
|---|---:|---:|---:|---:|---:|
| 5% | 1,614 | 115 / 2,492 | **4.61%** | 1,499 | 125.97 expected; model worse |
| 10% | 3,207 | 258 / 2,492 | **10.35%** | 2,949 | 250.30 expected; almost equal |
| 20% | 6,397 | 591 / 2,492 | **23.72%** | 5,806 | 499.45 expected; better, still misses most outcomes |

At the advertised 10% reviewer budget, **2,234 / 2,492 material outcomes were missed**; only about **8.04% of reviewed flights were true material outcomes**. These are *retrospective budget rankings against an analytical uniform-random expectation*, **not** an airline status competitor, permissioned partner advisor, or prospective intervention result. They do not establish useful warning lead time or business impact.

## Operated departure severity — reference quantiles, not a trained quantile regressor

The genuine source run added a **train-only empirical q10/median/q90** reference for known operated departures (cancellations and unknown delay outcomes excluded), with fixed route/carrier/global fallbacks. There were **28,332 operated training observations** and **31,647 observed operated March validation flights**; 270 March schedules were not eligible for operated-delay evaluation.

| Reported metric, March development | Train-only carrier/route reference | Frozen global training reference |
|---|---:|---:|
| Mean q10 pinball loss | 2.249771 | 2.309581 |
| Mean median pinball loss | 9.084210 | 9.171264 |
| Mean q90 pinball loss | 10.361481 | 10.429782 |

Empirical cumulative coverage at q10 / median / q90: **12.27%, 56.26%, 91.60%** respectively on this retrospective cohort. Of 31,647 eligible cases, **731** used a supported carrier-route reference, **30,916** fell back to carrier support, and **zero** to global. These values are **descriptive** and do not demonstrate robust calibrated future uncertainty or independently validated T-minus quantile regression. The actual model does **not** fit a conditional prediction-time quantile regressor.

## Decision and remaining evidence

**NO PROMOTION.** The exact run's research admission returned `RESEARCH_MODEL_FAILS_BASELINE_GATE`, `automaticPromotionAllowed:false`, `customerReady:false`, and `operationalTMinusQualified:false`. The synthetic scorer demonstration produced `ABSTAIN_TRAINING_SUPPORT` (the chosen fictional example is out-of-domain), not a valid customer score.

Necessary before a customer claim: actual source-issued/receipt/durable timestamps at T−24/T−6/T−90; operating-leg match; eligible actual outcomes; a genuinely independent unexposed future evaluation; stronger material-risk capture and calibration; agency advisor time/cost/waiver rights evidence; owner release approval. The 30-day GitHub artifact is **not** a durable long-term registry.

Earlier source-backed negative performance and sealed-test constraints remain in [ML CI evidence](../governance/ML_CI_EVIDENCE.md); values must not be combined with the original UV022 16-feature physical gate-out study or substituted for FlightAware's observed customer metrics.

## Exact original CSV SHA-256 inventory independently inspected from the source artifact

The actual [run 50489924170 archived report](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170/artifacts/17309928804) was downloaded and its model/report bytes independently hashed. The following are the parser-consumed official monthly CSV SHA-256 hashes, not invented example identifiers:

| BTS CSV month | Raw rows in source file | SHA-256 of CSV bytes consumed |
|---|---:|---|
| Jan 2024 | 547,271 | `e92febedf6cd51bd87eca0be2fba3f5c1f383b1da41119db7f1cc1a26c4d3286` |
| Feb 2024 | 519,221 | `93124efb0044290561d7b077854ab6a539590151865f6b7a433320ec652ecdbe` |
| Mar 2024 | 591,767 | `921fb78d9f7e4e181ecee146dbd6dc7925ccbae53fbdc0677e1c69e820be94c1` |
| Apr 2024 | 582,185 | `80f5e471ba0ad42e9ab36abc8b7bfc08ae461c339fb7bc01a638cd2bd2d49e3e` |

One March source row failed strict schedule admission; **2,240,444** raw records are source-file input and **2,240,443** are admitted valid schedule identities, before the 120k reservoir. These SHAs bind the official CSV file bytes; they do not authenticate a pre-issue airline schedule or substitute for a source signature. The same frozen **model SHA `a5dccab1336799d64dbdf26413835a8b93dc69c428fca33ce59171fa56ed215e`** reproduced across distinct GitHub code heads [50489924170](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170), [50490556393](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490556393), and [50490781278](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490781278). The reports have **different** hashes because they include changing code SHA and new audit fields; never replace the appropriate report's hash with an earlier run's hash.

## Genuine source-backed training support, scoreable denominator and restricted-population model performance

The follow-up [source-backed CI 50490781278 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490781278), exact code SHA `6aec2fa3b5c91bef0b28d5a3e1969be22a14e913`, ran the same four official 2024 BTS months and original frozen training weights, but now measured actual training-only support required before the research score is emitted. Its [verified model + report artifact 17311056743](https://github.com/HKcode22/ReplitTranvr/actions/runs/50490781278/artifacts/17311056743) has independently checked model SHA `a5dccab1336799d64dbdf26413835a8b93dc69c428fca33ce59171fa56ed215e` and the new support-qualified scientific report SHA **`842588146cceabacb34355a06e01f27b9ad563710aaa6201744176d0095127e8`**.

The score served by `scoreFamilyResearch` requires *all six* independently trained heads' carrier/origin/destination/route support thresholds to pass. On **31,917 March 2024 scheduled flights**, only **14,877 (46.61%)** passed all six training-support tests. **17,040 (53.39%) would abstain** from the complete six-head historical research score even before genuine T-minus availability and actual rights/operational identity qualification. This is *not* proof of supported live coverage; it only quantifies the historical static-schedule support selection.

| Head | All labeled March cases | Training-support-qualified rows | Abstained rows | Brier on qualified rows | Jan-only prevalence Brier on **same qualified rows** | Model vs constant on qualified subset |
|---|---:|---:|---:|---:|---:|---|
| Cancellation | 31,917 | 15,338 (48.06%) | 16,579 | 0.008945 | 0.009592 | Better, AUC remains weak |
| Operated ≥15 | 31,647 | 14,743 (46.59%) | 16,904 | 0.173233 | 0.174313 | Better than constant, worse than broader train-smoothed reference overall |
| Operated ≥30 | 31,647 | 14,743 (46.59%) | 16,904 | 0.127675 | 0.126117 | **Worse** |
| Operated ≥60 | 31,647 | 14,743 (46.59%) | 16,904 | 0.072416 | 0.071553 | **Worse** |
| Operated ≥120 | 31,647 | 14,743 (46.59%) | 16,904 | 0.028150 | 0.027894 | **Worse** |
| Direct material ≥60 / cancel | 31,917 | 15,338 (48.06%) | 16,579 | **0.080197** | **0.078702** | **Worse** |

The dominant reason for missing support is **route**: 16,459 of the 16,579 material-head abstentions had insufficient route support (multiple missing dimensions may overlap); carrier was not missing in this development population. This is training-domain coverage, not a customer cohort estimate. It exposes an additional obstacle hidden by reporting Brier across 100% of label-eligible flight rows. **Even after considering only historically support-qualified flights, the crucial material model is worse than a constant risk estimate.**

The study is still **research-only, customer model NOT READY**, with April outcomes sealed. Strengthening support at an arbitrary lower threshold cannot be silently labeled improved coverage: thresholds and any future model training must be predeclared and re-evaluated chronologically, without protected holdout tuning. Neither this study nor the earlier 34-month experiments prove prospective T−6 lead-time predictions.
