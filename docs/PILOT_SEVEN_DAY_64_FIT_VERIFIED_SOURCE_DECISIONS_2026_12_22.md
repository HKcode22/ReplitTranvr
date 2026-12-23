# Travnr Pilot — original source-backed 64-model FAA/TAF experiment: independent artifact readback

**Pacific reporting date:** December 22, 2026. **Original successful source run:** [#51077165484](https://github.com/HKcode22/ReplitTranvr/actions/runs/51077165484), original source commit `8ffbb36eddfb9d0cf28de5a2d0e2236902ad9cfa`, artifact [#17555008273](https://github.com/HKcode22/ReplitTranvr/actions/runs/51077165484/artifacts/17555008273).

## Verified what was actually downloaded and fitted

Downloaded the original **successful** GitHub Actions source artifact; independently inspected its aggregate-only 10 members, including the 64-candidate scorecard, original BTS cohort, independent target-label join, FAA/TAF coverage and earlier LightGBM prototype. ZIP SHA256 `dbd3671a5f50408d1f6e84ed48700b0adb2052348929f065cdf09bd2270bc2b0`. JSON SHA256 for `algorithm-ablation-64-candidates.json`: `50bf8ae63d146d9429528f99c92df5b2a9c1f14ee7cec7425be9ce086753b7f6`.

- Official BTS April 2026 original report rows scanned: **597,919**. Eligible US three-airport scheduled departures, April 1–7: **14,764**; origin ATL 6,082, ORD 7,475, STL 1,207.
- Chronological split by source service date: April 1–4 **8,325 fitting rows**; April 5 **2,173 validation**; April 6–7 **4,266 already-exposed retrospective comparison**.
- Actual 64 fitted candidates = **4 algorithm families × 4 source ablations × 2 targets × 2 horizons**: logistic regression L2/balanced, regularized LightGBM, ExtraTrees; STATIC, FAA only, TAF only, FAA+TAF; cancellation/material60 at T−2 and T−6.
- At 10% per-day all-scheduled review, the exposed comparison contains **428 review slots**, **52 cancellations** or **256 material60 disruptions**, same flights/slots across the source-ablation comparisons. These are *not* actual saved customer interventions.
- Source inputs: **26 numeric FAA/archived TAF candidate fields**; the source-only matrix has 59,056 horizon copies of **14,764 unique** schedules, not 59,056 independent flights. Original output does NOT upload per-flight label/source records or model weights.

## The prespecified validation-Brier-selected candidate versus its own identical-algorithm static control

| Target and cutoff | Validation-selected candidate | Exposed comparison raw Brier (selected / static) ↓ | Exposed AUC (selected / static) ↑ | Known events caught at same 428 daily slots (selected / static) ↑ |
|---|---|---:|---:|---:|
| Cancellation T−2 | ExtraTrees FAA+TAF | 0.012180 / 0.012651 | **0.6910 / 0.2724** | **5 / 4** of 52 |
| Material60 T−2 | ExtraTrees FAA+TAF | **0.059036 / 0.059869** | 0.5232 / 0.5407 | **41 / 24** of 256 |
| Cancellation T−6 | LightGBM FAA+TAF | 0.012109 / 0.012213 | 0.2869 / 0.2609 | **0 / 1** of 52 |
| Material60 T−6 | LightGBM FAA+TAF | 0.061106 / **0.059420** | 0.4809 / 0.4912 | **21 / 21** of 256 |

*How to read this:* A Brier score is average squared probability error (lower is better); AUC is probability ordering across positive/negative flights; catches = retrospectively known disruptions among 428 daily review positions. Brier and catches can disagree. Each row compares the same fitting algorithm with and without original FAA+TAF proxy source features.

**Interpretation:** T−2 material ExtraTrees + FAA/TAF shows **+17 historical catches versus the same ExtraTrees static control**, but its AUC is worse (0.523 vs 0.541) and the difference is based on a tiny, already-exposed 2-day sample. T−2 cancellation records +1 catch. The 6-hour candidates are not decision-useful improvements, and cancellation T−6 AUC 0.287 is much worse than random ordering. This is *heterogeneous/mixed retrospective evidence*, not proof that adding sources improves future traveler predictions.

**CRITICAL:** The 6-hour material comparison shows *worse Brier and no new catches* even though a 6-hour source-augmented candidate was selected by the separate one-day validation period. Avoid claiming model lift simply because it won on validation. The best **post-hoc** two-day test-scoring alternative is not an independently approved replacement; do not promote it.

## Source availability — what could actually have been known by the intended horizon?

| Horizon | Historical TAF issue-time+segment proxy coverage | Explicitly bounded FAA active-program proxy rows |
|---|---:|---:|
| T−24h | 1,703 / 14,764 (**11.5%**) | 0 |
| T−6h | 13,006 / 14,764 (**88.1%**) | 177 |
| T−2h | 12,700 / 14,764 (**86.0%**) | 397 |
| T−90m | 12,598 / 14,764 (**85.3%**) | 438 |

Original FAA program-bound uncertainty: **2,928 of 14,764** at T−2. Even the large TAF percentages are **historical source-issued-time proxies**; there is no independent proof the TAF actually arrived at the model's receiver by T−2, no true airline-published T−2 booking schedule, no licensed provider approval, and no airline-authenticated tail assignment. This is not genuine two-hour-ahead source coverage.

## Evidence and next action

The original runner never uploaded weights/per-flight training rows; this artifact cannot be used to reload a customer model. New stdlib auditor `scripts/audit_pilot_weekly_64_artifact.py` pins the ZIP and five original JSON SHA256s, cross-checks 64 distinct fit combinations, source denominators, same-day review slots, independent label joins and the **validation-only** selection rule, and fails closed on falsified provenance/metrics. Regression tests execute offline without BTS/API/PII. To reproduce it, download artifact #17555008273 from its run and execute:

```bash
python scripts/audit_pilot_weekly_64_artifact.py ~/Downloads/travnr-pilot-entire-seven-day-aviation-three-way-source-quality.zip
```

**Experiment stop/redirect:** Do not spend further modeling cycles tuning the already-exposed April 6–7 2-day window or promoting any of these 64 candidates. Real next progress requires (a) a fresh, longer untouched chronological period; (b) a genuinely issued-and-received original schedule and aircraft/FAA/TAF feature-source ledger at T−2; (c) training-only feature selection and calibration, then one independent test; (d) matched adviser-review utility and a permitted TravelPlex human-only shadow trial. Existing Mahid/Almurtada trained v1/v2/v3 weights are untouched.

**Readiness:** Stage A synthetic/research; B original-source clocks/rights missing; C consented TravelPlex not commissioned; D measured utility unavailable. `customerReady=false`.

## Uniform random reviewer benchmark — additional interpretation

With exactly 428 historical daily review slots across 4,266 known Q2 April 6–7 schedules and 256 known material60 events, an equal-probability random reviewer would be expected to catch `428 × 256 / 4,266 = 25.68` material events. Source-augmented ExtraTrees T−2 caught 41, whereas same-algorithm STATIC caught 24; the difference should not be misconstrued as the static baseline being a strong comparator (it is slightly below the random expectation in this tiny exposed period). No causal claim, probability of improvement, intervention effect or independent p-value follows from this comparison: evaluation was already seen, source issue-time features are not receiver-qualified, and a two-day observed selection can be unstable.
