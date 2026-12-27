# Travnr Pilot: Actual Results From 64 Alternative Machine-Learning Experiments

**December 21, 2026 · Research only · Not customer ready**

## Exact reproducible GitHub evidence

- Source + model CI: https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366 — **SUCCESS**, exact source code SHA `16854e8fbe90253beca52497ffd1858252aed455`.
- Aggregate-only model and source metrics artifact: https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366/artifacts/17428552401.
- Source: original April 2026 public BTS, 14,764 selected flights from STL/ORD/ATL, original 26 FAA/issued-TAF source-proxy feature values, 59,056 horizon feature records.
- Fixed chronological fit April 1–4 (8,325 flights), calibration April 5 (2,173), retrospective grade April 6–7 (4,266).
- Targets separate: cancellation (52 test events) and cancellation-or-departure-delay >=60 minutes (256 test events).
- Selection method: four algorithms (L2 logistic, class-balanced logistic, strongly regularized LightGBM, ExtraTrees) × four source choices (static, static+FAA, static+TAF, static+FAA+TAF) × T−6 and T−2 × two targets = **64 genuine model fits**.

## Summary: unexpected results are informative, not a customer-ready win

- ExtraTrees using schedule+FAA+TAF increased retrospective **material-disruption captures** at the daily top-10% reviewer budget to **47/256** at T−6, and **41/256** at T−2, versus original 26-source LightGBM **31/256** and **25/256** respectively. In both ExtraTrees studies there were 428 hypothetical reviews, meaning **381** and **387** known false reviews. Uniform random would capture ~25.7.
- For cancellation, ExtraTrees FAA+TAF scored T−2 ROC AUC **0.691** and T−6 **0.603** on only **52** positive test events, but it caught just **5** cancellations in **428** reviews at either horizon (423 known false reviews); uniform random expects ~5.2. This is not a useful cancellation queue.
- Some shallow/regularized LightGBM versions had slightly better raw Brier but poor AUC and poorer top-10% capture, illustrating why **low Brier alone is insufficient for advisor decisions**.
- **Selection on April 5 only** (lowest validation Brier) chose ExtraTrees FAA+TAF at T−2 but regularized LightGBM FAA+TAF at T−6. This was *not* selected by evaluating the already-exposed April 6–7 period. No model weights were released.
- Across 64 experiments on one short **already-examined** week, apparent winners can arise by chance and source-clock proxy gaps. Do not call these prospective performance or compare against FlightAware without actual paired evidence.

## Exact results (all 64 candidates)

AUC and average precision (AP) increase with better ranking; lower Brier is better probability calibration. Top-10% reviews are 428 total for each target/horizon. Neither a 64-fit sweep nor a two-day grade provides meaningful future generalization by itself.

