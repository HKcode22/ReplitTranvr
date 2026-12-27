# Source-first feature engineering experiment: actual 21-month BTS public calendar and network

**Pilot 5B, December 21, 2026. Implemented and new original CI pending. Not a model promotion.**

The actual all-month 34-month study proved 563k training flights per target, while an independent 21-month source-matched CatBoost/LightGBM study trained on 1.14 million 2025 originals. The [new actual-results report](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md) gives exact statistics and why the 68-minute workflow was genuine source preparation, not 68 minutes of CPU `model.fit`.

## Why more features, not another model zoo?

Previous matched 21-month LightGBM had **9 schedule input columns** or **23 columns when adding 14 older 2024 outcome history rates**. The 163 original peer combined-model features are not automatically available on all 1.14 million 2025 training flights, because those include FAA/NWS/METAR, aircraft and same-day source facts requiring original cutoff/provenance. Training on 163 empty, future-leaking or mismatched columns would be scientifically worse than honest 23 columns.

This code extends the actually matched 21-month source training to **28 additional defensible schedule-first features**: 11 publicly predictable US federal/holiday date features; 4 smooth cyclic local-hour/annual-season features; and 13 **2024 Jan–Mar older, outcome-free scheduled carrier/route/origin/count-market-share features**. For a 2025 or 2026 flight, all bank source dates are earlier. No target, cancellation, delay, final aircraft assignment, reported postflight actual departure, per-flight weather or data from the protected July–October 2026 cohort is used to construct these features.

### Four actual matched new feature groups (each both targets)

| Candidate | Column count | Scientific purpose |
|---|---:|---|
| STATIC + public calendar/time | 9 + 15 = **24** | Do public holiday/season/hour rhythms help above the nine original static fields? |
| STATIC + calendar/time + old scheduled network | 9 + 15 + 13 = **37** | Do airport and carrier frequency/market-share patterns help without using new labels? |
| STATIC + old outcome history + calendar/time | 9 + 14 + 15 = **38** | Are calendar interactions useful when 2024 Jan–Mar earlier rate priors exist? |
| STATIC + old outcome history + calendar + old schedule network | 9 + 14 + 15 + 13 = **51** | Do independently built complementary feature groups help together? |

These are **8 additional actual LightGBM fits** (four source groups × cancellation/material60), trained on **1,142,856** existing cleaned 2025 records per target, calibrated against 285,714 Jan–Mar 2026 eligible originals, and retrospectively examined on 285,714 Apr–Jun 2026 originals. New feature code runs a **source-only QA audit before any new fit**: original SHA/row lineage, strict date roles, exact predictor allowlist, no label columns, corrected Sunday-zero day-of-week, month consistency, source age separation, finite derived cells and unseen category stability. The model step independently rebuilds the audit from the same original source and refuses mismatches.

The original 12 model grades and actual source cohort remain preserved. No raw flight rows or fitted LightGBM weights from the new experiments are uploaded; aggregate per-target Brier, log loss, AUC, AP, 5/10/20% reviewer workload, paired calendar service-day uncertainty, training-only feature importance and actual seconds are in `large-results/calendar-feature-study/`.

**Crucial limitation:** The underlying BTS schedules were final monthly-published records. Even these outcome-blind features are **historical schedule proxies**, not independently verified original airline-issued T−2h snapshots. The already-exposed April–June comparison is exploratory; finding a higher AUC there does not prove a customer-ready champion or generalization to future travel. New FAA/METAR as-of features need their separate original acquisition and receiver clock/coverage tests; feature count alone never proves source availability.


## Additional actual feature-matrix prefit correction

Inspection of original 21-month source `rate_features()` confirmed its return value has **all nine original static categorical columns plus 14 genuinely older history-rate numeric columns**, not 14 columns alone. The first new version accidentally concatenated all 23 columns on top of an existing copy of the static nine, creating duplicate feature names and a downstream training failure. Repaired the new actual-source fitting to drop ONLY those repeated static columns, validate exactly **9 static +14 frozen old history +15 cyclic/calendar +13 schedule-bank =51 unique allowed names**, and use the unique 14 history names in both four feature-group candidates. Added a true original helper regression test for no duplicates. This repair changes no predictor/target samples or historical-source rights. New exact full source CI must pass before any new grade claim.
