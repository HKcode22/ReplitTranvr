# Actual three-family BTS model engineering — bounded official data

## What is newly executable
The existing pilot had a historical composite logistic reference served at /, CatBoost/LightGBM one-million-row comparisons, and separate cancellation/HGB operated-delay experiments without portable weights. The new server/ml/family-training.mjs fits six explicit schedule-only logistic heads on the SAME actual sampled cleaned BTS training cohort:

- P(cancellation).
- Conditional on operated flight, P(reported gate-departure delay >=15, >=30, >=60, >=120 minutes).
- Direct P(cancellation OR reported operated gate-departure delay >=60 minutes).

Exactly three outcome families, with four operated-severity thresholds. Cancellations never enter operated-delay fits as zero-minute examples. Missing cancellation or operated delay never becomes an invented negative. All features come from the existing locked normalizeFlight schedule-only token contract. It does NOT add data providers, a database, a trained AI service, a customer token, forecasts, or a live T−6 inference endpoint.

## Actual official-data bounded run
The initial workflow .github/workflows/pilot-family-training.yml downloaded only Jan–Apr 2024 official BTS monthly archives with SHA cataloging, fitted on Jan–Feb, compared March as development evidence, and sealed all April outcomes. The first real fit completed in run 50467857323, with a scientifically negative result. The follow-up workflow instead fits on January, applies an intercept-only calibration on independent February and compares March; April stays sealed. This smaller genuine experiment can execute without waiting for a new 34-month/9GB run. It keeps the entire cleaned source CSV on the disposable GitHub runner and uploads only fitted schedule-only weights, research metrics, source SHA/row counts and a concise summary for 30 days.

Every trained head compares Brier/log-loss to a train-only constant prevalence baseline. Material risk also uses a predeclared 10% per-day review capacity; no threshold selected after looking at March. Scores disclose support, compare a direct material estimate with cancellation+conditional-severity composition, and monotone-project nested operated thresholds. Differences between the direct and composed estimates are exposed rather than hidden.

These are NEW research weights, not automatically served on the demo or promoted for customers. April is protected, and a train/test pass does not prove airline-source timestamps or improved T−6 prediction quality. This four-month model cannot be compared naively to the previously trained 34-month models on different dates and sample populations.

### Local invocation if the four official CSVs already exist
Run from pilot root with files previously downloaded and enough disk space:

    node scripts/train-family-research.mjs --out pilot-artifacts/family-research \
      --sample 0.25 --max-rows 120000 --train-through 2024-02-29 \
      --validation-through 2024-03-31 \
      pilot-data/bts_2024_01.csv pilot-data/bts_2024_02.csv \
      pilot-data/bts_2024_03.csv pilot-data/bts_2024_04.csv

No package installation, API key, private mailbox or production DB is required. The GitHub workflow already handles source acquisition and run artifacts; run it instead if local storage is restricted.

## Release blockers
A future customer trial still needs original pre-issue T−24/T−6/T−90 source receipts, operating flight identity, authorized data rights, verified same-leg physical departure outcomes, independent unexposed evaluation and calibrated behavior under actual advisor review costs. models/REGISTRY.json and the website's verified historical reference remain unchanged. This new experiment must NOT be mislabeled a live prediction.

## Exact initial CI repair and source experiment receipts
- Schedule-only training fixture initially failed in [50467578201](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467578201) because the unknown-route test used inconsistent origin/destination; repaired and [50467626055](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467626055) passed.
- Node offline scored-model fixture initially expected an unsupported route to throw rather than correctly abstain; [50467750398](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467750398) showed that failure, corrected with [50467788668](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467788668) PASS.
- [Real official 2024 Jan-Apr bounded training CI 50467857323](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467857323) is running on the separate GitHub runner; no numerical training result is yet attributed to it in this checkpoint.