| Horizon | Target | Source features | Algorithm | AUC raw | AP raw | Brier raw | Brier val-isotonic | Top-10% events | Known false reviews | Fit seconds |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 6h | material | FAA_ONLY | EXTRA_TREES | 0.5084 | 0.0671 | 0.0604 | 0.0578 | 32 | 396 | 0.489 |
| 6h | material | FAA_ONLY | LGBM_REGULARIZED | 0.4760 | 0.0553 | 0.0630 | 0.0569 | 17 | 411 | 0.038 |
| 6h | material | FAA_ONLY | LOGREG_BALANCED | 0.5255 | 0.0644 | 0.1805 | 0.0569 | 22 | 406 | 0.019 |
| 6h | material | FAA_ONLY | LOGREG_L2 | 0.5223 | 0.0635 | 0.0652 | 0.0567 | 23 | 405 | 0.021 |
| 6h | material | FAA_TAF | EXTRA_TREES | 0.5061 | 0.0709 | 0.0592 | 0.0576 | 47 | 381 | 0.790 |
| 6h | material | FAA_TAF | LGBM_REGULARIZED | 0.4809 | 0.0564 | 0.0611 | 0.0568 | 21 | 407 | 0.043 |
| 6h | material | FAA_TAF | LOGREG_BALANCED | 0.5156 | 0.0630 | 0.1777 | 0.0570 | 23 | 405 | 0.027 |
| 6h | material | FAA_TAF | LOGREG_L2 | 0.5084 | 0.0623 | 0.0649 | 0.0568 | 19 | 409 | 0.026 |
| 6h | material | STATIC | EXTRA_TREES | 0.5407 | 0.0679 | 0.0599 | 0.0568 | 24 | 404 | 0.355 |
| 6h | material | STATIC | LGBM_REGULARIZED | 0.4912 | 0.0579 | 0.0594 | 0.0567 | 21 | 407 | 0.020 |
| 6h | material | STATIC | LOGREG_BALANCED | 0.4960 | 0.0609 | 0.2573 | 0.0581 | 28 | 400 | 0.005 |
| 6h | material | STATIC | LOGREG_L2 | 0.4937 | 0.0597 | 0.0984 | 0.0616 | 23 | 405 | 0.005 |
| 6h | material | TAF_ONLY | EXTRA_TREES | 0.4994 | 0.0613 | 0.0864 | 0.0571 | 21 | 407 | 0.609 |
| 6h | material | TAF_ONLY | LGBM_REGULARIZED | 0.4825 | 0.0565 | 0.0591 | 0.0567 | 19 | 409 | 0.026 |
| 6h | material | TAF_ONLY | LOGREG_BALANCED | 0.4953 | 0.0610 | 0.2056 | 0.0570 | 26 | 402 | 0.008 |
| 6h | material | TAF_ONLY | LOGREG_L2 | 0.4907 | 0.0597 | 0.0776 | 0.0575 | 22 | 406 | 0.008 |
| 6h | cancel | FAA_ONLY | EXTRA_TREES | 0.2692 | 0.0121 | 0.0124 | 0.0124 | 5 | 423 | 0.550 |
| 6h | cancel | FAA_ONLY | LGBM_REGULARIZED | 0.2811 | 0.0105 | 0.0121 | 0.0122 | 0 | 428 | 0.036 |
| 6h | cancel | FAA_ONLY | LOGREG_BALANCED | 0.3333 | 0.0085 | 0.0771 | 0.0122 | 2 | 426 | 0.020 |
| 6h | cancel | FAA_ONLY | LOGREG_L2 | 0.2964 | 0.0080 | 0.0125 | 0.0122 | 0 | 428 | 0.015 |
| 6h | cancel | FAA_TAF | EXTRA_TREES | 0.6033 | 0.0182 | 0.0124 | 0.0122 | 5 | 423 | 0.835 |
| 6h | cancel | FAA_TAF | LGBM_REGULARIZED | 0.2869 | 0.0107 | 0.0121 | 0.0122 | 0 | 428 | 0.042 |
| 6h | cancel | FAA_TAF | LOGREG_BALANCED | 0.4946 | 0.0113 | 0.0744 | 0.0122 | 3 | 425 | 0.024 |
| 6h | cancel | FAA_TAF | LOGREG_L2 | 0.3677 | 0.0089 | 0.0124 | 0.0122 | 0 | 428 | 0.025 |
| 6h | cancel | STATIC | EXTRA_TREES | 0.2724 | 0.0091 | 0.0127 | 0.0125 | 4 | 424 | 0.297 |
| 6h | cancel | STATIC | LGBM_REGULARIZED | 0.2609 | 0.0102 | 0.0122 | 0.0122 | 1 | 427 | 0.020 |
| 6h | cancel | STATIC | LOGREG_BALANCED | 0.2420 | 0.0075 | 0.2379 | 0.0122 | 1 | 427 | 0.005 |
| 6h | cancel | STATIC | LOGREG_L2 | 0.2269 | 0.0074 | 0.0292 | 0.0122 | 0 | 428 | 0.005 |
| 6h | cancel | TAF_ONLY | EXTRA_TREES | 0.3754 | 0.0110 | 0.0207 | 0.0287 | 6 | 422 | 0.467 |
| 6h | cancel | TAF_ONLY | LGBM_REGULARIZED | 0.2853 | 0.0087 | 0.0122 | 0.0125 | 2 | 426 | 0.025 |
| 6h | cancel | TAF_ONLY | LOGREG_BALANCED | 0.3401 | 0.0088 | 0.1445 | 0.0122 | 2 | 426 | 0.009 |
| 6h | cancel | TAF_ONLY | LOGREG_L2 | 0.2758 | 0.0079 | 0.0174 | 0.0122 | 0 | 428 | 0.007 |
| 2h | material | FAA_ONLY | EXTRA_TREES | 0.5009 | 0.0668 | 0.0596 | 0.0570 | 37 | 391 | 0.639 |
| 2h | material | FAA_ONLY | LGBM_REGULARIZED | 0.4951 | 0.0590 | 0.0588 | 0.0571 | 19 | 409 | 0.037 |
| 2h | material | FAA_ONLY | LOGREG_BALANCED | 0.5296 | 0.0655 | 0.1320 | 0.0573 | 23 | 405 | 0.020 |
| 2h | material | FAA_ONLY | LOGREG_L2 | 0.5274 | 0.0649 | 0.0592 | 0.0572 | 25 | 403 | 0.019 |
| 2h | material | FAA_TAF | EXTRA_TREES | 0.5232 | 0.0685 | 0.0590 | 0.0572 | 41 | 387 | 0.935 |
| 2h | material | FAA_TAF | LGBM_REGULARIZED | 0.4914 | 0.0584 | 0.0584 | 0.0569 | 24 | 404 | 0.043 |
| 2h | material | FAA_TAF | LOGREG_BALANCED | 0.5311 | 0.0653 | 0.1239 | 0.0575 | 27 | 401 | 0.028 |
| 2h | material | FAA_TAF | LOGREG_L2 | 0.5296 | 0.0646 | 0.0587 | 0.0572 | 27 | 401 | 0.022 |
| 2h | material | STATIC | EXTRA_TREES | 0.5407 | 0.0679 | 0.0599 | 0.0568 | 24 | 404 | 0.315 |
| 2h | material | STATIC | LGBM_REGULARIZED | 0.4912 | 0.0579 | 0.0594 | 0.0567 | 21 | 407 | 0.018 |
| 2h | material | STATIC | LOGREG_BALANCED | 0.4960 | 0.0609 | 0.2573 | 0.0581 | 28 | 400 | 0.005 |
| 2h | material | STATIC | LOGREG_L2 | 0.4937 | 0.0597 | 0.0984 | 0.0616 | 23 | 405 | 0.005 |
| 2h | material | TAF_ONLY | EXTRA_TREES | 0.5081 | 0.0615 | 0.0768 | 0.0570 | 21 | 407 | 0.587 |
| 2h | material | TAF_ONLY | LGBM_REGULARIZED | 0.4830 | 0.0578 | 0.0649 | 0.0568 | 20 | 408 | 0.030 |
| 2h | material | TAF_ONLY | LOGREG_BALANCED | 0.5020 | 0.0612 | 0.2259 | 0.0569 | 25 | 403 | 0.008 |
| 2h | material | TAF_ONLY | LOGREG_L2 | 0.4969 | 0.0598 | 0.0870 | 0.0573 | 26 | 402 | 0.008 |
| 2h | cancel | FAA_ONLY | EXTRA_TREES | 0.3551 | 0.0122 | 0.0124 | 0.0124 | 5 | 423 | 0.540 |
| 2h | cancel | FAA_ONLY | LGBM_REGULARIZED | 0.3485 | 0.0099 | 0.0121 | 0.0123 | 2 | 426 | 0.041 |
| 2h | cancel | FAA_ONLY | LOGREG_BALANCED | 0.3185 | 0.0084 | 0.0382 | 0.0122 | 2 | 426 | 0.019 |
| 2h | cancel | FAA_ONLY | LOGREG_L2 | 0.3119 | 0.0081 | 0.0122 | 0.0122 | 0 | 428 | 0.015 |
| 2h | cancel | FAA_TAF | EXTRA_TREES | 0.6910 | 0.0232 | 0.0122 | 0.0121 | 5 | 423 | 0.833 |
| 2h | cancel | FAA_TAF | LGBM_REGULARIZED | 0.3061 | 0.0095 | 0.0121 | 0.0125 | 2 | 426 | 0.039 |
| 2h | cancel | FAA_TAF | LOGREG_BALANCED | 0.5640 | 0.0140 | 0.0318 | 0.0122 | 2 | 426 | 0.025 |
| 2h | cancel | FAA_TAF | LOGREG_L2 | 0.4719 | 0.0107 | 0.0121 | 0.0122 | 0 | 428 | 0.019 |
| 2h | cancel | STATIC | EXTRA_TREES | 0.2724 | 0.0091 | 0.0127 | 0.0125 | 4 | 424 | 0.285 |
| 2h | cancel | STATIC | LGBM_REGULARIZED | 0.2609 | 0.0102 | 0.0122 | 0.0122 | 1 | 427 | 0.019 |
| 2h | cancel | STATIC | LOGREG_BALANCED | 0.2420 | 0.0075 | 0.2379 | 0.0122 | 1 | 427 | 0.005 |
| 2h | cancel | STATIC | LOGREG_L2 | 0.2269 | 0.0074 | 0.0292 | 0.0122 | 0 | 428 | 0.004 |
| 2h | cancel | TAF_ONLY | EXTRA_TREES | 0.3523 | 0.0090 | 0.0216 | 0.0122 | 2 | 426 | 0.486 |
| 2h | cancel | TAF_ONLY | LGBM_REGULARIZED | 0.2597 | 0.0102 | 0.0123 | 0.0124 | 1 | 427 | 0.025 |
| 2h | cancel | TAF_ONLY | LOGREG_BALANCED | 0.3540 | 0.0089 | 0.1689 | 0.0122 | 1 | 427 | 0.009 |
| 2h | cancel | TAF_ONLY | LOGREG_L2 | 0.2982 | 0.0081 | 0.0216 | 0.0122 | 0 | 428 | 0.007 |

