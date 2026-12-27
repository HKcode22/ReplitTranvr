# Actual twelve fitted-model BTS experiment — verified source artifact, December 22, 2026

**Research only. No customer model selection, no independently published T−2/T−6 schedule, no real TravelPlex partner trial.** This reports an actual downloaded GitHub Actions output—not a simulated table, copied train-feature count, or predicted outcome from a still-running CI job.

## Exact original evidence and population

- **GitHub Actions:** [run #51018907154, SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51018907154), job `matched-cpu` **157513603000**, original research `pilot` commit `efaa7bc32b0a5088454c43a3a729800bdbe6261a`.
- **Verified original artifact:** [#17528824974](https://github.com/HKcode22/ReplitTranvr/actions/runs/51018907154/artifacts/17528824974), `travnr-pilot-modern-tabular-jan-feb-march-research`, downloaded and independently opened on December 22. This ZIP contains **twelve authentic fitted serialized model files** and `report.json`. Normal GitHub artifact retention is 30 days; this readable science receipt preserves result metrics but is *not* a permanent model-weight archive.
- **Original `report.json` SHA-256:** `687d735c2218c605f89ab783360795801683739f59d6af7ed01607a44bde1c6f`; downloaded ZIP SHA-256 `29fef7857a7553b5c95e107b9845d3ec23514d3c623fadd682e356975e434fdf`.
- **Independent cleaned schedule cohort digest:** `8e4e55613c105a62bf0c839daa9776f957f663ce10799a7da201a7331148b137`; manifest digest `43d295d9c5cd87df31dceea64b22b985bea8ad4e1aa8b6b8b94e145e2ee4e601`.
- **Original BTS source:** four official January–April 2024 month files; 2024 January **29,428 fitting rows** (29,427 eligible for material60), February **27,654 calibration rows**, March **31,917 already-viewed comparison rows**, April **31,001 protected rows with labels SEALED**, not trained or graded. January observed cancellations: **1,095/29,428**; February **200/27,654**; March **270/31,917**. Material60 positives: January **3,461/29,427**, February **1,505/27,654**, March **2,492/31,917**. These are real distinct flight schedules, not 20 million fitted examples.
- **Features:** exactly nine static historical BTS schedule tokens, fit-only category vocabulary (15 airlines, 321 origin airports, 4,704 routes, etc.). March contained **583 unseen routes** and **12 unseen origins** relative to January; categorical encoders are fit on January only. No assigned aircraft, real issued TAF, live waiver, or original pre-cutoff schedule receipt. The nine recorded category fields have zero blank tokens **but that does not qualify original schedule publication at T−2/T−6**.
- **Algorithms:** CatBoost, LightGBM and XGBoost, each unweighted and with **predeclared training-only bounded positive weights** (cancellation **5.0867**, material60 **2.7391**). Two distinct original targets, 6 fits each. February-only intercept calibration, March comparison. Twelve actual model.fit invocations; combined Python training/evaluation wall **37.58 seconds** (excludes BTS download and GitHub runner setup). Independently measured LightGBM fitting about 0.23–0.32 seconds on 29k fit rows: this is **not Mahid's original peer V2/V3 training time**.

## Same-flight March 2024 comparison — real metrics, not model promotion

Every candidate below uses the same labeled March original flights, fixed train/calibration dates and source fingerprint. **Brier, ECE and log loss are lower-is-better; AUC and average precision (AP) are higher-is-better.** The table uses February-intercept-calibrated probabilities, and `Review catches` denotes the same **3,207** daily top-10% review slots, not actual advisor behavior.

### Cancellation (270 known March events)

| Historical model | Calibrated Brier | ROC AUC | AP | ECE | Captured / 3,207 | Known false reviews |
|---|---:|---:|---:|---:|---:|---:|
| Original Node baseline | 0.00856680 | **0.46088** | **0.00726** | 0.00177 | 15 | 3,192 |
| CatBoost | 0.00857962 | 0.43555 | 0.00694 | 0.00222 | 17 | 3,190 |
| CatBoost, weighted | 0.00854540 | 0.44156 | 0.00712 | 0.00166 | **18** | 3,189 |
| LightGBM | 0.00854879 | 0.44150 | 0.00701 | 0.00162 | 15 | 3,192 |
| LightGBM, weighted | 0.00852083 | 0.44465 | 0.00701 | 0.00126 | 12 | 3,195 |
| XGBoost | 0.00852234 | 0.43623 | 0.00694 | **0.00124** | 16 | 3,191 |
| XGBoost, weighted | **0.00851147** | 0.43433 | 0.00688 | 0.00126 | 15 | 3,192 |

**Decision-relevant negative:** XGBoost-weighted achieved the lowest March Brier, yet **its AUC and AP were below the original Node baseline**, and it captured only 15 of 270 cancellations at 10% capacity. All seven rankers captured fewer cancellations than **27.10** expected from a hypothetical random top-10%-per-day review of the same dates. A smaller Brier did **not** translate into useful cancellation ranking at the advisor decision capacity. Even the 18-catch CatBoost-weighted reviewed 3,189 known non-disruptions to identify those 18 cancellations. No model should be promoted.

### Cancellation OR departure ≥60 minutes (2,492 known March events)

| Historical model | Calibrated Brier | ROC AUC | AP | ECE | Captured / 3,207 | Known false reviews |
|---|---:|---:|---:|---:|---:|---:|
| Original Node baseline | 0.07424991 | **0.55629** | **0.08710** | 0.04163 | 258 | 2,949 |
| CatBoost | 0.07317973 | 0.54670 | 0.08515 | 0.03317 | **271** | 2,936 |
| CatBoost, weighted | 0.07310901 | 0.54738 | 0.08511 | 0.03205 | 268 | 2,939 |
| LightGBM | 0.07305125 | 0.55463 | 0.08619 | 0.03309 | **271** | 2,936 |
| LightGBM, weighted | 0.07296750 | 0.55481 | 0.08618 | 0.03233 | 263 | 2,944 |
| XGBoost | 0.07301655 | 0.55338 | 0.08510 | 0.03269 | 228 | 2,979 |
| XGBoost, weighted | **0.07290789** | 0.55353 | 0.08571 | **0.03150** | 244 | 2,963 |

**Mixed outcome:** All six newly calibrated material60 challengers improved Brier over the prior Node comparator on these same already-viewed dates. The best Brier (weighted XGBoost) captured **244**, compared with **258** for the original Node model and **271** for both unweighted CatBoost and LightGBM. Random top-10% review expects **250.30** captures: weighted XGBoost was *below random on this review proxy*. The largest actual captured-event count (**271**) still implied **2,936 known false reviews** and missed **2,221 of 2,492** material events. None is an independently proven or operationally calibrated winner.

## Other audit findings

- **Five and twenty percent capacities** were also assessed. Cancellation baseline captured **6 / 40** at 5% / 20%; unweighted XGBoost captured **12 / 32**, and weighted XGBoost **7 / 32**. Material60 baseline captured **115 / 591**, CatBoost weighted **129 / 597**, XGBoost weighted **115 / 561**. Capacity choices change the comparative rank; the single best Brier model is not a robust universal advisor-ranker.
- **Descriptive paired 31-day uncertainty** relative to original Node Brier: cancellation weighted XGBoost difference 95% interval approximately **[−0.0000869, −0.0000258]**; material60 weighted XGBoost approximately **[−0.0016060, −0.0010510]**. These intervals describe **previously viewed historical service days**, not future confidence, a fresh holdout, validated clinical/customer outcomes or partner value.
- **Class-weight raw probabilities were badly distorted before calibration.** Example material60 XGBoost-weighted raw Brier **0.110366** versus calibrated **0.072908**. Cancellation weighted raw Brier **0.038527** versus calibrated **0.008511**. A trained classifier's raw probabilities are not automatically trustworthy traveler risk percentages.
- **Unknown outcome caveat:** This exact March source cohort has **zero** missing labels in the evaluated 31,917 flights. Its implementation does include a full-scheduled denominator, but the newly added artificial unknown-outcome adversarial tests and upcoming 21-month comparison must establish missing-label selection behavior. Never claim the 12-fit March source validated operational missingness where none occurred.
- No trained model was promoted, and the saved original teammate V1/V2/V3 weights remain the independently preserved research lineage. The target `DOT` and conditional operated departure severity are different tasks; this study only fits `cancellation` and `material_60`. **No true T−2/T−6 predictive validation, customer trial accuracy, independent T−90 model, commercial source rights or advisor workflow improvement was established.**

## Scientific decision

**NO_MODEL_PROMOTION_FROM_ALREADY_EXPOSED_2024_MARCH**. Do not replace the unified saved combined-team LightGBM or publish a customer risk figure from these experiments. The next distinct hypothesis is the separately predeclared, **21-month true no-tail fallback** training and **all-scheduled** censor-aware advisor selection, which is running in its own Actions workflow. Once that run actually passes, compare its different calendar, populations and source qualification honestly; do not pool the March 2024 score with a 2026 cohort as though they were matched.
