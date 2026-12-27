# Pilot model progress: true verified source evidence and failed post-fit CI — December 21, 2026

**Decisive correction:** More features did NOT automatically improve the large 21-month model. The separate 6-airport FAA and weather studies found substantial *retrospective* ranking lifts, but historical issue/received clocks and prospectively evaluated customer risk are NOT verified. An actual 14-model combined-source run finished model fitting and then FAILED verification, losing its artifact; this is an evidence/CI bug, not a failed fit. No claimed production upgrade.

## Exact comparable cohorts

| Study and original CI | 2025 train flights | Jan–Mar 2026 calibration | Apr–Jun 2026 already viewed comparison | Source and test |
|---|---:|---:|---:|---|
| [21-month 28-extra-feature study #50797705417 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797705417) | 1,142,856 cancellation; 1,142,855 material | 285,714 / 285,713 | 285,714 / 285,713 | BTS schedule 2024 older reference; 2025 train; 2026 outcomes withheld outside Jan–Jun |
| [Six-airport FAA 12-field study #50801600429 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50801600429) | 104,438 source rows | 78,004 source rows | 80,734 source rows | 25,225 original FAA event rows, 59,555 operations plans; retrospective sender signatures only |
| [Six-airport IEM weather #50796014203 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796014203) | 104,438 source rows | 78,004 source rows | 80,734 source rows | 60 actual archived airport-month weather sources, historic observation rather than receiver |
| [Combined FAA+IEM #50802719061 FAILED postfit](https://github.com/HKcode22/ReplitTranvr/actions/runs/50802719061) | 104,438 source rows | 78,004 source rows | 80,734 source rows | All 14 model fits logged; final guard raised KeyError before artifact |

The six-airport cohorts are comparable *to one another*, but **not directly to the 21-month population**. Baseline performance changes with airports, months, label prevalence and algorithm. '163 features' refers to union of names across separately saved v2/v3 models, **not** a qualified 163-column T−2 source vector or 163 features in these experiments.

## 21-month outcome: additional calendar/historical-bank features DID NOT win

| Target; Apr–Jun same split | 9-field LightGBM STATIC | Best among new 24–51-field models by AUC | Conclusion |
|---|---|---|---|
| Cancellation, 3,292 events / 285,714 flights | AUC **0.73720**, AP **0.04084**, Brier **0.011440** | AUC 0.73065, AP 0.03134, Brier 0.011794 (37 fields) | Worse all three measures |
| Cancellation 51-field model | same static reference | AUC 0.72920, AP 0.03054, Brier 0.011796 | More columns, lower performance |
| Material60, 25,375 events / 285,713 flights | AUC **0.68321**, AP **0.16954**, Brier **0.079519** | AUC 0.67987, AP 0.16196, Brier 0.079916 (38 fields) | Worse all three measures |

These are real source-backed negative experimental results. **Do not increase model input width by default** or replace the working historical registered preview from this experiment. Raw-versus-calibrated Brier on new feature candidates also suggests calibration drift: e.g. 24-field cancel uncalibrated 0.011427 vs intercept-calibrated 0.011801 on exposed comparison; January–March prevalence need not match April–June. This is diagnostic, not permission to select calibration on the already-exposed comparison set. Full [original report artifact 17438389050](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797705417/artifacts/17438389050).

## Original FAA experiment: measured improvement, larger source uncertainty

80,734 identical six-hub comparison flights with 1,306 cancellations and 8,371 material60 events. At T−2h historical proxy:

| Target | Schedule-only ROC AUC | FAA ROC AUC | Schedule-only AP | FAA AP | Schedule-only Brier | FAA Brier |
|---|---:|---:|---:|---:|---:|---:|
| Cancellation | 0.60268 | **0.81123** | 0.02411 | **0.17698** | 0.016062 | **0.014703** |
| Material60 | 0.64817 | **0.73094** | 0.16694 | **0.35404** | 0.090725 | **0.081422** |

These are real fitted-model results from [original FAA artifact 17439260893](https://github.com/HKcode22/ReplitTranvr/actions/runs/50801600429/artifacts/17439260893), but **FAA accuracy/calibration are not production validated**: the April–June cohort was already examined, receiver acquisition time was not recorded, and 52,342 of 80,734 April–June flights (64.83%) had **no archived signed FAA notice in prior 24h**, which is UNKNOWN restriction status, not all-clear. FAA ECE worsened at T2: cancellation 0.00749 static → 0.01693 FAA, material60 0.00711 → 0.03124, even though Brier improved. Archive coverage/station/month selection effects must be stress-tested.

## Actual combined FAA + METAR original data fitting and CI triage

[Joint run #50802719061](https://github.com/HKcode22/ReplitTranvr/actions/runs/50802719061) completed original source acquisition, before-fit SHA checks and **all 14 CPU fits**, then failed at final JSON check `sourceOriginalReceiverReceiptVerified` (nonexistent field). The emitted object uses `originalSourceReceiverReceiptVerified:false`. **Overall workflow FAIL and no final JSON artifact**; the following numbers are printed in the actual fit logs and are **preliminary until full fixed CI/artifact verification**:

| Same 80,734 April–June original flights | Static AUC | FAA AUC | IEM AUC | Combined AUC | Combined Brier |
|---|---:|---:|---:|---:|---:|
| Cancellation, T−6h | .60268 | .76234 | .69427 | **.79241** | .015310 |
| Cancellation, T−2h | .60268 | .81123 | .73936 | **.82981** | .014677 |
| Material60, T−6h | .64817 | .70697 | .68407 | **.71562** | .085252 |
| Material60, T−2h | .64817 | .73094 | .70264 | **.73982** | .080723 |

These are not 4 distinct independent test populations, and April–June is NOT an untouched generalization set. **Correction implemented:** aligned the final CI field to the actual emitted boolean and enabled aggregate-only artifact retention even on subsequent grading failure. Full CI pending. The latest registered TravelPlex synthetic preview still serves the earlier 15-minute-target historical model, not these experimental 60-minute and cancellation models.

## Practical decision and remaining sources

**For this week's TravelPlex advisor demo:** use the verified [#50803062027 synthetic historical-only demo](https://github.com/HKcode22/ReplitTranvr/actions/runs/50803062027), with two fake itineraries, five fictional triage cases and advisor-verification rules. Show measured FAA/weather as clearly retrospective R&D, not production alerts. Next scientific checks: finish joint CI artifact, investigate original FAA signature precision/conflicting notices and missingness by airport/month, prospectively record true issue/receiver timestamps, train/calibrate on properly disjoint windows, evaluate later genuinely unseen periods, measure review false-alert burden. More sources or GPU should be justified by these evidence gaps, not dataset size alone.
