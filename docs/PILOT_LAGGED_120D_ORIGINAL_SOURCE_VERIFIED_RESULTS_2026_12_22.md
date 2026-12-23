# Genuine BTS original-source 4-LightGBM model training — measured negative result

**Completion:** December 22 Pacific / December 23, 2026 UTC. **Source run:** [GitHub Actions #51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816) SUCCESS, job 158373128853; original commit `32237381cf1885644b1bbdac7ed0517737ec76b0`. **Genuine original aggregate:** [artifact #17637609487](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816/artifacts/17637609487). All 21 public BTS monthly archives downloaded, sampled/exported, all four actual LightGBM model.fit calls finished, full source-cohort verification passed, JSON archive uploaded. This is real original BTS research, **not** a synthetic fit, customer live prediction, or model deployment.

## Independently downloaded and inspected original evidence

| Object | Independently checked SHA256 |
|---|---|
| Original GitHub ZIP, one report.json entry | `c7d84648fe78aed20fa236938aa90c5cc233f711813e0e24413e3b7598b78215` |
| Original aggregate report.json | `8ece801063575f3e0d9ae0a76d6f66997c128a8fb94aebdc6185f027cf209a53` |
| Source manifest hash referenced inside original report | `279b70a45fa8f298cecfbb1addfe657a10214fba868a433944a193f77c104332` |

An independently downloaded original ZIP and its actual aggregate were audited using a separate Python validator: 21 source months, source SHA, complete 120-day source-month lag, official monthly sample counts, exact known outcome/event census, model-fit proof, same-cohort raw/calibrated metrics, 91-day bootstrap, and all-scheduled 5/10/20% review slots were checked. **Independent aggregate audit does not independently reacquire 21 BTS ZIPs, refit original models, or replay flight-by-flight predictions.** A new dedicated GitHub CI workflow also verifies pinned original artifact with the separately committed `scripts/audit_pilot_lagged_history_aggregate.py`; its CI status must be checked separately.

## Actual source populations — what was really fitted?

21 original public BTS months: Jan–Mar 2024 frozen reference; Jan–Dec 2025 actual fitting; Jan–Mar 2026 Q1 calibration; Apr–Jun 2026 previously exposed comparison. **12,148,251 original rows scanned**, with 95,238 schedules sampled per month, exactly **1,999,998 sampled scheduled rows total**, not exactly 2 million or all scanned.

| Partition | Scheduled sample | Cancellation known / events | Material60 known / events |
|---|---:|---:|---:|
| Q1 2024 prior frozen history | 285,714 | 285,714 / 4,923 | 285,714 / 24,371 |
| **2025 fitting (model.fit)** | **1,142,856** | **1,142,856 / 16,931** | **1,142,855 / 106,517** |
| Q1 2026 intercept calibration | 285,714 | 285,714 / 9,344 | 285,713 / 31,213 |
| Q2 2026 **already exposed** development comparison | 285,714 | 285,714 / 3,292 | 285,713 / 25,375 |

Material60's one missing outcome stays unknown in calibration/comparison and in the 285,714 all-scheduled review slots. No protected April 2024 or July–October 2026 outcome was accessed.

## Actual same-flight matched results — original BTS, April–June 2026

23 baseline features = original nine categorical schedule fields + fourteen frozen Q1-2024 historical rates. 34 challenger features = exact same original 23 **plus eleven** completed-month 120-day-lagged carrier, airport, route and carrier-route prior-outcome rates from eligible Q1-2024 and 2025 train records. **Raw probabilities** shown; lower Brier/ECE, higher AUC/AP/captures preferred. 10% advisor capacity means **28,608 same-day review slots across 91 dates**.

| Head and feature count | Raw Brier ↓ | ROC AUC ↑ | Average precision ↑ | Raw ECE ↓ | Known 10% events caught ↑ | Known false reviews | Actual fit seconds |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cancellation 23 | **0.01123747** | **0.739991** | **0.040773** | **0.000255** | **1,126** | **27,482** | 14.6651 |
| Cancellation lagged 34 | 0.01124563 | 0.734098 | 0.039131 | 0.001253 | 1,059 | 27,549 | 18.9572 |
| Material60 23 | **0.07809814** | **0.683987** | **0.170431** | **0.008133** | **5,350** | **23,258** | 14.7117 |
| Material60 lagged 34 | 0.07816500 | 0.683837 | 0.169673 | 0.010228 | 5,329 | 23,279 | 19.1775 |

**Four measured model.fit calls total: 67.5115 seconds.** This excludes original ZIP acquisition, 21 monthly feature exports, rate joins, inference/metrics and CI elapsed time.

| Measured challenger − baseline | Cancellation | Material60 |
|---|---:|---:|
| Raw Brier (positive = worse) | **+0.00000816** | **+0.00006686** |
| ROC AUC change | −0.005893 | −0.000150 |
| AP change | −0.001642 | −0.000757 |
| Known events caught at fixed 10% | **−67** | **−21** |
| Added known false reviews | +67 | +21 |

The descriptive 91-service-day paired bootstrap (320 replicates) raw Brier delta 95% interval is cancellation [−0.00003418, +0.00005429], and Material60 [+0.00000442, +0.00013377]. These are *already-exposed development estimates*, not independent final hypothesis tests.

Calibrated cancellation Brier 23=0.01145284 versus 34=0.01143622 is a tiny Brier-only advantage for 34, but ranking and event catches worsened. Calibrated Material60 Brier 23=0.07950909 versus 34=0.07956466 worsened. Both raw baseline Briers were better on Q2 than Q1-intercept-corrected baselines. **Do not select a calibration rule on this already-exposed Q2 evaluation.**

## Actual scientific decision

**Reject/archive this 34-feature 120-day lagged prior-outcome challenger for promotion.** Both heads lose raw Brier, AUC, AP, calibration ECE and fixed-review event captures. Feature importance may show some learned gain for lagged rates, but gain is not measurable product lift. Preserve all negative findings and original Mahid, Almurtada, Claude and user models and code. Do not repeatedly retune lag windows on the same exposed 2026 Q2.

Next legitimate opportunity is **independently timestamped predeparture published schedules, actual operating aircraft assignment/inbound, issued FAA ground restrictions and archived TAF/METAR/warnings** joined at genuine T−2/T−6 cutoff, with provider rights and source coverage independently verified; then evaluate on a future unexposed population. Historical 120-day BTS publication gap is a **proxy**, not original source publish/receive proof. [Earlier real seven-day 64-fit FAA+TAF negative/mixed evidence](PILOT_SEVEN_DAY_64_FIT_VERIFIED_SOURCE_DECISIONS_2026_12_22.md) also remains valid. TravelPlex `customerReady=false`; no original customer/PNR or paid provider data involved.

## Reproduce original aggregate check

```bash
python scripts/audit_pilot_lagged_history_aggregate.py report.json \
  --source-sha 32237381cf1885644b1bbdac7ed0517737ec76b0 \
  --sha256 8ece801063575f3e0d9ae0a76d6f66997c128a8fb94aebdc6185f027cf209a53
```

Download report.json from [the original artifact](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816/artifacts/17637609487); source code, original GitHub logs, hashes and evaluation denominators are all preserved.
