# Your 34 months, 163 features, actual model training sizes and checkpoints

**Owner's research guide · December 21, 2026 · branch `pilot`.** This guide separates four different systems that should never be given a single misleading "total features" number.

## 1. How many features do we actually have?

| Trained candidate or dataset | Actual **feature definition** count | How the trained matrix represents them | Genuine source |
|---|---:|---|---|
| Original old combined LightGBM v2 and v3 | **163 distinct union of saved feature names** across all 18 heads (9 v2, 9 v3) | Each head uses its own subset, not all 163 for every model; v3 T2/T6 up to 159/163, T24 118 | [Exact feature atlas](PILOT_ALL_163_SAVED_FEATURES.md), [trained archive](../models/combined/v3/manifest.json) |
| Original BTS static historical model | **9 schedule-token families**, expanded into model hash positions | 8,192 hashed positions, not 8,192 independent real-world variables | `server/ml/model.mjs`; origin, destination, carrier, route, month, day of week, hour, four-hour hour bin, distance bin |
| New April 7-day FAA + issued TAF source models | **9 static feature families + 26 source numeric fields** | One-hot schedule combinations + missingness indicators: measured 200 static, 242 FAA-only, 210 TAF-only, 252 FAA+TAF encoded input columns | [Actual 64-candidate artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366/artifacts/17428552401) |
| Original saved 34-month pilot (Dec 17) | **8 named human-level fields listed in metadata** (route/time subsets) | Same static 9-token extraction, hashed into **8,192 weights**, one composite outcome | [Original source+model CI #50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358) |

**An encoded column is not another original flight observation.** When `carrier` is represented by different airline indicator columns, the number of machine-readable columns increases without adding new original sources. A trained model with 8,192 hash positions does NOT have 8,192 independent high-quality input measurements. Similarly the 163 names are spread across v2/v3 heads and are not established as live, independently received T−2h inputs.

## 2. Exactly why the 64-model experiment was so fast

Those were **64 separate fitted algorithm/feature/target/horizon configurations**, NOT 64 full 34-month model-training campaigns or 64 different saved deployed products.

The math is `4 algorithm configurations × 4 feature combinations × 2 distinct targets × 2 horizon proxy datasets = 64`.

**Actual original April 2026 source observations:** 597,919 official BTS rows in a single downloaded monthly file; 14,764 scheduled eligible flights from 3 airports and 7 days; four horizon appearances 59,056 *vectors* but still **14,764 distinct flights**. Each fit used **8,325 training flights**, 2,173 calibration flights and 4,266 evaluation flights, NOT 20 million. Each model was deliberately small: regularized logistic, shallow 90-tree LightGBM or 90-tree ExtraTrees, not a large SVM/graph neural net.

The [actual downloaded model artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366/artifacts/17428552401) recorded all **64 fit times**: **0.0043 to 0.9354 seconds per fit**, median **0.0249 sec**, mean **0.1557 sec**, approximately **9.964 seconds TOTAL across model.fit calls**. That number excludes downloading raw BTS/FAA/TAF, constructing per-flight source vectors, Python setup, calibration, prediction, tests and uploading reports. The full GitHub CI runner took much longer. Everything was CPU. Tiny models with 8k rows fit very fast, especially LightGBM/logistic regression. **This does not mean 64 times 20-million-row data or 64 expensive GPU-trained models.**

## 3. What REALLY happened with the full 34 months?

The prior genuine [34-month BTS training CI #50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358) **SUCCEEDED December 17, 2026** with original model+manifest artifact [#17099900810](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358/artifacts/17099900810). I inspected that artifact, not just the source code.

- All **34 distinct monthly files**, Jan 2024–Oct 2026, were downloaded and SHA recorded.
- **20,002,715** original BTS rows were **parsed**; **20,002,713** were eligible with observed original composite outcome.
- A fixed **12% pre-selection** produced **2,400,207** candidates, then an **exact 300,000-row uniform seeded reservoir cap** was applied.
- **210,674** were fitted as train, **52,778** used for Jan–Jun 2026 validation, and **36,548** reserved Jul–Oct 2026 rows; those latter outcome counts were **SEALED**.
- The target was **cancellation OR departure delay ≥15 min**, not a dedicated cancellation classifier or delay≥60 classifier.
- Historical static schedule features only; no weather, FAA or original aircraft receipt in that 34-month baseline.
- Historical validation ROC AUC **0.6402**, average precision **0.3389**, Brier **0.17947**, on the **52,778** validation flights; not a 2-hour live model or future commercial value proof.

**So your concern was correct:** although we downloaded and scanned all 34 months, we trained on only a 300,000-row capped sample (210,674 of those in the actual fit). We had NOT fitted 20 million records, and 64-model April experiment did NOT use all 34 months.

## 4. Implemented larger multi-season, two-target follow-up

The new [`scripts/pilot-34month-priority.mjs`](../scripts/pilot-34month-priority.mjs) and existing-GitHub-runners-only [workflow](../.github/workflows/pilot-34month-priority.yml) will scan **all 34** original BTS source files again, sample up to **800,000** schedule-eligible rows (not misrepresent them as 20M fitted), train **two genuinely distinct CPU models** (cancellation and cancellation/operated departure ≥60min), and measure validation-only prevalence, Brier, ROC AUC, average precision, 5/10/20% advisor review burden and **real fit seconds** with a dated original source-manifest SHA.

**Grouping:** 2024–2025 train, Jan–Jun 2026 validation, Jul–Oct 2026 **sealed**. Month-level class counts report TRAIN/VALIDATION only. July–October reserved outcomes are deliberately **blanked BEFORE normalization** of source rows: the loader keeps only scheduled identity/flight fields for these protected dates, doesn't normalize actual cancellation/flight-delay outcomes, and doesn't use them for sampling, training, metrics or upload. This is stronger than merely hiding labels in the report. Source features are a **schedule-only research reference**, not a claim of live T−2 predictions or replacement of Mahid's v2/v3.

The new workflow is automated by changes to its code. The first full 34-month run is pending, and no result is claimed until its real original-source CI finishes and artifact is inspected.

## 5. Our team and checkpoints

- [All pilot progress checkpoints, **newest first**](../checkpoints/README.md). Filenames use **UTC**; for Pacific time subtract **8 hours** on December 21. The Dec 21 `10-25` UTC checkpoint means **2:25 AM Pacific**. Each new engineering commit includes a separately timestamped MD report and passes the checkpoint verifier; not every external teammate PR or CI run automatically creates a committed checkpoint.
- [Pilot 5B and TIERS](../governance/5B.md), [canonical feature/provenance guide](PILOT_ML_DATA_TRAINING_HANDBOOK.md) and [team-workstream evidence page](PILOT_TEAM_PROGRESS_README.md).
- Team colleagues can push to *their own branches*; **open pull requests are not merged into pilot automatically**. Their incoming changes must be reviewed for source identities, rights and customer actions before inclusion, not silently attributed to one particular teammate. The new team page links open PRs and makes ownership attribution evidence-based.

## 6. Should we buy/activate Google Colab GPU now?

**No, not yet.** These models are designed to fit in GitHub Actions CPU; the 34-month source DOWNLOAD + 20-million-row clean/scan consumes more wall time than most short LightGBM/logistic fits. A Colab GPU may help only after a real fixed-source experiment exceeds GitHub runner CPU/RAM/time limits, we must explore large deep learning or graph networks, or a careful GPU benchmarking study shows better turnaround. Do not confuse an 8k-row fitted model completing in 0.02 seconds with faking a 20M-row experiment.

**A GPU is not a substitute for missing true prediction-time source fields, fresh outcome labels, correct time splits or customer source rights.**

## 7. Immediate goal versus actual finish

Today's priority is to execute data quality checks, the bigger 34-month baseline, the 21-month CatBoost/LightGBM source study and the verified synthetic TravelPlex demonstration, making every result visible in GitHub. **Wednesday, December 23, 2026** is a reasonable engineering milestone to measure and report work, not a promise that live rights/waiver/GDS/traveler and future prospective truth can be manufactured by that date.


### Reserved holdout implementation strengthened after first CI was launched

The first version of the 34-month research runner excluded Jul–Oct 2026 *after* a generic cleaner had already parsed all original BTS outcome columns into transient rows. That was insufficient to call original held-out labels literally uninspected, even though they were excluded from fit and metric reports. The revised implementation now passes `sealedOutcomeFrom='2026-07-01'` to the shared loader, which **strips all actual outcome and postdeparture fields before normalizing any reserved July–October row**. Source-only calendar identity remains for selected population counts; prospective time accuracy still not proven. A new source-free synthetic original CSV regression proves the protected month's canceled/delayed entries become `null` rather than reaching model fitting. No previous CI may be relabeled as possessing this stronger property. New exact-head 34-month original run is required.


## Latest true 800,000-row-sample train/validation measurements now completed

The corrected exact-source **[34-month two-head #50782161757 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757)** actually finished in **68.5 min (4,108s)**, with original [artifact 17434651430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757/artifacts/17434651430). All 20,002,715 source records scanned; 800,000 selected scheduled rows; 563,258 train, 139,710 Jan-Jun validation and 97,032 Jul-Oct **literal outcome-blanked** reserved rows. Cancellation AUC **.68492**, AP .04789, Brier .021137; material60 AUC **.63136**, AP .15117, Brier .088460. Individual 8,192-position CPU model fits were **6.35s and 6.39s**. Source parse/sampling was **~1,434s**; the rest of the wallclock included full source network download and CI steps. The new 21-month CatBoost+LightGBM data are also completed; see [the full permanent real-results and CI-failures comparison](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md).