## REAL first experiment outcome: no model promotion
[Actual 2024 four-month run **50467857323**](https://github.com/HKcode22/ReplitTranvr/actions/runs/50467857323) PASSED source acquisition, Node six-head training, SHA-matched offline scorer and artifact upload. However **every one of the six development Brier scores underperformed its train-only constant risk benchmark**: cancellation .014054 vs .008590; direct material .077739 vs .072061. At fixed 10%-per-day review, 389 of 2,492 material events were captured (15.61%) while 2,818 reviews were false flags. No customer alert should use these new weights. The complete dated negative-results record is [BTS_2024_FAMILY_MODEL_FIRST_RUN.md](../reports/BTS_2024_FAMILY_MODEL_FIRST_RUN.md). The January fit/February calibration/March comparison follow-up run 50468181401 uses an independent calibration month; it must NOT be declared successful until its empirical data are checked.

## Completed second actual source-backed fit with independent calibration
[GitHub real training #50468181401](https://github.com/HKcode22/ReplitTranvr/actions/runs/50468181401) **PASSED**, with January fit, February-only intercept calibration, March comparison and April SEALED. Only cancellation and operated>=15 improved Brier over train-only constant, while all other 4 heads were worse, and material recall was 275/2492 (~11%) at ~10% daily review. Real trained weights/manifest and synthetic Node scoring artifact [17301319409](https://github.com/HKcode22/ReplitTranvr/actions/runs/50468181401/artifacts/17301319409); [complete durable numeric report](../reports/BTS_2024_FAMILY_CALIBRATION.md). These data do NOT justify customer alerts, replacing the served baseline, claiming FlightAware superiority, or releasing a T−6 model. No new secrets or providers.

## No auto-promotion after a green workflow
`familyResearchAdmission(report)` verifies all six target denominators, research report schema, **April SEALED** status, and matched March Brier vs the strictly prior-period constant baseline. It emits `RESEARCH_MODEL_FAILS_BASELINE_GATE` if even one head is worse; even if all pass, `automaticPromotionAllowed=false` and `customerReady=false` until genuinely independent prospective evidence exists. [Offline CI 50468572749](https://github.com/HKcode22/ReplitTranvr/actions/runs/50468572749) passed real module regressions and missing-report/holdout rejection. This guard is independent of paid services and creates no new scheduler, database or token.

## New Schedule-first family-source experimental cohort (Dec 19)
The original four-month experiment filters records by known 15-minute composite event outcome before sampling. That is not a valid universal denominator for cancellation, operated severity, or 60-minute material risk. The new `--source-selection SCHEDULE_ONLY_ALL_OUTCOMES` explicitly samples valid scheduled flight identities **before** inspecting cancellation/delay outcome availability, including unknown-label rows. Each family then independently excludes unknown or ineligible labels only inside the train/development partition; April labels stay SEALED. Every repeated sampled flight identity is quarantined without inspecting outcome differences, including matching copies. This can lose valid flights and does not resolve unseen duplicates outside the reservoir; full-population identity reconciliation remains open. The legacy frozen composite experiment remains independently reproducible by default. Real empirical population and metrics must be checked from the new actual-source CI; no promotion permitted. See `.github/workflows/pilot-family-coverage.yml`.

## Completed empirical schedule-first cohort and ML uncertainty
[Exact-head source-backed CI 50475016369](https://github.com/HKcode22/ReplitTranvr/actions/runs/50475016369) passed. The new 120,000-row outcome-blind sample yields **the same empirical rows and scores** as the previous composite-selected 2024 cohort; its contribution is correct eligibility semantics and independent cancellation/operated denominators, not a measured accuracy increase. Paired day-block bootstrap for direct material vs January constant spans **[-0.001149, 0.002055]**; risk-ranking acceptance remains open. Six per-head train-only support maps and fitted research score are now exercised on real data. See full [source-backed scientific report](../reports/BTS_2024_SCHEDULE_FIRST_FAMILY.md).

## Fitted model/report/summary pair integrity (December 19)

The standalone offline `scripts/score-family-research.mjs` research CLI now requires four files, in order: `family-models.json`, `pilot-artifacts-family-summary.json`, an **anonymous schedule-only JSON**, and `family-report.json`. Both model and report SHA-256 bytes must match the corresponding hashes in the training summary. Cohort counts, calendar cutoffs, model feature variant, data SHA inventory, source-row audit, six binary-head denominators, per-head metrics, trained weights, and the training-only operated-quantile audit must also agree. A forged/tampered or absent report refuses scoring instead of silently allowing one matching model SHA and unrelated metrics to imply scientific provenance.

Example (with actual GitHub artifact or bounded local output already present):

    node scripts/score-family-research.mjs \\
      pilot-artifacts/family-research/family-models.json \\
      pilot-artifacts-family-summary.json \\
      examples/family-flight-synthetic.json \\
      pilot-artifacts/family-research/family-report.json

This only confirms internal consistency of **local training artifact bytes**. The SHA is not an independent source signature, proof that a provider made a timestamped snapshot, approved model weights, evidence of beneficial advisor action, or a release authorization. Do not use these development-only weights to issue real traveler alerts. The automatic source-backed workflow is separately adjusted to provide the report argument before declaring its scorer integration verified.

## Exact genuine December 19 source-backed readback and interpretation

The bounded [official source-backed 50489924170](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170) **PASSED** at `55d72c550a4b8899f5ce5795ebafd08cbeb3113b`. It trained six genuine research logistic heads on a 120k schedule-first sample from 2,240,444 original official BTS Jan–Apr 2024 rows, and evaluated training-only operated quantile reference. The model SHA is `a5dccab1336799d64dbdf26413835a8b93dc69c428fca33ce59171fa56ed215e` and report SHA `f926012bc358a5bb687f6045d6f9d16990db1613e42ebc6f99f57d1add44e672` ([download archive](https://github.com/HKcode22/ReplitTranvr/actions/runs/50489924170/artifacts/17309928804)). However material Brier **.074250 versus .073544 constant (worse)** and 10%-daily review caught only 258 of 2492 material events (10.35%). Actual 3-quantile conditional train-only nearest-rank references did not fit quantile-regression weights. **This is negative scientific acceptance evidence, not product readiness.** [Permanent in-Git numeric report](../reports/BTS_2024_FAMILY_DEC19_SCHEDULE_QUANTILES.md).

## Reproducible fitted quantile regression scoring (research-only)

The historical `family-models.json` output now optionally includes three genuinely trained q10/q50/q90 pinball-SGD conditional operated-departure regression weights. The existing **four-artifact SHA-verified offline scorer** `node scripts/score-family-research.mjs family-models.json pilot-artifacts-family-summary.json examples/family-flight-synthetic.json family-report.json` reads the fitted conditional quantile challenger only when its model and report match the identical train/development operated population and remain unpromoted. Unsupported schedules must **ABSTAIN** without emitting new experimental quantile estimates. Older model/report bundles that predate the challenger remain readable but cannot claim the new model. On supported anonymous schedules the output contains `operatedQuantileResearch` with explicitly `conditionalOnOperation:true`, `asOfTMinusQualified:false`, `customerReady:false`. Nothing in the registered public demo or operational alert path is changed. A local matching SHA is not an airline signed snapshot and does not authorize a T−6 estimate.


### Selected-identity source audit

In schedule-only family mode, a bounded set of reservoir identities is rescanned against all valid schedule rows in the supplied source files, using schedule identity fields only. Repeated selected identities are quarantined regardless of outcomes, including repeats outside the reservoir; a SHA-256 check fails if source bytes changed. Counts cover selected identities, not the full population. This extra pass is not full-population deduplication or unbiased unique-flight sampling; it can exclude valid flights, changes cohorts, and requires matched reruns before comparing metrics. Legacy composite mode remains sampled-only. Prospective availability and source rights are not established.


## Frozen calibration replay (offline research only)
The four-file scorer now reads each head's frozen February shrinkage metadata from the SHA-bound report, checks its training prevalence, date, grid selection, matched audit and non-promotion flags, then emits a separate `frozenCalibrationResearch` result on supported development-date schedules. The original model scores remain unchanged; the independent shrunk probabilities and monotone-projected composition are distinct. No postprocessor is selected for customers, and the projection is not independently validated. Unsupported schedules abstain; archived reports without a shrinkage experiment return null. Dates outside the declared development interval, including protected and future dates, are rejected by this research CLI. The registered anonymous demo is unchanged. Exact-head test and source-backed replay verification are pending.


## Material-only support and decision-curve sensitivity
The six-head trainer now independently audits direct material support, separately labeled carrier/route train-only fallback, and residual abstention. Fixed 5/10/20/30% probability thresholds compare raw and frozen calibration, hybrid reference fallback, matched smoothed rates, review-all and review-none on all scheduled rows. Net benefit is hypothetical true-positive equivalents under threshold odds, bounded for unknown outcomes; not customer savings or a selected action policy. This does not weaken six-head scoring or alter fitted weights. Exact-head real results pending.
