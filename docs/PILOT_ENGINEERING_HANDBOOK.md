# Travnr pilot: what, why, how, when, where — engineering handbook

**Start here.** As of December 17, 2026. This is the permanent explanation of the independent pilot for engineers and teammates. See [governing product/model goal](../governance/PRODUCT_MODEL_GOAL.md), [scientific protocol](../governance/PILOT_RESEARCH_PLAN.md) and [actual multi-season results](../reports/BTS_2024_2026_MULTISEASON.md). This describes a historical research model, NOT a live customer system.

## 1. Why this exists
We want to give travel advisors earlier, actionable and policy-aware disruption decisions. The immediate pilot is a public-data baseline, not the entire product. Six months of original AeroDataBox UV022 work pursued a harder scientific problem: collect prospective issue-time observations and link verified outcomes, with T-24/T-6/T-90 horizons. BTS gives retrospective outcome-rich historical flight records without having to wait for months of fresh prospective collection. They are complementary, not interchangeable.

## 2. Exactly what data was downloaded
Official US DOT BTS Reporting Carrier On-Time Performance, not Kaggle: https://transtats.bts.gov/TableInfo.asp?QO_fu146_anzr=b0-gvzr&V0s1_b0yB=D&gnoyr_VQ=FGJ ; [field selection](https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=&gnoyr_VQ=FGJ), [ZIP archive](https://transtats.bts.gov/PREZIP/). As of Dec 17, latest published flight-level month is October 2026. One CSV row describes a reported domestic nonstop flight operation or cancellation, NOT one traveler, one aircraft, one prediction or one API call. Each column describes a field. One person may travel on multiple flight legs; a flight can carry many travelers.

Downloaded 34 monthly ZIP archives, January 2024 through October 2026, extracted 9,050,262,428 bytes of CSV (9.05 GB decimal, 8.43 GiB) and parsed 20,002,715 rows. The exact filenames, observed source rows and checksums are in the [observed source inventory](../reports/BTS_2024_2026_SOURCE_INVENTORY.csv). The downloadable artifact contains a source manifest, not the 9 GB of raw files.

Representative fields in the full BTS dataset:
| Field | Meaning | Used in v1? |
|---|---|---|
| FlightDate | Local service date | month/weekday features |
| Reporting_Airline | reporting carrier | feature, not automatic marketing-carrier equivalence |
| Origin, Dest | airport IATA codes | origin, destination, route features |
| CRSDepTime | scheduled local departure HHMM | hour and 4-hour bin |
| Distance | scheduled route mileage | distance bin |
| Flight_Number_Reporting_Airline | reporting carrier service number | identity/dedup only |
| Cancelled, DepDel15, DepDelay | retrospective outcomes | labels ONLY, never input features |
| Tail_Number | retrospectively reported aircraft tail | not used; never proof of aircraft assignment known earlier |
| CRSArrTime, ArrTime, ArrDelay, DepTime, WheelsOff, WheelsOn, TaxiOut, TaxiIn | schedule/actual milestones | not used in this model |
| CarrierDelay, WeatherDelay, NASDelay, SecurityDelay, LateAircraftDelay | reported delay causes | not used; hindsight |

Example (illustrative, NOT a real observed CSV record): FlightDate=2025-06-01, Reporting_Airline=AA, Origin=STL, Dest=BOS, CRSDepTime=0615, Distance=1031, Cancelled=0, DepDelay=22, DepDel15=1. The model sees only schedule-side fields; the label is 1. A confirmed noncancelled departure with DepDel15=0 is label 0. Unknown outcome remains unknown. Published BTS schedule fields are retrospective and cannot prove an original snapshot known six hours earlier. No airport/weather/aircraft dynamic evidence in v1.

## 3. What a trained model looks like
The exact code is [server/ml/model.mjs](../server/ml/model.mjs), [scripts/train.mjs](../scripts/train.mjs). Not a black-box external API. It is a deterministic CPU feature-hashed logistic regression with 8,192 numeric weights. The model JSON from run 50011607358 is 104,407 bytes, schema travnr-public-bts-static-v1, dimensions 8192. First eight REAL learned weights: -0.37004678005354474, 0, 0, -0.5114851788980167, 0, -0.32167125505892613, 0, -0.035037177865165484. The first is the intercept; other slots represent hashed categorical tokens, potentially sharing a slot. Not individual interpretable coefficients without the hashing map.

For a flight, encode tokens like carrier:AA, origin:STL, dest:BOS, route:STL-BOS, month:6, dow:0, hour:6, hourbin:1, distancebin:4. The model hashes each token (FNV32) into a weight index. The score z is the sum of the intercept and active weights; p=1/(1+exp(-z)). During stochastic gradient descent, it iterates through shuffled training rows for five epochs and updates weights using observed label minus predicted probability, a decreasing learning rate and small regularization term. The final file is an array of numbers, not copies of the training rows. Prediction is just a few additions and a sigmoid; it runs in milliseconds, generally no GPU.

