# Learn Travnr from the beginning — a junior data engineer's code walkthrough

Start with the interactive [Replit setup](REPLIT_TEAM_SETUP.md). Read the actual [34-month research report](../reports/BTS_2024_2026_MULTISEASON.md), [source inventory](../reports/BTS_2024_2026_SOURCE_INVENTORY.csv) and [engineering handbook](PILOT_ENGINEERING_HANDBOOK.md). This walkthrough explains the exact pipeline, not a claim that the experimental model can predict live flights.

## Lesson 1 — Data, row, column, label and feature
A CSV is a text table. Each BTS source row is a reported scheduled domestic flight operation or cancellation, not a passenger or an aircraft tracking ping. A column is a measured or reported attribute. For example (invented for learning only):
| FlightDate | Reporting_Airline | Origin | Dest | CRSDepTime | Distance | Cancelled | DepDelay | DepDel15 |
|---|---|---|---|---:|---:|---:|---:|---:|
| 2025-06-01 | AA | STL | BOS | 0615 | 1031 | 0 | 22 | 1 |
| 2025-06-02 | AA | STL | BOS | 0615 | 1031 | 0 | -4 | 0 |

A feature is an allowed input to the model (carrier, date, airport, scheduled time, etc.). A label is the answer known afterward. Here y=1 for reported cancellation OR departure at least 15 minutes late. First example is 1, second is 0. For cancellation, we must not pretend continuous delay is zero. For missing/contradictory labels, keep unknown and count exclusions.

A historical dataset contains BOTH preflight-like fields and postflight outcomes. A model must not be given the latter as predictors. Final BTS schedule and tail assignment are not independently archived as-of snapshots either. This is why we call the initial model a static retrospective benchmark.

## Lesson 2 — Where 34 CSVs actually came from
Open [download_bts.py](../scripts/download_bts.py). In the source:
- BASE and PREFIX specify the official BTS ZIP directory and name.
- months_inclusive("2024-01","2026-10") yields 34 (year, month) pairs, crossing year boundaries.
- fetch(year, month, out) constructs one URL at a time, e.g. https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_10.zip .
- urllib.request.urlopen sends an HTTPS request and reads bounded compressed bytes into memory; zipfile.ZipFile opens those bytes, checks archive layout/CRC, and opens its one CSV member.
- shutil.copyfileobj writes the decompressed bytes into pilot-data/bts_2026_10.csv.part. Atomic rename finalizes the file. The same happens for all months. sha_file() computes a digest, the source manifest records URL, original ZIP hash, extracted CSV hash and size; verified cache allows resume.
- These are Python standard-library operations, not machine learning. The workflow's YAML simply calls this real program.

Open [.github/workflows/train-multiseason.yml](../.github/workflows/train-multiseason.yml). On GitHub, a hosted runner clones the repository. It executes the Python downloader in its working directory, then the Node training script. The CI workspace was /home/runner/work/ReplitTranvr/ReplitTranvr/. The CSVs existed on that remote computer during the job. Raw CSVs are ignored by Git and not uploaded. After cleanup we have source hashes, row counts and the exact model artifact, not that runner disk. The 9.05 GB is extracted CSV size; the 59 KB compressed artifact is NOT the source dataset.

Read-only commands in the pilot checkout:
    
    git branch --show-current
    cat scripts/download_bts.py
    python3 scripts/download_bts.py --start 2024-01 --end 2026-10 --list-months
    npm run inspect

To see a real CSV locally, obtain ONE month in a separate folder:

    python3 scripts/download_bts.py --year 2026 --months 10 --out pilot-data
    python3 scripts/inspect_csv.py pilot-data/bts_2026_10.csv --rows 5

The second command prints a limited selection of columns, never all 9 GB. File downloads use disk; this writes to Replit/local files, not DATABASE_URL. Do not commit them.

## Lesson 3 — Cleaning and data quality (the difficult part)
[model.mjs](../server/ml/model.mjs), functions csvFields(), normalizeFlight(), loadPublicCsv():
1. Stream line by line instead of holding 9 GB in memory. Parse quoted fields; check mandatory headers, row width and valid calendar date/airport/carrier/time. New cleaning rejects missing time instead of treating it as midnight; invalid/contradictory outcome pairs are counted rather than converted into labels.
2. Normalize known fields. Allowed feature tokens are carrier, origin, dest, route, month, weekday, departure hour, 4-hour departure bucket and distance bin. Flight number belongs to identity, not predictors. Never add actual tail, departure/arrival, cause codes or actual weather at the future departure time.
3. Construct a supervised label from reported cancellation and delay, check unknown/contradictory labels. Count input records, exclusions, unknown labels, selected and sampled identity conflicts. Current dedup happens on sampled identities, NOT every original row. Full-population dedup, codeshare/operating identity audit, source-month membership, airport-code/timezone mapping, missingness by carrier/time and representativeness are required before a robust scientific release. These are open scientific limitations, not hidden by a successful CI.
4. Reservoir sampling: a deterministic pseudo-random algorithm gives each eligible candidate an equal chance of entering a bounded sample. The completed run first accepted roughly 12%, then capped at 300,000. 20,002,715 parsed is the source denominator, not fit size. In that sample 210,674 were training, 52,778 validation, 36,548 reserved. 300k / 20m is about 1.5%.
5. Keep whole service dates together; train 2024–25, validate Jan–Jun 2026, reserve Jul–Oct 2026. The test labels are not used for evaluation or exported to challenger development. It is a time-separated holdout, not pristine across earlier development. Fresh months will be needed for final testing. Retrospective public data is not cryptographically secret; "sealed" means our code does not evaluate/use those outcomes for model selection.

