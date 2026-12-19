# Prediction-first feature contract and model experiments (2026-12-18)

Goal: learn a materially more informative predeparture disruption predictor, not collect the most columns indiscriminately. Data science separates raw source columns, labels, keys, schedule features, historical aggregates, genuinely time-qualified live features and forbidden hindsight. BTS official field definitions: https://transtats.bts.gov/Fields.asp?gnoyr_VQ=FGJ ; reporting regulation: https://www.law.cornell.edu/cfr/text/14/234.4 . Final published schedule is not an archived T-6 snapshot.

| Category | Fields / derived signals | Treatment |
|---|---|---|
| Existing baseline | reporting carrier, origin/dest, route, month, weekday, local hour, hour bin, distance bin | retain as controlled comparator |
| Rich schedule | CRSDepTime exact minute, CRSArrTime exact minute, CRSElapsedTime, Distance, DOT_ID_Reporting_Airline, OriginAirportID/DestAirportID, city market IDs, origin/dest state, reporting flight number | strict typed allowlist, missing explicit, schedule proxy only |
| Interactions | carrier+route, carrier+service, origin+departure hour, dest+arrival hour | candidate, evaluated with ablation |
| Other known schedule metadata | calendar year/quarter/day, airport seq IDs, WAC, city, time blocks | inventory first; redundant or time/identity risks; derive useful values without duplicate categorical columns |
| Historical rates | 2024 sampled route, airline, airport, carrier-route, origin-hour and carrier-service count/smoothed 15-min disruption and material-event rates | frozen reference, assumed >=120 day release lag, train May–Dec 2025 and compare Apr–Jun 2026; matched no-history model |
| Scheduled congestion | full scheduled departure/arrival counts in hour windows, carrier bank, airport/route density | next; final schedule aggregate only until prospective schedule snapshot, distinguish from actual congestion |
| Weather | TAF valid wind, visibility, ceiling/category, gust, phenomena, METAR prior cutoff, destination arrival forecast | source test returned zero matches; investigate explicit interval semantics; no feature until valid join and measured coverage |
| Rotation/aircraft | verified as-of tail assignment, prior leg, turnaround and delay propagation, aircraft type | unavailable in pilot; final BTS tail excluded; no inferred live assignment |
| Airport/context | timezones, holiday/travel season, airport characteristics, FAA NAS restrictions/ground stops with archived issue time | planned source qualification, no actual future restriction or revised schedule |
| Label only | Cancelled, DepDelay/DepDel15, ArrDelay, Diverted, cancellation cause, actual elapsed, wheels-off/on, taxi, actual departure/arrival, delay causes, final tail | segregate; not predictors |
| Unrecognized columns | anything else | quarantine; inspect official definition and availability before approval |

The shared loader now retains the observed full header for all 34 files, per-column classification, and nonblank counts for the first 1,000 structurally valid records per **development** month only. This is a prefix audit, not population missingness or a random sample. No outcome summaries on protected months. The 12 rich fields are captured only for selected development rows, no raw rows exported. Report exact sampled train/compare missingness. Keep original feature tokens intact for model parity. 2400 is not coerced into same-day midnight; midnight conventions and TZ qualification remain open.

## Models and tests
1. Original logistic and hist gradient boosting remain baselines. Compare CatBoost (categorical boosting) and LightGBM (efficient gradient-boosted trees) on identical base vs rich fields, same 2024–25 fit and Apr–Jun comparison. Jan–Mar is reserved for calibration; this pass is raw, no probability-calibration claim. CatBoost category statistics fit only on train rows; LightGBM categories from fit vocabulary. No actual outcome fields in features.
2. Direct material outcome classifier: cancelled OR reported operated delay >=60 minutes, unknown excluded explicitly. Compare equal daily review budgets on same eligible rows, not accuracy alone. Distinguish from separate conditional severity.
3. Frozen history ablation: use 2024 outcome reference, fit May–Dec 2025 with/without rates on same rows. Buffer is conservative assumption not actual release receipts. If no gain, keep simpler model. Evaluate chronology, per-month and subgroup errors, calibration, rare event AP/recall, uncertainty before promotion.
4. Later: compare matched weather additions, train-only congestion proxies, calibrated severe/cancel, quantile regression and final untouched evaluation. Deep neural nets or graph models only if incremental inputs and learning curves justify complexity. No auto promotion, no customer use. Evaluate larger samples if evidence and runner resource budget support it.

Code: server/ml/rich-features.mjs, scripts/prepare-challenger.mjs, scripts/compare_rich_models.py, research-challengers.yml. Existing one-million sample reused conceptually, new run rescans verified public archives. Only compact evidence uploaded. Track actual results before claiming improvements.

## Actual candidate scoring
`npm run candidate:example` verifies the previously trained sparse logistic challenger independently of the demo, using pinned bytes and support thresholds. This is not the new richer-model run. Do not compare its single example score to actual outcomes or silently switch the demo.

## Actual 34-month feature census and CatBoost/LightGBM results
[Completed run 50433523105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105) includes observed CSV header classifications for each month and bounded development prefix completeness. The richer schedule input did **not** beat CatBoost base Brier/AP; LightGBM with richer inputs performed worse than base. Earlier-year frozen historical route/airport/airline features modestly improved a matched CatBoost experiment. See [real metrics](../reports/BTS_2024_2026_RICH_FEATURES.md). Increasing column count is not a goal. Next experimental family is [prior aircraft/leg delay propagation](TAIL_CHAIN_RESEARCH.md), which uses the final reported tail ONLY for retrospective coverage/association; a future true T−6 predictor requires genuinely as-of assigned tail receipts and previous-leg evidence. Do not pass last reported Tail_Number, actual ArrDelay or final status as predictors to any historical T-minus model.