## 4. How and when training happened
[Exact successful workflow #50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358), code 8a26a114d7ba2bd4fe0bade2995963ea1a7b0929, on a GitHub-hosted Linux CPU runner on December 17, 2026 UTC (not Replit and not PostgreSQL). First monthly download completed 08:50:43 UTC; final monthly download 08:57:35 UTC. Training step started around 08:57:35 UTC; produced metrics 09:20:13 UTC (about 22m38s including file scans, sampling, fitting and evaluation). This is not instantaneous. The workflow read 20 million rows, rejected 2, then seeded random sampling (12% preliminary candidate fraction) produced 2,400,207 candidates, then capped uniform reservoir at 300,000. 210,674 2024–2025 records trained weights; 52,778 Jan–Jun 2026 records assessed validation; 36,548 Jul–Oct 2026 records were reserved, labels not evaluated. Only 210,674 rows fit the weights, five passes; no GPU and no neural net. Prior Sep/Oct metrics had been seen, so July–October is not pristine across project development. Need future unseen data.

Validation AUC 0.6402, AP 0.3389, Brier 0.17947 vs constant 0.18551, ECE 0.03745. A 35% hypothetical threshold produced 3,895 true positives, 6,617 false positives and 9,034 misses. See [report](../reports/BTS_2024_2026_MULTISEASON.md). These metrics do NOT support live customer alerting. More history is not automatically a better model; the earlier short run evaluated a different period, so direct superiority comparisons are invalid.

## 5. Where the files actually are
GitHub branch pilot contains program source, docs, tests, schema blueprint, model registry and permanent compact result/source inventory. It does not contain the large CSVs or full weight file. The Actions runner placed CSVs in pilot-data/, trained into pilot-artifacts/multiseason/, uploaded a 59,474-byte ZIP with model.json, manifest.json, report.md and download-manifest.json. Runner raw files are not persistent after job cleanup. Artifact expiry January 16, 2027 UTC: download a copy into controlled long-term storage before expiry. Exact model+manifest SHA in [REGISTRY.json](../models/REGISTRY.json). The same filenames in different runs are not interchangeable.
Replit: a fresh workspace has no previous $HOME/travnr-pilot. Follow [REPLIT_TEAM_SETUP.md](REPLIT_TEAM_SETUP.md). Download the artifact into that checkout; do not re-download 9 GB just to show a demo.
PostgreSQL: NO BTS CSV, weight file or pilot records have been loaded to DATABASE_URL. [schema/](../schema/) describes an optional metadata namespace pilot_ml, not applied. Original UV022 clean.flight_population, clean.flight_snapshots, clean.flight_outcomes, etc. belong to the separate research collector. See [original Stage14 source](https://github.com/HKcode22/ReplitTranvr/blob/phase6b/uv022-clean-restart/CURRENT_GOVERNANCE/SOURCE_LIBRARY/STAGE14_SIGNED_MULTISOURCE_FEATURE_BRIDGE.md). Keep raw datasets in governed files/object storage, compact metadata in DB if needed, model files in a versioned durable registry. GitHub registry text is permanent version history, not permanent availability of the artifact.

## 6. Which source solves which problem?
| Need | BTS | AeroDataBox |
|---|---|---|
| Years of labelled U.S. domestic flights | Excellent starting source, free bulk download | API history possible within plan limits; costly to collect at scale |
| Actual cancellation and reported departure/arrival delay | retrospective reported outcomes | depends on response/milestone quality and coverage |
| Current and future flights / revisions | no live service | live/scheduled FIDS and flight status where covered |
| International/other coverage | not broad global coverage | wider, variable provider coverage |
| Aircraft tail | retrospectively reported Tail_Number; no assignment issue-time proof | registration/Mode-S where supplied, still requires exact identity and receipt proof |
| T-24/T-6/T-90 data | no archived as-of evidence | can collect actual clocked snapshots prospectively |
| Weather forecasts | not part of current data/model | separate NOAA forecast receipt or another approved source |
| Rights and cost | public archive, review downstream terms and customer use | API credits, coverage, terms/retention and paid authorization |
| Tradeoff | historical baseline/labels | live context and prospective validation |

Sources: [BTS field definitions](https://transtats.bts.gov/Fields.asp?gnoyr_VQ=FGJ), [BTS reporting technical directive](https://www.bts.gov/explore-topics-and-geography/modes/aviation/number-40-technical-directive-reporting-time), [AeroDataBox API](https://aerodatabox.com/api/), [history](https://aerodatabox.com/flight-history/), [pricing](https://aerodatabox.com/pricing/). Existing UV022 governs its own actual source rights and exact identities. Do not claim that a BTS final tail number is the tail assigned at T-6, or join flights solely by callsign/flight number. We need issued/received/available clocks, operating-leg identity and independently verified same-aircraft link. Do not populate original signed 16-feature records with these proxies.

## 7. What to build next
Read the binding [PRODUCT_MODEL_GOAL.md](../governance/PRODUCT_MODEL_GOAL.md). Compare simple train-only historical baselines and better ML challengers on identical fixed splits; separate cancellation from conditional delay severity/distribution; qualify fresh live features with UV022 leakage/identity principles; measure actual advisor decision value vs current tools. No commercial alert, customer PII, live paid source or new DB deployment is activated by this document.

## Beginner walkthrough and sprint
For an explanation of CSV extraction line by line, actual model math and scikit-learn code, the source quality limits, and how the new demo works, read [LEARN_THE_PIPELINE.md](LEARN_THE_PIPELINE.md). For the owner-directed seven-day sprint and alternative weather/aircraft sources, read [SEVEN_DAY_PILOT.md](../governance/SEVEN_DAY_PILOT.md). This handbook's earlier metrics describe the old reference artifact; later cleaning and AP corrections need a separate evaluation.