Why not use all 20 million? A 300k cap was a first resource-controlled proof, not an optimal scientific sample. More may improve rare-route support, not necessarily discrimination if all rows have the same weak features. New comparison uses up to 1m uniformly sampled eligible rows, then nested training-only sizes (150k, 300k, full sampled training subset) on the SAME later validation evaluation. Only increase further if resource and learning-curve evidence justify it. Don't compare different evaluation dates as if they were a controlled experiment. For full-population learning later, use columnar Parquet/DuckDB or streaming sparse minibatches, not 20m JS objects in RAM.

## Lesson 4 — From linear regression to logistic regression
Linear regression estimates a numeric result such as delay minutes as a weighted sum. Logistic regression is a classification algorithm, despite its name. It estimates probability of a binary label. For a toy example, if intercept=-1, morning coefficient=-0.4 and route coefficient=0.8, z=-1-0.4+0.8=-0.6; sigmoid(z)=0.354. The weights are fitted from data. A probability isn't a guaranteed outcome.

[model.mjs](../server/ml/model.mjs) implements our first classifier directly in JavaScript. indexes() maps categorical feature strings using FNV32 to one of 8192 slots (with intercept at 0). probability() computes a sum and sigmoid. fit() starts weights at zero, loops over training rows for 5 epochs, compares predicted probability with actual 0/1, and adjusts each active weight using a decreasing step size and regularization. We wrote the math ourselves; no TensorFlow or GPU. Training ≈22m38s for the 34-month run including ingestion/fit/evaluation. One prediction is only a small set of additions. Hash collisions mean individual coefficients are not reliable causal explanations.

In the new experiment [compare_models.py](../scripts/compare_models.py), actual Python scikit-learn code uses DictVectorizer and LogisticRegression (sparse one-hot encoding and schedule interactions), HistGradientBoostingClassifier (nonlinear splits) and a train-only smoothed route frequency baseline. requirements-research.txt pins dependencies. No deep neural network needed. sklearn's docs: https://scikit-learn.org/stable/modules/linear_model.html and https://scikit-learn.org/stable/modules/calibration.html . The Python benchmark is a research challenger, not automatically served by the demo.

## Lesson 5 — How do we know whether patterns are the right patterns?
We define the target BEFORE fitting. A model optimizing the wrong outcome can get excellent metrics and still fail customers. Current model learns association with cancelled-or-15m-late; a customer may care more about a 60m delay, a missed connection, or a waiver window. A high AUC doesn't solve that.
- AUC ranks positives above negatives; AP measures precision-recall with class imbalance. Brier/log loss assess probability accuracy. Calibration asks whether e.g. 100 flights scored 30% actually have approximately 30 events. Accuracy can be misleading: predicting "not disrupted" every time is about 75.5% accurate on the 34-month validation cohort.
- At 0.35 threshold, 3895 correct flags, 6617 false flags, 9034 missed events. Cannot claim customer-ready.
- Inspect per-month, airport, carrier, route and support; report uncertain/missing evidence. Earlier model doesn't include train-support metadata, so the demo clearly says coverage not recorded. No demographic fairness assertion or causal interpretation.
- Compare the same cohort with constant prevalence, route history, regularized logistic and gradient boosting; calibrate on Jan-Mar 2026 and compare on Apr-Jun. Only fit encoders on 2024-25. No July-Oct test scores. New comparison also fixes average precision ties, so older AP estimates are not automatically equivalent.
- Model choice requires declared business utility, representative forward testing and error-cost assessment. More rows or a fancy algorithm cannot add a feature that is absent from the source. Use future properly clocked features only after provenance and as-of join checks.

