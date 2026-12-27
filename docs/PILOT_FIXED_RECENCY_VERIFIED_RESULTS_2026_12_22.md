# Travnr Pilot — verified fixed-recency six-model original source results

**Source code SHA:** `996716d519f302f931dc5d0c680917373fefc28b`  
**Original run:** [GitHub Actions #51249341377](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377) SUCCESS, 2026-12-23 04:42–05:06 UTC (December 22 Pacific).  
**Source artifact:** [#17629392163](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377/artifacts/17629392163) — aggregate only, no trained weights/per-flight data.  
**Scope:** 21 months: January–March 2024 as frozen historical reference, January–December 2025 fitting, January–March 2026 intercept calibration, April–June 2026 **already-exposed development comparison**.

## Independently retrieved and SHA-bound original evidence

| Original object | SHA256 |
|---|---|
| GitHub Actions downloaded artifact ZIP | `859f560c20af07cf21502d3dbaa8c72339b2872815afdb029a7ff58212ff6eef` |
| `report.json` | `d0b0b2cdf554a04c6ec943b83f8f7ec07f165ccd561afae960344d9813c39243` |
| `label-census.json` | `464074bc554cc29fe9d0f25392df5d42a15f498c40e8afc6798b057d1e7614a8` |
| Source cohort `manifest.json` (hash inside both aggregate files) | `326ce5476176b41ee94a45ccd775d3ea330c9132e5b2512b6d5941d1ee0c02c0` |

The source run's separate independent label census is linked to the report by byte SHA. We independently downloaded the final original ZIP and checked all JSON bytes, known/unknown/event accounting, monthly split totals, per-head fitting populations, score denominators, fixed 5/10/20% daily capacity, actual fitting durations and paired-day Brier deltas. This is **independent aggregate verification**, not independent reacquisition of 21 months of source ZIPs or reproduction of model training.

For reproducibility, download artifact #17629392163 through GitHub Actions, extract it, then run the lightweight stdlib auditor in `scripts/audit_pilot_recency_aggregate.py` with:

```bash
python scripts/audit_pilot_recency_aggregate.py report.json label-census.json \
  --code-sha 996716d519f302f931dc5d0c680917373fefc28b \
  --report-sha d0b0b2cdf554a04c6ec943b83f8f7ec07f165ccd561afae960344d9813c39243 \
  --census-sha 464074bc554cc29fe9d0f25392df5d42a15f498c40e8afc6798b057d1e7614a8
```

## Actual fitted rows versus scanned rows

| Population | Cancellation known / events | Material60 known / events |
|---|---:|---:|
| Frozen 2024 Q1 earlier-history reference | 285,714 / 4,923 | 285,714 / 24,371 |
| **Actual 2025 fitting rows** | **1,142,856 / 16,931** | **1,142,855 / 106,517** |
| Jan–Mar 2026 calibration | 285,714 / 9,344 | 285,713 / 31,213 |
| Apr–Jun 2026 exposed comparison | 285,714 / 3,292 | 285,713 / 25,375 |

All schedule counts are 285,714 for each nonfit quarter and 1,142,856 for 2025. Material60 has **one unknown label excluded** from fitting, calibration and comparison, separately. The model does not fit on the full 20,002,715 publicly scanned BTS rows; this is the capped 21-month cohort.

The 23 actual feature columns are nine static identity/schedule columns plus 14 earlier 2024 historical risk/support features, frozen across all candidates. Mahid's separate 163-column-name union is **not** used here.

## All six genuine matched LightGBM fits — exposed Q2 calibrated metrics

| Target | Fit policy | Brier ↓ | AUC ↑ | AP ↑ | ECE ↓ | 10% catches | Known false reviews | Fit seconds |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Cancellation | Uniform | 0.01145284 | 0.739991 | 0.040773 | 0.009316 | **1,126** | 27,482 | 15.3370 |
| Cancellation | 90-day | 0.01148510 | 0.731483 | 0.038266 | 0.009957 | 1,026 | 27,582 | 15.2121 |
| Cancellation | 180-day | **0.01143455** | 0.736432 | 0.040554 | 0.009202 | 1,057 | 27,551 | 15.3413 |
| Material60 | Uniform | 0.07950909 | **0.683987** | **0.170431** | 0.033192 | **5,350** | 23,258 | 15.3235 |
| Material60 | 90-day | **0.07937411** | 0.681579 | 0.168227 | **0.031180** | 5,296 | 23,312 | 14.9015 |
| Material60 | 180-day | 0.07939009 | 0.683202 | 0.169943 | 0.031950 | 5,349 | 23,259 | 15.2395 |

**Total measured isolated model.fit time: 91.3549 seconds** (not the approximately 24-minute acquisition + fitting + validation GitHub Actions elapsed time). All six candidates used the same known-label fitting population per target and the same exposed evaluation schedules; unknown outcomes still occupy advisor slots. For 10% per-day review there were exactly **28,608** review slots, **3,292** known cancellations and **25,375** known material events; cancellations had no unknown Q2 labels, material60 had one. These are **research events caught by reviewing a ranked historical flight**, not traveler interventions.

### Matched change versus uniform, not merely different AUCs

| Target/weight | Calibrated Brier minus uniform (negative better) | AUC difference | Catches difference | Evidence-gated decision |
|---|---:|---:|---:|---|
| Cancellation 90-day | +0.00003225 | −0.008509 | **−100** | Worse: do not advance |
| Cancellation 180-day | −0.00001829 | −0.003559 | **−69** | Brier-only tiny gain, lower utility |
| Material60 90-day | −0.00013498 | −0.002408 | **−54** | Brier gain, worse ranking/utility |
| Material60 180-day | −0.00011900 | −0.000785 | **−1** | Mixed; no independent acceptance |

Descriptive paired-service-day bootstrap (91 Q2 day blocks; 320 replicates) gave 95% Brier-difference intervals:
- Cancellation 90d: [−0.00002578, +0.00009251]; 180d: [−0.00004779, +0.00001136].
- Material60 90d: [−0.00033803, +0.00004639]; 180d: [−0.00022424, −0.00002189].

All are **exposed retrospective development uncertainty**, not independent prospective hypothesis tests or customer acceptance.

## Why calibration and source recency deserve investigation

| Actual target | 2025 training prevalence | Q1 2026 calibration prevalence | Q2 2026 comparison prevalence |
|---|---:|---:|---:|
| Cancellation | 1.4815% | 3.2704% | 1.1522% |
| Material60 | 9.3203% | 10.9246% | 8.8813% |

An intercept correction learned on Q1 greatly raised predicted event risk. On the **already-exposed Q2 evaluation**, it worsened the uniform model's **Brier and ECE** relative to the model's raw probabilities:

| Target | Raw Q2 Brier | Calibrated Q2 Brier | Raw Q2 ECE | Calibrated Q2 ECE |
|---|---:|---:|---:|---:|
| Cancellation uniform | 0.01123747 | 0.01145284 | 0.000255 | 0.009316 |
| Material60 uniform | 0.07809814 | 0.07950909 | 0.008133 | 0.033192 |

This is real evidence of calendar/regime-dependent probability reliability. **Do not choose raw vs calibrated by looking at Q2 results**: that would overfit an exposed evaluation period. A legitimate follow-up needs a prespecified calibration choice based only on training/validation plus a newly independent outcome window and source availability. Even the uncalibrated Q2 performance does not qualify a true 2-hour forecast.

## Research decision and remaining work

**Stop this fixed-weight research batch.** Individual experiment evidence is complete. The 90-day weighting hurts cancellation and advisor utility; 180-day weighting offers tiny calibration improvements but worse rank/catches. There is no evidence for promoting either or continuing half-life tuning against exposed Q2. Preserve the six-model results unchanged.

Redirect meaningful experimentation toward **actual source information** that captures current aircraft assignment/inbound rotation, airline-issued schedule/status revisions, FAA capacity restrictions and properly issued/received weather before T−2/T−6. Investigate source rights and availability first, do train/calibration-only feature selection, and reserve a genuinely fresh independent cohort before claiming customer benefit. Existing original V1/V2/V3 teammate weights remain preserved.

**Readiness:** Stage A synthetic engineering; Stage B independent source and scientific validity open; Stage C authorized TravelPlex human-only shadow trial not commissioned; Stage D benefit unmeasured; customerReady=false.
