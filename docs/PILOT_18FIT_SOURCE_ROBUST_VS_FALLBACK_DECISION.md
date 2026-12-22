# Pilot decision evidence from completed actual source-availability 18-fit experiment

**Exact original [GitHub CI #50976047103](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976047103)** completed successfully with 18 real CatBoost model fits. Downloadable aggregate original [artifact 17514845541](https://github.com/HKcode22/ReplitTranvr/actions/runs/50976047103/artifacts/17514845541). This is a **previously exposed April–June 2026 retrospective** cohort, not a prospective performance qualification.

The first 14 actual source models compare STATIC (9 schedule fields), real FAA event/plan Parquet (12 fields), real IEM METAR archives (18 fields) and JOINT (39 fields). Four additional dropout-trained candidates simulate FULL 40%, FAA absent 20%, METAR absent 20%, BOTH absent 20% **on training rows** and use independent calibration role records. This is not measured live outage frequency.

## Observed complete-source baseline

| Target | Horizon | Original JOINT Brier | New robust Brier | Original JOINT AUC | New robust AUC |
|---|---|---:|---:|---:|---:|
| Cancellation | T−2h | 0.014676 | 0.015332 | 0.82985 | 0.81350 |
| Cancellation | T−6h | 0.015310 | 0.015439 | 0.79241 | 0.77488 |
| Material60 | T−2h | 0.080713 | 0.080756 | 0.73990 | 0.73808 |
| Material60 | T−6h | 0.085244 | 0.085371 | 0.71570 | 0.71643 |

The dropout-trained candidate is **not** uniformly better. Original JOINT is a better calibrated complete-source Brier comparison in all four measured target/horizon cases.

## Observed source outage cases

For T−2h material60 when **both FAA and METAR are missing**, robust Brier was **0.089855**, versus independently fitted STATIC fallback **0.090725**, and AUC was **0.66445** versus **0.64817**. The newer robust model appears promising in this particular historical outage scenario. For T−2h cancellation with **FAA missing**, robust Brier **0.015702** vs METAR fallback **0.015675**, while AUC **0.69589** vs fallback **0.73936**. That is a clear warning against claiming one new model is universally superior.

Across all 16 target/horizon/source availability scenarios, the robust model has lower descriptive Brier in **8**, while the independently fitted fallback is lower in **8**. Comparisons are from an already exposed development population, so this win count is not an independent validation or a deployment-selection rule.

## Concrete engineering decision

Retain independently fitted per-source fallback candidates **and** robust-dropout research candidate side-by-side. **Do not select a customer router or replace Mahid's saved v2/v3 models based on these exposed comparison outcomes.** The next research improvement should predeclare a source-routing rule on historical training/calibration only, verify genuine source issue/receive/durable clocks and evaluate on a new outcome-blind chronological cohort with reviewer burden, paired-day Brier uncertainty and actual covered flights.

A new independent, **fast, no original BTS redownload/no refitting** workflow [original 18-fit research readback](../.github/workflows/pilot-18fit-evidence-scorecard.yml) downloads only the completed aggregate artifact, validates 18 original fits/source hashes/calibration roles/paired date uncertainty, measures true model fit seconds separately from GitHub workflow lifecycle, and publishes source-traceable 16-case JSON/Markdown comparisons. Run CI pending for the workflow's newest commit. No PII, paid API, main/UV022 writes or model promotion.


## New: original daily advisor review burden and source null coverage

The source-backed scorecard now reads the original real postfit `advisorDailyCapacities` object for **all 16 scenarios**, validates the original 5%, 10%, 20% fixed daily review populations and separately reports **captured known events, missed events and false reviews**. It checks that every ranking uses the same flights and that true and false review counts reconcile exactly with finite metrics. The report also measures the original 12 FAA and 18 IEM METAR source-cell missingness fractions separately for each horizon and target. These are retrospective *potential review workloads*, NOT real TravelPlex advisor time saved or verified customer intervention. No new original-source or model training required.

The first independent source artifact evidence workflow [#50980031182](https://github.com/HKcode22/ReplitTranvr/actions/runs/50980031182) successfully read back all 18 original fits and measured **266.8311 seconds of summed CatBoost fitting**, while original source download, cleaning and CI overhead contributed additional elapsed time. Paired historical date-block 95% intervals excluded zero in 2/16 cases favoring robust and 2/16 favoring fallback; the other 12 are inconclusive, reinforcing the no-promotion decision.
