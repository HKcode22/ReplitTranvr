# Travnr pilot progress report — December 24, 2026

**Audience:** project owner and TravelPlex pilot stakeholders  
**Repository:** `HKcode22/ReplitTranvr`, branch `pilot`  
**Model/demo code evidence snapshot:** source head `5b0397d58c00f87a9b277e66a8c785fd72a14eda`

**Report/governance base before this update:** `4933f696ae8e6177c77458965ea7b5f682845d45`
**Decision:** `VERIFIED_SYNTHETIC_DEMO_ONLY`; `customerReady=false`; customer-live use stays on hold.

## Start here: where the project stands

Travnr has a substantial research codebase, several saved historical model versions, and a working **fictional end-to-end demo**. The latest code head passed the full offline suite and the synthetic registered-model preview. That is real engineering progress.

The project has **not** yet qualified a TravelPlex customer trial. The missing evidence is mostly operational and prospective: approved access to real flight-specific schedule and disruption sources, proof that each source arrived before the score cutoff, partner/privacy/hosting approval, and prediction results collected on future flights without using later knowledge. Historical scores and a successful fictional demo cannot fill those gaps.

| Milestone | Status | What the evidence says |
|---|---|---|
| Software and synthetic demo | **Complete for demo scope** | The exact-head preview exercised a registered historical model over local HTTP and five fictional advisor cases. It used two fictional itineraries and three legs. It sent no messages, made no bookings, and is labeled `VERIFIED_SYNTHETIC_DEMO_ONLY`. |
| Historical model research | **Extensive, mixed results** | BTS backtests, combined V1/V2/V3 models and multiple challenger studies exist. Results vary by target and horizon. Several promising historical comparisons are not prospective tests. |
| Flight-specific prediction-time sources | **Not qualified** | Code validates source identity, issue/receipt clocks, stale data and conflicts. Available public-source checks are limited snapshots or historical archives; they do not prove complete lawful T−2/T−6 inputs for TravelPlex flights. |
| Future-flight model value | **Not established** | There is no independently observed prospective TravelPlex cohort demonstrating useful accuracy at a fixed advisor review budget. |
| TravelPlex authorization and operations | **Not evidenced in this repository** | Partner permission, traveler consent, data/provider rights, approved hosting, current policy rules and a named human operating process remain external requirements. |

There is no honest single completion percentage yet: the software demo milestone is complete, while the gates for a real customer trial have not been passed. The Friday delivery deadline is **December 25 at 11:59 PM Pacific**; the scientific freeze is **December 24 at 6 PM Pacific**, and the code/evidence freeze is **December 25 at 8 PM Pacific**. A deadline does not turn missing evidence into a pass.

## Actual source-backed model work — eight T2 fits

