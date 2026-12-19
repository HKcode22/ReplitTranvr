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