## Validation-only selections and what they actually did on the already-exposed grade

| Horizon | Target | Apr 5 validation pick | Apr 6–7 raw AUC | Apr 6–7 raw Brier | Caught / 428 | False reviews |
|---|---|---|---:|---:|---:|---:|
| 6h | material | LGBM_REGULARIZED + FAA_TAF | 0.4809 | 0.0611 | 21 | 407 |
| 6h | cancel | LGBM_REGULARIZED + FAA_TAF | 0.2869 | 0.0121 | 0 | 428 |
| 2h | material | EXTRA_TREES + FAA_TAF | 0.5232 | 0.0590 | 41 | 387 |
| 2h | cancel | EXTRA_TREES + FAA_TAF | 0.6910 | 0.0122 | 5 | 423 |

## Why these fitted models train quickly

The fit contains 8,325 training flight rows per horizon/target, far less than the overall Travnr multiseason BTS population. The 64 models are bounded small CPU-only fits, using simplified 26-source feature inputs. Their times should not be confused with the original teammates’ 163-input, multi-million-flight model training. Data acquisition/joins dominate total workflow time.

## What needs more work

1. **Larger and independently dated historical fit.** An 8,325-row four-day fit is not sufficient to establish generalizable airline disruption patterns. A separate 21-month matched seasonal experiment has been implemented on the pilot branch; its own CI must verify outcomes before comparison.
2. **Fewer false reviews.** 47/428 material flags were true events in the most promising T−6 retrospective result, but 381 were not material disruptions. We should benchmark workload against actual agency needs and improve signal/precision.
3. **Better source timing/coverage.** FAA source timestamps and TAF forecast issue-time fields are research proxies; original receiver timing and final BTS airline schedule version are not verified.
4. **True independent evaluation.** April 6–7 are already exposed; repeated studies here create model-selection bias. No new candidate should be promoted from these data.
5. **Partner operational evidence.** Real TravelPlex consent/data, GDS/waiver/ticket constraints, fee and seat verification and advisor shadow metrics remain separate.

## Source and privacy

Original outcome/FAA/TAF rows and fitted model weights were kept private in the ephemeral GitHub runner. The published artifact contains only aggregate classification scores, anonymized class counts, original SHA fingerprints and limited categorical feature-name explanations. No user itineraries, customer mail, paid data provider or production booking were involved.