## Lesson 6 — Which files do what?
| File | Role |
|---|---|
| [download_bts.py](../scripts/download_bts.py) | acquire ZIP/extract CSV/hash manifest |
| [inspect_csv.py](../scripts/inspect_csv.py) | preview selected source fields locally |
| [model.mjs](../server/ml/model.mjs) | normalize, label, sample, split, fit, predict |
| [train.mjs](../scripts/train.mjs) | orchestration: train, evaluate, write model+manifest |
| [audit.mjs](../server/ml/audit.mjs) | reliability, threshold, subgroup and day-block audits |
| [prepare-challenger.mjs](../scripts/prepare-challenger.mjs) | same cleaned development cohort for Python, no holdout export |
| [compare_models.py](../scripts/compare_models.py) | baseline/challenger fit, disjoint calibration and comparison |
| [train-multiseason.yml](../.github/workflows/train-multiseason.yml) | CI commands for original 34-month fit |
| [research-challengers.yml](../.github/workflows/research-challengers.yml) | CI commands for larger scientific experiment |
| [report.mjs](../scripts/report.mjs) | readable metrics, not new training |
| [assessment.mjs](../server/ml/assessment.mjs) | score and conservative policy review |
| [demo-server.mjs](../server/demo-server.mjs), [ui](../server/ui/) | HTTP demo on port 8799 |
| [metadata.mjs](../server/demo/metadata.mjs) | validate model/manifest SHA before showing metrics |
| [REGISTRY.json](../models/REGISTRY.json) | permanent model run identity and hashes |
| [schema](../schema/) | draft relational metadata, not installed |

## Lesson 7 — Airborne and weather
BTS includes reported AirTime, WheelsOff, WheelsOn, ArrDelay, TaxiOut and TaxiIn. These are retrospective outcome/milestone fields, NOT aircraft trajectory or live ETA. Our downloaded raw BTS CSVs may contain them, but the current model does not use them. No ADS-B trajectories or historical weather files were downloaded by the completed BTS runs.
Weather can be acquired separately: Iowa Environmental Mesonet archived ASOS/METAR and TAF; NOAA HRRR forecast archive; NOAA Aviation Weather Center recent METAR/TAF. For T-6, select only a forecast issued before T-6 and valid for the desired flight window; an actual observation at departure cannot be inserted into T-6. BTS scheduled time is airport-local HHMM: establish authoritative timezone and daylight saving conversion before joins. Retrospective weather archive may have corrections; report as-of availability limitations. See [source plan](../governance/SEVEN_DAY_PILOT.md).
Prior-leg/tail assignment is more difficult. Final reported tail is hindsight; for actual current rotation need independently timestamped assigned tail, verified previous operated leg and available status. A public trajectory source is a candidate only if commercial terms, attribution, coverage, cost and join rights work. Never invent an inbound tail or actual gate-out from an ADS-B ping. Our future [temporal-evidence.mjs](../server/ml/temporal-evidence.mjs) checks explicit clocks and identity, but does not acquire data.

## Lesson 8 — What we are building this week
The target is a working anonymous advisor demo plus a better evidence-backed historical benchmark and bounded source feasibility. Separate cancellation and operated-flight delay severity, then dynamic flight disruption; arrival/connection/airborne ETA is separate and not required to demo the initial decision workflow. A seven-day engineering goal is not a guarantee of customer-ready forecasts. Read [seven-day plan](../governance/SEVEN_DAY_PILOT.md) and [product goal](../governance/PRODUCT_MODEL_GOAL.md).

### Demo comparison
The original and manually entered alternate schedule can each be scored independently with the same historical model. The displayed difference is in percentage points, not a verified lower-risk live flight. The alternate uses the same date/route/distance and user-entered carrier/time. No availability, pricing, waiver, connection or action is implied. Editing a scenario clears stale results.

The newer source audit additionally verifies month membership for official filenames and records per-file invalid schedule, malformed row, wrong month, missing reporting flight number, unknown/conflicting label, missing distance and eligible denominators. A regression test explicitly changes outcome, actual arrival, tail, wheels-off and cause fields and confirms that the predictor tokens remain identical. It does not prove that BTS schedule values themselves are historically frozen as of a particular horizon.

## Start with the actual demo
Read [WHAT_IS_THE_DEMO.md](WHAT_IS_THE_DEMO.md) for a beginner explanation of browser, HTTP server, model inference and port. Read [completed challenger results](../reports/BTS_2024_2026_CHALLENGERS.md) for the one-million-row experiment, and [pilot tier tracker](../governance/TIERS/REGISTER.md) for remaining work. The reference demo still serves the older artifact; no challenger was promoted.

## How many models are we going to make?
Three output families: cancellation; operated-flight departure-delay severity including nested probability thresholds and quantile intervals; direct cancellation-or->=60-minute material disruption. We compare a few conventional algorithms against the same data, not deploy one model per algorithm/threshold. T−24/T−6/T−90 are when a prediction is made and require real contemporaneous inputs; BTS does not contain those snapshots or three different historical labels. CatBoost and LightGBM one-million-row CPU experiments have completed on GitHub Actions. A GPU or Google Colab does not fix unavailable as-of weather and aircraft assignment, and is not necessary for current tabular models. Prior-tail chain research is bounded to a single month and clearly marked as retrospective, not a live forecast. See [actual rich metrics](../reports/BTS_2024_2026_RICH_FEATURES.md) and [tail research](../governance/TAIL_CHAIN_RESEARCH.md).
