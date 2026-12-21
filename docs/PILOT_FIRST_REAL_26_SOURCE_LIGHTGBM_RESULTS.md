# Travnr Pilot — Real Aviation Source LightGBM Experiment and Customer-Readiness Assessment
**December 21, 2026 · Measured research evidence from GitHub Actions, not a customer-release claim.**

- **Exact source CI:** https://github.com/HKcode22/ReplitTranvr/actions/runs/50775161273 — passed, SHA `07bd317228671ae02794305c8e5d945fdd672714`.
- **Full measured JSON/Markdown report and 26-feature coverage:** https://github.com/HKcode22/ReplitTranvr/actions/runs/50775161273/artifacts/17425853083.
- **Comparison:** same BTS scheduled flights; static-only LightGBM vs static + 26 historical FAA/IEM aviation source proxy features at 24h, 6h, 2h and 90min, separate cancellation and material60 labels.

## 1. What was actually processed and fitted
Official April 2026 BTS monthly original: 597,919 flight rows examined; Apr 1–7 selected 14,764 original scheduled flight report rows from ATL, ORD and STL (not the entire U.S.). Each flight appears at four separate issue-time horizon proxies: **59,056 private source feature vectors; not 59,056 independent flights.**

| Ground-truth target | Observed events | Non-events | Unobserved | Event frequency |
|---|---:|---:|---:|---:|
| cancel | 708 | 14,056 | 0 | 4.80% |
| material | 1,951 | 12,813 | 0 | 13.21% |
| dot | 4,335 | 10,429 | 0 | 29.36% |

**Training/validation/test sample sizes per horizon, for cancellation and material60:**
| Partition | Flight dates | Valid labeled rows | Cancellations | Material60 |
|---|---|---:|---:|---:|
| Fit | April 1–4 | 8,325 | 601 | 1,519 |
| Calibration | April 5 | 2,173 | 55 | 176 |
| Subsequent retrospective grade | April 6–7 | 4,266 | 52 | 256 |

**Data drift warning:** Cancellation frequency fell from 7.22% during fitting to 2.53% on the calibration day to 1.22% in the two-day grade. Material60 fell from 18.25% to 8.10% to 6.00%. The size of this shift is a warning about a short training window. A near-constant model might obtain good average Brier without useful prioritization.

## 2. Measured comparison on exactly the same two later evaluation dates
The table uses **uncalibrated/raw ROC AUC and average precision**, and **validation-isotonic-calibrated Brier**. ROC AUC 0.5 is approximately random discrimination; higher is better. Average precision should be compared against observed event prevalence: cancellation **1.22%**; material60 **6.00%** on the test flights. Lower Brier is better, but it can favor models predicting low probability during a quiet test period. The **Top-10%** column counts actually disrupted flights caught among exactly **428** reviewer slots across the two subsequent days, regardless of target.

| Horizon | Target | Model input | Test ROC AUC (raw) | Test AP (raw) | Brier (calibrated) | Caught / 428 reviews |
|---|---|---|---:|---:|---:|---:|
| T−24h | cancel | Static schedule | 0.283 | 0.0102 | 0.0123 | 4 |
| T−24h | cancel | Static + FAA/TAF 26 | 0.287 | 0.0082 | 0.0125 | 2 |
| T−24h | material | Static schedule | 0.507 | 0.0619 | 0.0570 | 22 |
| T−24h | material | Static + FAA/TAF 26 | 0.498 | 0.0584 | 0.0572 | 25 |
| T−6h | cancel | Static schedule | 0.283 | 0.0102 | 0.0123 | 4 |
| T−6h | cancel | Static + FAA/TAF 26 | 0.503 | 0.0143 | 0.0121 | 4 |
| T−6h | material | Static schedule | 0.507 | 0.0619 | 0.0570 | 22 |
| T−6h | material | Static + FAA/TAF 26 | 0.518 | 0.0647 | 0.0593 | 31 |
| T−2h | cancel | Static schedule | 0.283 | 0.0102 | 0.0123 | 4 |
| T−2h | cancel | Static + FAA/TAF 26 | 0.382 | 0.0104 | 0.0123 | 4 |
| T−2h | material | Static schedule | 0.507 | 0.0619 | 0.0570 | 22 |
| T−2h | material | Static + FAA/TAF 26 | 0.512 | 0.0629 | 0.0574 | 25 |
| T−1h30m | cancel | Static schedule | 0.283 | 0.0102 | 0.0123 | 4 |
| T−1h30m | cancel | Static + FAA/TAF 26 | 0.398 | 0.0111 | 0.0123 | 4 |
| T−1h30m | material | Static schedule | 0.507 | 0.0619 | 0.0570 | 22 |
| T−1h30m | material | Static + FAA/TAF 26 | 0.517 | 0.0652 | 0.0574 | 30 |

