# Frozen weather + historical-risk blend — real 2026 retrospective experiment

**Research-only conclusion:** This previously completed official-source CatBoost evaluation showed a small Brier improvement from a frozen blend on the same exposed development cohort. The **date-clustered 95% interval includes zero**, the fused ranker caught fewer material events than the combined challenger, and no evidence proves qualified T-minus predictive performance or commercial readiness. Do not promote.

## Immutable source and fitted-model evidence

- [Original GitHub Actions source run 50577310250 — SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50577310250), job `156062472616`.
- Exact initiating Git commit: `ac2bef098770330c2bfe5318208b78c6d6771a00`.
- [Source-linked report JSON artifact 17346287533](https://github.com/HKcode22/ReplitTranvr/actions/runs/50577310250/artifacts/17346287533), temporary GitHub retention; upstream frozen-model factor artifact `17346047015`.
- **No refit in the blend comparison:** a fixed five-weight grid `0, .25, .50, .75, 1` was evaluated for the weight on combined history+weather versus the original weather-only output, with a January–February 2026 calibration cohort of **24,265 rows / 2,443 material events**. Brier selected **.50**. March was separately observed, not used to select the weight; April–June is repeatedly exposed development, **not** an untouched test.
- Original BTS and historical weather inputs were fetched and checked under the source workflow. Archived weather observation proxies are **not source-issued, licensed T−6 flight snapshots**. Do not infer operational lead time.

## Actual matched development — April through June 2026

Same **38,725 known-outcome schedules**, **4,005 observed material events**, 91 service-date clusters for all three candidates.

| Frozen candidate | Brier ↓ | Log loss ↓ | ROC AUC ↑ | Average precision ↑ | ECE ↓ |
|---|---:|---:|---:|---:|---:|
| Weather only | 0.089204 | 0.314852 | **0.680287** | 0.197089 | 0.016436 |
| Frozen history+weather | 0.089017 | 0.315540 | 0.669844 | **0.202354** | **0.010008** |
| Earlier-calibration-selected 50/50 blend | **0.088878** | **0.314276** | 0.677952 | 0.201748 | 0.010625 |

The blended-minus-weather Brier difference was **−0.00032604** on the same rows. The pre-existing 320-replicate, 91-date-block descriptive bootstrap interval was **[−0.00088424, +0.00013072]** and **crossed zero**. Better point Brier is insufficient proof of repeatable future gain.

## Fixed daily advisor workload (10% eligible historical schedules)

The research workflow reviewed **3,827** positions at a fixed 10% daily budget. Matched candidate captures:

| Candidate | Captured / 4,005 known material | False reviews | Missed known material |
|---|---:|---:|---:|
| Weather | 796 | 3,031 | 3,209 |
| History+weather | **826** | **3,001** | **3,179** |
| 50/50 blend | 820 | 3,007 | 3,185 |

The blend improves aggregate Brier but catches **six fewer events** than the history+weather ranker at the same research budget. Rank AUC and AP do not simultaneously dominate; consumer usefulness is not established. No vendor alert timestamps or TravelPlex actions were tested.

## Independent March descriptive comparison (not fresh validation)

Same 12,530 March schedules and 1,987 material events: weather Brier **.132079**, combined **.131386**, blend **.131462**; all exhibit residual miscalibration, with reported ECE **.064930 / .058553 / .061669**. The design fit blend weights before March, but model candidates and months have been viewed during prior research.

## Scientific decision

**Status: RESEARCH_RESULT_VERIFIED; CUSTOMER MODEL PROMOTION REFUSED.** The data do not establish a better live model. An authorized independent later period, actual as-of/source issue+receipt clocks, operational identity, cancellation/conditional-delay calibration, provenance/rights and customer-specific paired advisor outcomes remain required. Do not use raw final BTS labels or archived meteorological observation times to represent authentic T−6 forecasts. This is separate from the protected UV022 collection.

The current anonymous registered demo model and production environment were not changed by the experiment or this evidence-only report.
