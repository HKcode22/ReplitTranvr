# Real six-head May-only calibration → June-only evaluation (BTS 2024)

**Scientific scope:** Retrospective, project-wide-exposed post-development calibration study. **All six model weights unchanged; no customer release.**

**Real GitHub experiment:** [CI 50480901816 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901816) at exact code `d90c438104cee05807113263b355d0c10e58e76e`. [Source-backed measured report JSON](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901816/artifacts/17307037898). Regression [50480901697 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901697), plus exact CI/SHA evidence recheck [50480901740 — PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901740). The older six frozen models were genuinely fitted in [50477543604](https://github.com/HKcode22/ReplitTranvr/actions/runs/50477543604) and the unchanged May–June transfer was previously measured in [50479474224](https://github.com/HKcode22/ReplitTranvr/actions/runs/50479474224).

## What changed, when, and why

- **Original January trees still SHA-checked, no retraining:** fixed depth-6 CatBoost, nine schedule-only fields, learned original Jan 2024; initial separate intercepts learned February 2024. The study does **not** substitute the model on the reference server.
- **Official source data:** 1,220,875 valid May–June BTS records, same deterministic **120,000** sampled schedule identities, exactly identical source SHA/cleaning/target definitions and counts as original May–June study. **May 60,187** and **June 59,813** material-eligible sampled services.
- **One predeclared diagnostic operation per head:** fit only one additional log-odds intercept using May observed known target labels, then apply that scalar unchanged to the genuinely subsequent June service records. **June labels are evaluation-only**, April 2024 original protected partition remains **SEALED**. Compare (a) original Feb-calibrated frozen predictions, (b) May-adjusted frozen predictions, (c) January training-prevalence constant, and (d) May-only prevalence constant on the **same June eligible rows**.
- **No new prediction information or ranking power:** applying one scalar to all June logits is monotonic; fixed 5/10/20% daily reviewer top-K members remain identical. No new NOAA, waiver, tail, as-of status, live airline feed or customer itinerary is introduced.

This is deliberately **not an independent project-wide test**. The project already analyzed both months in its earlier 34-month study. Do not promote or interpret the June measurement as a held-back prospective experiment.

## Actual source-backed June results, six models

Lower Brier is better. All rows are June 2024 only; `Feb frozen` and `May updated` use the identical fitted trees and June observations. `Jan const` is frozen January training-head prevalence, `May const` is observed May prevalence without June fitting.

| Outcome | June eligible | Original Feb-frozen Brier | Updated using May labels Brier | January constant Brier | May-only constant Brier | Measured May-adjustment verdict |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Cancellation | 59,813 | **0.012739** | 0.013119 | 0.013130 | **0.012531** | Worse than original Feb prediction |
| Operated ≥15 min | 59,054 | 0.186398 | **0.176342** | 0.187925 | 0.187514 | Meaningfully smaller historical loss |
| Operated ≥30 min | 59,054 | 0.140337 | **0.134740** | 0.139831 | 0.139660 | Lower error than both constants |
| Operated ≥60 min | 59,054 | 0.084779 | **0.082945** | 0.083961 | 0.083934 | Lower error than both constants |
| Operated ≥120 min | 59,054 | 0.035563 | **0.035388** | 0.035405 | 0.035428 | Tiny apparent gain |
| **Direct material (cancel OR ≥60)** | **59,813** | **0.095461** | **0.094661** | **0.093324** | **0.093212** | **Still worse than either constant** |

### Robustness / calibration versus actual ranking

The single offset reduces June direct-material ECE **0.05091 → 0.02487** and reduces June Brier by **0.000800** versus the February-frozen model, yet the updated model still **fails both simple constants**. The proper June service-date-clustered 95% descriptive interval for **updated minus original Brier** is **[−0.002690, +0.000997]**, which includes zero; **do not claim a statistically reliable material-risk improvement**. In contrast, operated ≥15/30/60 have June paired date-cluster intervals with negative upper bounds, descriptively favoring the adjustment on these historical service dates. Cancellation June Brier worsens; the update is not universally helpful.

A single monotone shift has **zero ability to change who is ranked higher**. At **10% June daily review capacity**, the model still captures only **791 of 6,217** material disruptions (**12.72% recall**), misses **5,426**, and produces **5,204 false reviews**. May-only calibration does not generate a new live-data advantage over a flight status source or prove that an advisor could take a useful action.

## Engineering / scientific decision and remaining work

**Data cleaning, source catalog parity, fitting isolation, calibration diagnostics and all six real CBM evaluations: CI VERIFIED. Material-risk prediction release: NO GO.** The experiment provides evidence that **base-rate drift explains some probability error for several delay severity heads**, but a simple global calibration correction does not solve material Brier, low ranking sensitivity or prospective issue-time availability.

The underlying structural limitation remains: the baseline CatBoost is fitted on January schedule records only, so its `month` predictor has no learned seasonal variation during fitting. A scientifically stronger next historical research design would fit across **multiple pre-cutoff seasons**, then preserve a genuinely new chronological calendar holdout and compare on the exact same population. The old 34-month experiment exists but uses a different cohort and cannot be used as a paired accuracy claim. Any such study must remain nonproduction until truly issued-as-of observations and legally approved partner outcomes exist.

**Owner review:** open [the run](https://github.com/HKcode22/ReplitTranvr/actions/runs/50480901816) → inspect `Train intercept on May only then evaluate June ONCE`, read the preserved exact JSON, and compare the [prior fixed model transfer report](BTS_2024_CATBOOST_MAY_JUNE_TRANSFER.md) plus [all original model/CI links](../governance/ML_CI_EVIDENCE.md). No model weights, production DB, paid ADB, UV022, `main`, Replit Run workflow or published application changed.