At **T−6h**, the 26-source model captured **31 of 256 material events** in 428 hypothetical reviews (12.1% recall, 7.24% precision; **397 reviews had known non-events**). The static-only model captured **22 of 256** (8.6% recall; 406 known false reviews). A uniform random 428-flight selection would be expected to catch approximately **25.7 material events**. Thus the source features provide a **small, unstable ranking signal in this narrow sample**, not convincing advisor utility. For cancellation at T−6h, both models captured **4 of 52** among the same 428 reviews, below random expectation (~5.2). These numbers **do not compare against FlightAware, airline actual alerts, or real TravelPlex workflow**.

## 3. What the 26 source features actually contained
These are **separate research fields**, not the original team’s 163 unique archived model features. The model has ~200 one-hot/static engineered columns versus ~252 when 26 source value/missingness indicator pairs are added.
| Feature availability example | T−24h | T−6h | T−2h | T−90m |
|---|---:|---:|---:|---:|
| `taf_strict_bounded_issue_proxy` | 11.5% | 88.1% | 86.0% | 85.3% |
| `taf_wind_knots` | 11.5% | 85.8% | 84.9% | 84.5% |
| `taf_ceiling_ft_proxy` | 8.6% | 59.2% | 54.1% | 52.6% |
| `faa_gs_signed_active_proxy` | 37.9% | 34.5% | 32.7% | 32.7% |
| `faa_gdp_signed_active_proxy` | 37.1% | 31.9% | 30.0% | 29.8% |
| `faa_plan_named_origin_proxy` | 100.0% | 100.0% | 100.0% | 100.0% |
| `faa_sch_signed_active_proxy` | 0.0% | 0.0% | 0.0% | 0.0% |

**A present source value is not automatically an active FAA restriction**; it can represent a signed negative/cancellation state. Likewise, issuance-time historical weather is not evidence that Travnr received that product before the cutoff. Several FAA `sch` feature fields had zero recorded values for the whole week; adding their columns did not create new information.

## 4. Why LightGBM fitting happened in fractions of a second
The measured **8,325 labeled training flights** (per target and horizon) and **100 relatively small trees** are tiny compared with a multi-year 20-million-flight dataset. Actual fit times were roughly **0.04–0.08 seconds per candidate**. The official BTS download, FAA/IEM source joins and report preparation took substantially longer. Fast fit time is not proof of incorrect training, but it also is **not proof** that the original peer’s multi-million-row saved LightGBM models were retrained in this CI. Those archived weights were preserved and were not part of this new experiment.

## 5. What is actually complete, and what would be needed for TravelPlex
**Verified engineering now:** real original three-label extraction; full source 59,056-vector construction, 16 fitted LightGBM candidates on original BTS + FAA/IEM sources, offline model/feature checks, reproducible validation-only isotonic calibration, honest same-flight and daily-capacity comparative metrics, and a fully tested anonymous synthetic advisor/rules demo.

**Not established:** strong cancellation/material60 ranking beyond random; seasonally independent validation; original as-of airline schedule/flight-specific aircraft and source receiver clocks; permitted live provider/partner data; verified ticket/waiver/seat/fare and client policy; measured improvement over TravelPlex’s existing monitoring. Any of these can materially affect a real customer decision. No paid production collection, customer mail or booking was authorized by the experiments.

## 6. Engineering direction grounded in the measurements
The new source features are not ready for promotion. The sensible next training study should use longer **multiple-season time-separated training** and an independent later period, with a separately measured cancellation head, material60 head, better airport/route coverage, source missingness instrumentation, and a meaningful advisor review budget. Do **not** retune and claim success on the two April test days already inspected. Preserve the original teammate LightGBM model lineage and compare challengers on the *same* qualified flights and targets. A partner-facing shadow trial must compare timestamps and false alerts against permitted existing monitoring, with human-only policy checks.

**Evidence limitations:** April 2026 source clocks are historical issue proxies, BTS schedules are final monthly published versions, original trained weights are not released by this workflow, and the test dates are narrow and already explored. Source/fit success ≠ customer acceptance.

## Follow-up methods experiment — engineering submitted, new full original-source CI pending

[Separate 64-candidate LightGBM/logistic/ExtraTrees research on the same original BTS/FAA/TAF flights](PILOT_MULTIPLE_MODEL_EXPERIMENTS.md) now covers 4 distinct algorithms × 4 source groups × cancellation/material60 × T−6/T−2, with calibration, original source fingerprints, advisor top-5/10/20% burden and previous reference model metrics. Original April 6–7 outcomes have already been examined; no new model can be claimed to pass an independent test on those dates. The implementation does not release or replace trained v2/v3 team models. Exact new-source CI pending.
