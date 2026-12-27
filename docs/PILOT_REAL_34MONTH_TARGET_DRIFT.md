# Actually observed multi-season cancellation and material-event drift (source-backed)

**Measured from the saved genuine complete 34-month public BTS original model report**, [GitHub CI #50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) and [artifact 17434651430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757/artifacts/17434651430); original data 20,002,715 physical rows, 800,000 independent sampled scheduled flights. 2024–25 training 563,258 cancellations / 563,257 material60; January–June 2026 validation 139,710 each; reserved July–October outcome columns never inspected. Historical BTS schedules are monthly-final reports, not 2h airline as-of recordings.

| Actual source month | Known flights | Cancellations | Cancellation prevalence | Material60 events | Material60 prevalence |
|---|---:|---:|---:|---:|---:|
| Jan 2026 | 22,021 | 1,026 | 4.659% | 2,588 | 11.752% |
| Feb 2026 | 20,569 | 448 | 2.178% | 1,761 | 8.561% |
| Mar 2026 | 24,663 | 714 | 2.895% | 2,984 | 12.099% |
| Apr 2026 | 23,921 | 215 | 0.899% | 1,713 | 7.161% |
| May 2026 | 24,272 | 215 | 0.886% | 1,952 | 8.042% |
| Jun 2026 | 24,264 | 420 | 1.731% | 2,815 | 11.602% |
| **Total** | **139,710** | **3,038** | **2.175%** | **13,813** | **9.887%** |

**Why feature improvement matters:** January 2026 cancellation event prevalence was approximately **5.26× May 2026**, while the 2024–25 fitting population average cancellation rate was approximately **1.43%**. This is observed **outcome prevalence drift**, not proved per-month model calibration failure: the original saved artifact has no flight-level model predictions or monthly AUC/Brier. Weather, season, airline/airport and earlier network features might explain variation but must be tested on the same actual rows and cutoff-qualified sources; causality or model uplift has not been established.

**Concrete engineering already underway:** [28 new calendar/earlier BTS schedule-bank features](PILOT_21MONTH_SOURCE_FIRST_FEATURE_EXPERIMENT.md) across 1.14M historical training rows, [six-hub original IEM METAR 18 source weather fields](PILOT_SIX_HUB_METAR_SOURCE_EXPANSION.md), and [six-hub actual signed original FAA 12 fields](PILOT_SIX_HUB_FAA_SOURCE_AND_MODELS.md), each with source QA before actual fitting. None of these source groups becomes a verified 20-million-by-163 live predictor automatically.

**Newest available BTS individual on-time reporting-carrier source:** [BTS release calendar](https://www.transtats.bts.gov/ReleaseInfo.asp) lists **October 2026**, added **December 15, 2026**. November 2026 individual flight outcomes are not currently published as of December 21. October resides in the existing explicitly protected dataset, and a truly later independent unexamined outcome population cannot be fabricated.

**[Simple TravelPlex 5B execution plan](../governance/PILOT_FOUR_STEP_TRAVELPLEX_EXECUTION.md)** · **[Actual source performance and CI failure report](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md)** · **[Latest progress checkpoints](../checkpoints/README.md)**.
