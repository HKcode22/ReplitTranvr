# Travnr pilot — authentic BTS schedule-first family research and paired uncertainty

**2026-12-19 — actual GitHub Actions source-backed SUCCESS [50475016369](https://github.com/HKcode22/ReplitTranvr/actions/runs/50475016369)** at exact implementation commit `e7df6321e988674e018f30d589c03c1f16b323b4`. This run downloaded exactly four official BTS 2024 monthly files, fitted six real schedule-only research heads, evaluated matching Jan-trained constant/smoothed-rate benchmarks, verified actual family-qualified training support, scored a synthetic anonymous schedule with the resulting weights and preserved an unevaluated April holdout. [Artifact ZIP (run-specific)](https://github.com/HKcode22/ReplitTranvr/actions/runs/50475016369/artifacts/17304677991). All values below were read from its actual `family-report.json` (not guessed or reconstructed).

## Actual source counts and chronology

- Four official BTS source months January–April 2024: **2,240,444 rows parsed**, one structurally excluded, **2,240,443 valid schedule+reporting flight identities** before sampling.
- Stage 1 reservoir selection: **outcome-blind** `SCHEDULE_ONLY_ALL_OUTCOMES`; 559,545 selected before reservoir cap, **120,000 sampled**, zero sampled identity conflicts or duplicates in this run. Any null target remains null until that family's explicit label qualification, not converted to zero.
- Jan fit: 29,428 selected schedules. February intercept-only calibration: 27,654. March development: 31,917. **April: 31,001 SEALED rows; no evaluation of its outcomes.**
- Label-qualified cancellation and direct-material heads: Jan **29,428**, March **31,917**. Each of four operated-delay heads: Jan **28,333**, March **31,647** (1,095 Jan and 270 March schedule rows excluded per operated family; no zero-minute imputation for cancellation). Excluded February operated rows: 200.
- The old composite-filtered benchmark on these four files yielded the **same 120,000 records and identical scores**, so this run does **not** demonstrate an empirical model lift from sampling-mode correction. It establishes a safer, target-independent source-population contract and denominator audit for future partially labeled data.

## Matched March development Brier scores and paired date-block intervals

Lower Brier is better. The **difference** is `logistic Brier – January-only constant Brier`; negative point estimate means lower loss for logistic. Intervals are deterministic 320-replicate **paired BTS service-date clustered** bootstrap intervals across 31 March dates, using the same eligible flight rows. They describe this retrospective development sample only, not model generalization or accepted alerts.

| Head | Calibrated logistic Brier | Jan constant Brier | Jan-only smoothed route Brier | Logistic – Jan constant, 95% descriptive date-block interval |
| --- | ---: | ---: | ---: | --- |
| Cancellation | **0.008567** | 0.009214 | 0.010138 | **[-0.000869, -0.000412]** |
| Operated >=15 min | **0.161260** | 0.164222 | 0.161736 | **[-0.005116, -0.000795]** |
| Operated >=30 min | 0.116212 | 0.116192 | **0.115263** | [-0.001345, 0.001490] |
| Operated >=60 min | 0.065758 | 0.065460 | **0.065245** | [-0.000269, 0.000978] |
| Operated >=120 min | 0.025710 | **0.025538** | 0.025538 | **[0.000014, 0.000335]** |
| Material: cancel OR operated delay >=60 | 0.073985 | **0.073547** | 0.074474 | [-0.001149, 0.002055] |

The first two logit heads outperform the Jan-only constant on March Brier; the severe >=120 model has a *positive* paired difference interval versus constant (worse loss), while direct material and other serious thresholds have intervals that cross zero. Cancellation AUC is still **0.4609** (subchance ranking) despite its better Brier; probabilities and operational decision ranking are different.

The logistic–smoothed paired interval also crosses zero for operated >=15/30/60 and material. **Do not claim robust smoothed superiority solely from a point estimate.** The 10%-of-flights per-service-date material review captures **275 of 2,492** material events in 3,207 reviews, a mere **1.099× uniform random review expectation**. See [bounded review-budget report](BTS_2024_FIXED_REVIEW_BUDGET.md).

## Genuine backend safeguards verified

The real CI job verified six **separate observed-label training-support catalogs** rather than trusting the global schedule count. A flight with ample schedule observations but insufficient training labels for even one required family now **abstains**. Earlier family artifacts without this catalog are still labeled unverified for head-specific support. No future/cancel/delay/aircraft outcome enters input tokens. The fitted research scorer accepts only pinned SHA-matched local artifacts plus seven anonymous schedule fields; the real-run synthetic score was completed without customer readiness or live forecast claims.

**Admissibility remains `RESEARCH_MODEL_FAILS_BASELINE_GATE`; no promotion.** BTS schedules are final retrospective publications, not independently timed T−24/T−6/T−90 observations; no authenticated source-issued receipts, policy/waiver verification, prospective gate-out, airline status partnership, or live TravelPlex review outcome exists. The registered public demo historical model remains unchanged.

Next useful ML work: matched stronger candidate comparison on the same fully audited family denominators (e.g., existing CatBoost research) and a strictly future external validation cohort; separately obtain permitted genuinely issued-as-of observations before declaring operational T-minus accuracy. **Do not unseal April repeatedly to optimize March performance.**