This report now includes the completed [real-source evolution run #51343849462](https://github.com/HKcode22/ReplitTranvr/actions/runs/51343849462), not only the synthetic demo and older saved-model comparisons. LightGBM and CatBoost each fitted a 39-feature baseline and a 53-feature change/interaction candidate, separately for cancellation and Material60. Each fit used 104,438 training rows; January 2026 supplied 26,126 calibration rows; February–March supplied 51,878 development rows per target. The eight `model.fit` calls took 124.166 measured seconds total.

| Development score | Cancellation, 39 → 53 | Material60, 39 → 53 |
|---|---:|---:|
| Calibrated Brier | 0.020359 → 0.020621 | 0.082920 → 0.083382 |
| ROC AUC | 0.785727 → 0.776287 | 0.726430 → 0.725915 |
| Average precision | 0.137412 → 0.136787 | 0.358656 → 0.354973 |
| ECE | 0.016012 → 0.023966 | 0.020200 → 0.026385 |
| Events caught at 10% daily review | 314 → 302 of 1,124 | 1,335 → 1,331 of 5,584 |

The development denominator is 51,878 scheduled flights and 59 service dates. Across fixed 5/10/20% daily review capacity, the full scorecard shows catches, known non-event reviews and missed events for the prevalence baseline and both means. A few individual results trade off: 53-feature CatBoost cancellation AP rises, and the 53-feature Material60 mean catches 10 more events at 20% capacity. The broader comparison is mixed/negative and does not support a model release.

The data were historical BTS schedules with archived FAA and IEM METAR sources. The FAA signatures do not establish a received/durable timestamp. IEM data are retrospective observations, not source receipts. Original airline schedule version and operating-tail assignment receipts are unverified. No Q2 outcomes were used; July–October 2026 source holdout rows were not read. The aggregate artifact contains report and fit receipts, not reusable model weights or individual predictions. **No candidate was promoted; customer readiness remains false.** See the [full model/source scorecard](../docs/PILOT_T2_SOURCE_EVOLUTION_8FIT_RESULTS_2026_12_24.md) for all eight fit metrics, checksums, source coverage, capacity counts, and the model decision.

## Latest verification

The latest model/demo code evidence is at source head `5b0397d58c00f87a9b277e66a8c785fd72a14eda`. The report/governance-only commit `b902b3fa9916d016e799c447f650e6443bfe3fa7` also passed its exact-head offline and evidence-trace checks; it changed no application code or model weights.

| Check | Result | Meaning |
|---|---|---|
| [Report-base offline suite #51506029488](https://github.com/HKcode22/ReplitTranvr/actions/runs/51506029488) | **Success** | The report/governance base at `4933f696` passed exact-head offline CI; no application scoring or model weights changed. |
| [Report-base evidence trace #51506029543](https://github.com/HKcode22/ReplitTranvr/actions/runs/51506029543) | **Success** | The ML evidence catalog and exact historical source SHAs verified at `4933f696`. |
| [Report-commit offline suite #51505552009](https://github.com/HKcode22/ReplitTranvr/actions/runs/51505552009) | **Success, 721/721** | Documentation/report commit passed the full offline suite and checkpoint/governance gates at exact SHA `b902b3fa`. |
| [Report-commit evidence trace #51505552051](https://github.com/HKcode22/ReplitTranvr/actions/runs/51505552051) | **Success** | Rechecked the pinned historical GitHub conclusions and exact SHAs; no model promotion. |
| [Offline suite #51501830935](https://github.com/HKcode22/ReplitTranvr/actions/runs/51501830935) | **Success, 721/721** | Software, regression, repository and required checkpoint checks passed at the recorded source head. |
| [ML evidence trace #51501830898](https://github.com/HKcode22/ReplitTranvr/actions/runs/51501830898) | **Success** | Pinned model/evidence catalog links were checked. This does not prove model quality or customer readiness. |
| [Registered preview #51501862125](https://github.com/HKcode22/ReplitTranvr/actions/runs/51501862125) | **Success** | Synthetic package validation completed at the recorded source head. It is not a TravelPlex acceptance test. |
| [Fixed-recency study #51495414834](https://github.com/HKcode22/ReplitTranvr/actions/runs/51495414834) | **Success, eight real fits** | Four training-date weighting rules were fitted for two targets; the exposed comparison did not support promotion. |

The latest synthetic preview artifact was [#17733759128](https://github.com/HKcode22/ReplitTranvr/actions/runs/51501862125/artifacts/17733759128), 3,100 bytes, digest `e9aeb783ce556d1593e1064b08c6f1d1d7cadd2faf6eba35beffe8f5683443d8`, explicitly classified `VERIFIED_SYNTHETIC_DEMO_ONLY`. A preview artifact proves that the specified demo ran; it does not prove a partner received it or approved real use.

## Models: what exists and what each family means

### Saved combined models in the repository

The preserved `models/combined/v1`, `v2` and `v3` folders contain **71 tracked files**: compressed model weights, per-head metadata, support data and manifests. The manifests contain **31 fitted-head references** across versions. V3 intentionally reuses the three V2 24-hour heads, so those references are not 31 different weight files.

| Version | Prediction horizons and targets | Feature counts in saved head metadata | Historical role |
|---|---|---|---|
| V1 | 2 h, 6 h and 24 h; `dot`, `cancel`, `material` | 68 at 2 h; 69 at 6 h; 24 h heads vary from 44 to 55 | First combined generation, trained on BTS Oct 2025–Aug 2026, calibrated Sep 2026, then graded on Oct 2026. Some 24 h outputs average multiple component fits. |
| V2 | 2 h, 6 h and 24 h; all three targets | 144, 148 and 118, respectively | Adds Round2 feature inputs; historical April/June 2026 comparisons against V1. |
| V3 | New 2 h and 6 h heads; all three targets; 24 h reuses V2 | 159 at 2 h; 163 at 6 h; 118 at 24 h | Adds the inbound aircraft's leg as-of the prediction time at 2 h/6 h. It deliberately does not create new 24 h weights. |

`dot`, `cancel` and `material` are separate target heads, not three names for the same outcome. Two-hour, six-hour and 24-hour scores are separate horizons. Metrics for different targets, cohorts and cutoffs should not be combined into a single “model accuracy.”

The **163** figure means distinct saved feature-column names across the V2/V3 metadata union. It does not mean 163 fully available inputs per flight, 163 columns in every model, or verified live source coverage. V3 uses 15 more columns than V2 at 2 h and 6 h and has the same 24 h inputs as V2.

### Other registered or measured model work

| Family | What is retained | Current interpretation |
|---|---|---|
| Public BTS static baseline, run `50009938787` | Registered artifact identity and hashes; temporary GitHub artifact | Research-only, five-month historical baseline. Its target and validation split differ from other experiments. |
| Public BTS multi-season baseline, run `50011607358` | Registered artifact identity and hashes; temporary GitHub artifact | Research-only. The run scanned 20,002,715 rows from 34 months; its recorded training and validation samples were 210,674 and 52,778. This is not 20 million independent training examples. |
| Sparse logistic challenger, run `50300751124` | Separate candidate registry with hashes and expiry | Research-only and not promoted; its target is cancellation or reported departure at least 15 minutes late. |
| Research fits and model-family comparisons | Workflow reports and artifacts for LightGBM, CatBoost, Extra Trees, logistic baselines, blends and feature variants | These experiments used different targets, sources, horizons and partitions. Many workflow artifacts are temporary; a workflow result is not automatically a permanent, production-loaded model. |
| Fixed-recency challenger, run `51495414834` | Digest-checked aggregate report and label census; no fitted weights or per-flight predictions in the downloadable artifact | Eight actual LightGBM fits comparing UNIFORM, 45D, 90D and 180D weighting on the same 21-month cohort. Result was negative/mixed and the experiment is closed for this cohort. |

The two public BTS registered artifacts expire in January 2027. The repository registry stores provenance and hashes, not permanent copies of all raw data or weights. See [model registry](../models/README.md), [combined model map](../models/combined/README.md), and [candidate registry](../models/CANDIDATE_REGISTRY.json).

## What the measured results say

### Combined October 2026 historical grade

On the 623,037-flight October 2026 historical grade, combined V1 beat the Murtada recipe at the 10% highest-risk review slice by **2.5 percentage points at 2 h** (80.9% vs 78.4%) and **1.7 points at 6 h** (57.7% vs 56.0%). At 24 h it was effectively tied (49.0% vs 48.8%; interval −0.6 to +0.8 points). That historical candidate met the prewritten rule at 2 h and 6 h, but not 24 h.

### V3 inbound-aircraft comparisons

V3 historically improved the 2 h and 6 h top-10% hit rate over V2 in the evaluated April and June 2026 comparisons. The reported differences ranged from +1.3 to +2.8 points at 2 h and +5.0 to +7.2 points at 6 h. These were valuable historical findings, but BTS records which aircraft eventually flew. Aircraft swaps after a supposed prediction cutoff can make an inbound-tail backtest look better than the truly available live input. The live gap remains unmeasured.

### Latest 21-month recency experiment

The 21-month study held the 23-column feature set and sampled cohort constant, with up to 95,238 scheduled rows per month (1,999,998 selected rows). It fitted four date-weighting policies for cancellation and Material60. April–June 2026 was already exposed development data, so the result is not an independent customer test.

At the fixed daily 10% review capacity, UNIFORM caught 1,126 cancellation events and 5,350 Material60 events. The 45D policy caught 838 and 4,963, and had worse Brier score, ROC AUC and average precision on both targets. 90D and 180D also caught fewer events than UNIFORM at this capacity. Decision: **do not promote recency weighting; do not repeat the same half-life sweep on the same outcomes.** Full figures and artifact digests are in the [fixed-recency report](../docs/PILOT_21MONTH_FIXED_RECENCY_45D_RESULTS.md).

These findings explain why “more model versions” is not the same as “closer to customer ready.” The strongest historical candidates may guide a future evaluation, but source-time correctness, real operating-aircraft availability and independent prospective results are still open.

## Features and data sources, in plain language

| Feature/source family | Saved or measured scope | What is still unproven for a real flight-time prediction |
|---|---|---|
| Schedule and route | Static schedule, carrier, route and time fields | Original airline schedule version and its receipt time before each scoring cutoff. |
| Past outcomes and same-day activity | Historical disruption rates and counts | Publication/receiver cutoff and full flight-level coverage without using later BTS outcomes. |
| Aircraft and inbound leg | Aircraft history, turn and predecessor-leg features; five new V3 inbound core fields | Correctly assigned tail and predecessor flight as known at the cutoff, plus handling of aircraft swaps. |
| FAA | Ground stops, delay programs, plan and age indicators; archived and public-source research | Original notice issue and receiver times, flight/airport linking, rights and sufficiently broad coverage. |
| NWS/SPC | Storm watches, warnings and outlook indicators | Validity interval, actual receipt time and coverage at the scored airport and cutoff. |
| METAR and TAF | Observed conditions and forecast conditions, including limited historical/source checks | Correct source version, forecast issue time, actual receipt/durability and broad flight-level coverage. |
| Schedule banks and fleet aggregates | Historical timetable and fleet tendency proxies | Correct source snapshot and separation from final/postflight information. |
| Booking/email and advisor | Synthetic email/itinerary fixtures, dedupe, human review cases and ticket-rule options | TravelPlex authorization, traveler consent, real policy facts, approved hosting and human operating procedure. |

The feature dictionary groups the 163 names into schedule (10), prior history (15), same-day activity (25), aircraft (21), inbound aircraft (5), FAA (27), inbound FAA (6), NWS/SPC (16), inbound NWS/SPC (4), METAR (8), TAF (12), schedule/history (11) and fleet (3). These sum to 163. The full names and meanings are in the [163-feature dictionary](../docs/PILOT_ALL_163_SAVED_FEATURES.md); the source evidence gaps are in the [source qualification report](../docs/PILOT_163_FEATURE_SOURCE_QUALIFICATION.md).

## What changed recently in the actual repository

The latest commits primarily closed the 45D experiment, verified preservation and refreshed status/checkpoint evidence. They did not retrain or replace V1/V2/V3 weights.

| Commit | Files/workstream | Actual result |
|---|---|---|
| `5b0397d5` — latest reviewed source | `AGENTS.md`; `checkpoints-progress/*`; `docs/PILOT_21MONTH_FIXED_RECENCY_45D_RESULTS.md`; master continuation prompt; `governance/CHECKPOINTS.md`; TravelPlex closure board | Recorded exact-head synthetic demo and study readback. The saved model weights were not changed. |
| `afebeb81` | Fixed-recency report, `governance/ML_CI_EVIDENCE.md`, `governance/ML_CI_RUNS.json`, AGENTS, handoff/current status, checkpoint indexes and TravelPlex board | Added the digest-pinned 45D results and closed the same-cohort weighting search. |
| `f959fe11` | Checkpoint indexes/current status/handoff, governance board/register, continuation prompt | Verified preservation and checkpoint evidence; no model retraining. |
| `9d4b421e` | `server/live/scoring.mjs`, checkpoint verification scripts/tests, recency regression test, `tests/combined-implicit-defaults.test.mjs`, status docs | Preserved malformed/non-finite model input audit details and repaired old checkpoint-heading compatibility checks. |
| Earlier source-integrity work | `server/live/` adapters, scoring and source normalization plus focused regression tests | Added fail-closed handling for identity conflicts, source clocks, stale/unknown data and frozen-score provenance. These are safety/integrity improvements, not accuracy gains. |

The current repository also retains 1,136 original file identities, the documented 192-file research relocation, original team model versions and historical checkpoints. The [repository map](../docs/REPOSITORY_MAP.md) gives the physical folder layout. Avoid treating old checkpoint counts or old “pending” lines as current: use the latest handoff and exact linked run status.

## What still has to happen for TravelPlex

### Owner/partner-side evidence required

1. Confirm the actual pilot use case, which flights and decisions matter, the review-capacity target, and who makes each human decision.
2. Obtain explicit TravelPlex authorization and traveler consent/privacy instructions before any real itinerary or passenger data is used.
3. Establish lawful provider/source access and commercial rights for flight schedules, operating aircraft, FAA advisories and weather. For each score, retain source version, issue/observation time, first receiver time and durable receipt.
4. Confirm approved hosting, retention, access controls and support responsibilities.
5. Collect a prospective, cutoff-valid evaluation cohort and score it before outcomes are known. Measure calibration, event capture at the agreed review budget, missing-source abstentions, and human-action outcomes against a simple baseline.
6. Have TravelPlex review the resulting evidence and authorize any next phase. The synthetic demo has not been sent or accepted as a customer trial.

### Engineering work that remains

- Keep the synthetic demo and research CLI clearly labeled and reproducible.
- Preserve fail-closed behavior when source identity, freshness, cutoff or model input health is uncertain.
- Do not claim the 163 saved feature names are available for every flight.
- Do not use exposed April–June results as an independent holdout or start another same-cohort model sweep.
- Advance a customer shadow workflow only after the external source, privacy and permission gates are actually met.

## Reader map

- **Current overview:** [CURRENT_STATUS.md](../checkpoints-progress/CURRENT_STATUS.md)
- **Latest handoff and linked CI:** [LATEST_PILOT_HANDOFF.md](../checkpoints-progress/LATEST_PILOT_HANDOFF.md)
- **One timestamped checkpoint per recent work item:** [checkpoint index](../checkpoints-progress/README.md)
- **Single delivery/governance board:** [TravelPlex Friday board](../governance/PILOT_TRAVELPLEX_FRIDAY_2026_12_25.md)
- **Detailed sources and limitations:** [model/source qualification](../docs/PILOT_163_FEATURE_SOURCE_QUALIFICATION.md)
- **Saved model versions:** [combined model index](../models/combined/README.md)
- **Experimental scorecards:** [reports index](README.md)
