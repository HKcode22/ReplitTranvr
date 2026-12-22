# Actual original 2026Q2 trained-model disagreement and advisor review burden — predeclared study

**Next actual engineering (research-only, new exact-head CI PENDING):** Implemented a mathematical **non-trained nested-probability projection diagnostic** for the original eight real fitted 2025 schedule-only models on the same **285,714 genuine already-examined 2026Q2 BTS schedules**. Each of four independently trained algorithm families predicts cancellation and broader material60. Whenever `P(cancel)>P(cancel OR ≥60min delay)`, apply the outcome-blind unique equal-L2 nearest nested pair `pCancel'=pMaterial'=(pCancel+pMaterial)/2`; otherwise **do not touch either probability**. The study retains all original model weights, calibration shifts, source hashes and raw scores, reports how often the mathematical contradiction is eliminated, and measures **both targets' original versus projected Brier, ROC AUC, AP, ECE, log loss, paired day-block descriptive Brier ranges, and fixed daily reviewer catches/false reviews/unknown labels** on exactly matched source-supported schedules. It does **not** fit on Q2 outcomes, invent a conditional-delay model or replace the customer scorer. **Important:** correcting a probability-order inconsistency does NOT guarantee that either output is calibrated, improves true advisor decisions, or qualifies the unavailable original T−2/T−6 source receipt. Full empirical source results remain **PENDING** until exact GitHub original-data pipeline succeeds.

This is a **subsequent scientific experiment**, not a reinterpretation of the verified negative/mixed 2/3/4-of-four committee findings. [Full actual source and test protocol](PILOT_Q2_NESTED_PROBABILITY_PROJECTION_2026_12_22.md).


## Final exact-source measured results — code finished and independent original evidence inspected

**Completed genuine official BTS 2026Q2 source+original-model experiment:** [Exact-head source CI #51048821186 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51048821186), job **157615413970**, source SHA `cfb1436f8cedc28298198ea19e7f0fd44170cbf8`. The complete previously-exposed **2026 April/May/June** original BTS files were downloaded fresh (95,238 selected per month, **285,714** total actual scheduled flight records); all **7 Python consensus tests and 3 Node source-calendar tests passed**. It loaded and hash-verified the **eight genuine 2025-fitted original models** from report SHA `2072a20e064d18dcc2e4167a40cb8701a85bd342e08fa85153364a316f566988`, and independently recovered **all eight original 2026Q2 calibrated Brier metrics with EXACT absolute difference 0** — no original model retraining or artificial comparison population. I downloaded and inspected original aggregate report artifact **#17541903591**, `actual-q2-model-consensus-report.json` SHA256 `1cac9e0e1019de244915cbe549104b413832bab0d913e9ba937365819bdaa8b4`. The separately tested exact-head [offline CI #51048821198 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51048821198) had **495 Node tests, zero failures** and the original collaborator/checkpoint preservation gates.

**Scientifically mixed/negative actual advisor-review outcome (NO model promotion):** On all **285,714** official exposed 2026Q2 schedules across **91** days, **233** had never-seen critical training origin/destination, and **1,706** had impossible cross-head probability `P(cancel)>P(cancel or delay≥60)` from at least one original algorithm (particularly **1,671 CatBoost**); **283,775** remained eligible for this research shortlist after explicit exclusions. At **28,608** daily top-10% review slots, cancellation reference logistic caught **1,097/3,292** cancellations with **27,511** known noncancellation reviews; 2-of-4 vote caught **1,100** with **27,508** false reviews (only +3 true catches); material60 reference caught **5,451/25,375** with **23,157** known false reviews, but 2-of-4 vote caught **5,430** with **23,178** known false reviews (**21 worse** at identical capacity). Stricter 3-of-4 reduced cancellation reviews to **22,085** (918 captures, 21,167 known false), material60 to **23,112** (4,582 captures, 18,530 false), *but also missed 179 more cancellations and 869 more material disruptions than the full-capacity logistic reference*. Unanimous 4-of-4 reduced reviews further but missed substantially more true events: cancellation **553** captures/11,781 reviews and material60 **3,359** captures/16,143 reviews. Neither consensus policy has demonstrated superior real customer utility, calibration, true as-of flight availability or future unseen predictive accuracy. **Do not select or deploy the committee** based on this already-viewed 2026Q2 retrospective analysis.

| Actual 2026Q2 same scheduled cohort | Reviewed at original 10% daily budget | Known real disruptions caught | Known false reviews | Known disruptions missed |
|---|---:|---:|---:|---:|
| Cancellation original logistic, critical unsupported/contradictions excluded | 28,608 | 1,097 | 27,511 | 2,195 |
| Cancellation 2-of-4 | 28,608 | **1,100** | **27,508** | 2,192 |
| Cancellation 3-of-4 | 22,085 | 918 | 21,167 | 2,374 |
| Cancellation 4-of-4 | 11,781 | 553 | 11,228 | 2,739 |
| Material60 original logistic, same exclusion | 28,608 | **5,451** | **23,157** | 19,924 |
| Material60 2-of-4 | 28,608 | 5,430 | 23,178 | 19,945 |
| Material60 3-of-4 | 23,112 | 4,582 | 18,530 | 20,793 |
| Material60 4-of-4 | 16,143 | 3,359 | 12,784 | 22,016 |

All comparison policies set their daily review-capacity **denominator from all scheduled flights**, not just known-label or model-supported flights. They then rank only 283,775 eligible schedules. Three-of-four and unanimous policies deliberately leave many of the 28,608 potential slots empty; the lower false-review totals are therefore **not matched-capacity risk superiority**. Their missed actual disruption events are essential to interpreting the tradeoff. The 2-of-4 committee did fill all daily slots and was not better for material disruption.

Original input dataset source byte SHA256 (public BTS report, no original CSV committed): April `71b1ac148bb7a344161b5eeb846aa662fae8d986b37025f8d8d92383b8c13ee7`, May `12470de43703fe0c23e25510b5af6e6e4e1d5d0aa55818dcc7d0f0b407801be8`, June `caf8ac533822bc40c11a3c56501ae95dfcba6aa0dde377637b8724cba5cb2aab`. Aggregate report contains only hashes and counts, no flight identities or original raw data. Model-source calibrated Brier parity is **exact across all eight** original fitted models. Head labels: cancellations 3,292 known, unknown 0; material60 25,375 known, unknown 1 (not converted to a negative).

### Original training support and target-head consistency

| Data-quality concern | Actual original 2026Q2 flights | Interpretation |
|---|---:|---|
| Origin not seen in original 2025 training | 110 | Needs no-confidence/source-support handling |
| Destination not seen in original 2025 training | 123 | Needs no-confidence/source-support handling |
| Carrier not seen in original 2025 training | 0 | Original cohort coverage, not all airlines or current availability |
| Route combination not seen in original 2025 training | 2,142 | Explicit feature missingness, not automatically disqualifying by the predeclared major-category rule |
| Any critical origin/dest/carrier unknown | 233 | Refuse research ranking in this study |
| Logistic cancellation > material60 probability | 79 | Nested target incoherence |
| LightGBM cancellation > material60 probability | 11 | Nested target incoherence |
| CatBoost cancellation > material60 probability | **1,671** | Largest source of contradictions |
| XGBoost cancellation > material60 probability | 20 | Nested target incoherence |
| Any independent-family nested contradiction | **1,706** | Abstain; do not silently relabel a contradictory model score as normal risk |
| Rankable after both conditions | **283,775 / 285,714 (99.32%)** | Historic original static source coverage, NOT original T−2/T−6 receipt coverage |

This is the most concrete evidence so far that our separately trained cancellation and broader delay models can be **probability-incoherent** even when trained on authentic static flight source data. The next scientifically useful work is to research probability nesting constraints and isolate the high-risk class changes using an earlier fit/calibration-only rule, then measure on independently later accepted sources before customer promotion. Do not adjust the rule from 2026Q2 observed outcomes.

**Decision: keep current existing research scorer, no automatic consortium/committee promotion, no customer-facing original-weight release.**


**Genuine new 2026Q2 original-source ML audit CI repair:** The initial original source run [#51048468669](https://github.com/HKcode22/ReplitTranvr/actions/runs/51048468669), job **157614223079**, failed **before downloading any new BTS originals**. All 3 Node source-protocol tests passed. Six of seven new synthetic Python tests raised the same **TypeError: comparing a Python list against an integer** in `actual_consensus_budget`: it accepted real NumPy original-model arrays but did not normalize synthetic list inputs before bounds validation. This was a genuine input-contract implementation defect, not evidence of poor model prediction, original source drift, deleted teammate files or unauthorized retrospective outcome access. **Fix implemented:** normalize each of the four predeclared family probability vectors with `np.asarray(values,dtype=float)` before checking score bounds and performing daily label-blind votes. The actual original-source job at the new fix commit is PENDING, and no consensus model accuracy improvement is claimed. Prior [exact-head offline CI #51048468405](https://github.com/HKcode22/ReplitTranvr/actions/runs/51048468405) **passed all 495 Node tests and original file preservation audits** at the failing source commit.


**New genuinely source-backed ML experiment implemented (exact-head CI PENDING):** Predeclared 2-of-4, 3-of-4 and 4-of-4 original-model agreement tests against the already-viewed official **2026 Apr–Jun BTS** schedule-first cohort, using exactly the **eight existing source-SHA-verified trained 2025 Logistic, LightGBM, CatBoost and XGBoost models**. Unlike previous 5 invented-case engineering tests, this study will score **285,714 real historical schedules**, audit each original model's saved fitted-probability/Brier parity and count source category support, logically contradictory cancellation vs broader material60 predictions, genuine known disruptions, missed events, known false advisor reviews and unknown outcomes. Each family makes a label-blind top-10% daily vote; stricter committee candidates may leave human review slots empty and therefore cannot be compared as equivalent-capacity improvements without also showing lost event capture. No new fit, calibration, outcome-based threshold selection, protected 2026 Jul–Oct outcomes, T−2/T−6 original source claim, real travelers, paid data or model promotion. The new original-data source workflow must actually succeed before presenting real observed committee scores.

**Existing verified baseline:** Original [21-month BTS training and 4-fixed-blend run #51031022842 SUCCESS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51031022842), model report SHA `2072a20e064d18dcc2e4167a40cb8701a85bd342e08fa85153364a316f566988`. In previously examined 2026Q2, **28,608** 10%-daily review slots from **285,714** schedules: cancellation logistic+XGBoost blend caught **1,121/3,292** known cancellations with **27,487 known false reviews**; material60 logistic+CatBoost caught **5,462/25,375** with **23,146 known false reviews**, whereas original logistic captured 5,453. Source qualification, external cohort validation and TravelPlex's opt-in trial remain unverified. The original exact-head preceding CI [#51039801391 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/51039801391) was 495/495 Node tests with peer and checkpoint preservation.

## Why this experiment materially advances the prediction work

Our fitted probabilities disagree even on five **invented** examples; that says almost nothing about how often flight analysts would see contradictory predictions or how many actual material disruptions a review policy would catch. The new code obtains a real, original, official postflight **April–June 2026** sample, computes **all four independently trained models for both separate target heads** on the same schedules, and directly measures those unknowns without changing the model. Using the previously exposed development cohort is a transparent descriptive error analysis, **not a clean unseen model validation**.

## Frozen experiment plan — no outcome-guided tuning

1. Download only 2026-04, 2026-05 and 2026-06 public original BTS files, preserve their SHA-256 digests and run the **same 95,238-schedule/month selection before label eligibility** used to create our real original 21-month fitted archive. No July–October or 2024 April protected records are opened.
2. Load all eight original 2025 models and the exact immutable source report SHA. Reconstruct the train-only nine-category encoder, use saved Jan–Mar 2026 calibrator shifts unchanged, and assert **all eight recovered original 2026Q2 Brier scores** match the old experiment to 1e−7. If source files were revised, **fail closed**, report drift and do not misrepresent a matched population.
3. For cancellation and material60 separately, have **each family choose its own top ceil(0.10 × all scheduled flights)** every calendar day. For every eligible schedule, count votes 0 through 4. Independently measure disagreement across both target probabilities, including impossible `P(cancel) > P(material)`.
4. A real original model is **not allowed to rank** schedules with a previously unseen training carrier/origin/destination or a contradictory original cancellation/material pair; both the original logistic ranking and agreement rankings must use the **same abstention eligibility** and the same all-scheduled daily slot denominator. Missing outcome labels are not treated as on-time.
5. Compare original logistic top-10% against three **predeclared** unfilled-review policies: at least two, three or four original families put the same schedule in their respective top-10% daily shortlists. Each policy is capped at the same daily budget; it **does not fill empty slots** with a lower-confidence candidate. Report slots filled, caught events, missed events, known false reviews, unknown reviews, actual fraction reviewed and denominator.
6. Do not choose a winner or new operational threshold using 2026Q2 labels. No current airline status, original issuance clock, passenger identity, ticketing, live waiver or automatic notification is inferred.

## Changed code, data and CI boundaries

| File | Actual engineering change | Evidence status |
|---|---|---|
| `scripts/export-pilot-exposed-q2.mjs` | New public three-month **source-first exporter** reused from original model `compactRow` and `loadPublicCsv`, verifies month fingerprint, fixed cap and original static tokens. Refuses other months, protected holdouts and changed sampling. Raw CSVs remain in temporary CI workspace, not Git or artifacts. | Exact GitHub source CI pending |
| `scripts/test-export-pilot-exposed-q2.mjs` | Source-free Node tests for exact 2026Q2 months, no Jul–Oct, original nine columns and unknown target preservation | New CI pending |
| `scripts/pilot_consensus_reviewer.py` | Independently reloads eight original model weights and fixed earlier calibration; computes matched original-source Brier parity, train-only unseen category counts, nested target inconsistency and fixed 2/3/4-of-four all-scheduled reviewer outcomes. Only publishes aggregate science, not original per-flight identities. | Actual original-data outcome pending |
| `scripts/test_pilot_consensus_reviewer.py` | Synthetic regression for exact daily k, unfilled slots, unknown reviewed outcome, abstention, row-order permutation, label-blind votes, duplicate identity/invalid risk, frozen train-only categories | New Python CI pending |
| `.github/workflows/pilot-original-consensus-audit.yml` | New independently triggered official-source/CPU science workflow, no model retraining. Archives only aggregate JSON, no BTS source flight records or trained model binaries. | New source run pending |
| `.github/workflows/verify.yml` | Adds all new Python/Node syntax checks to every short exact-head pilot regression | New offline run pending |
| `governance/TIERS/REGISTER.md`, `checkpoints-progress` and `docs` | Documents actual real benchmark provenance, model no-promotion, code test evidence, date-organized handoff and true TravelPlex remaining acceptance | New commit CI pending |

## What will count as positive or negative evidence

| Result | Interpretation |
|---|---|
| Source/Brier parity succeeds | We reproduced old **exact original trained-weight scores** on the same official exposed development study, useful for trusted error analysis |
| Many critical unknown schedule categories | Model support is limited; document which source field and how many schedules are ineligible rather than showing a confident low risk |
| Many impossible nested risk heads | Separately fitted classifiers need scientific coherence review; do not deploy risk cards with contradictions |
| Consensus reduces known false reviews | This is operationally interesting **only if** captured disruptions, missed events and reduction in advisor review slots are all reported |
| Consensus loses most known disruption events | Negative result: do not claim a more useful advisor policy because fewer alerts were shown |
| Exact source validation fails | Document source revision or identity/label drift; do not relax the match threshold or peek at reserved outcomes to manufacture a win |
| Any retrospective lift | Already-viewed study only, not independently validated future T−2/T−6 predictions or licensed live partner use |

## TravelPlex and research boundaries

The real partner decision still requires original airline-issued/received departure schedule and source clocks at T−2/T−6, a permissioned 4–5-traveler opt-in shadow cohort, reliable real current waiver/ticket policy/seat availability and supervised advisor actions. This study does not request partner private records, does not replace Mahid's and Almurtada's original models, and does not trigger paid collection or an outbound traveler message.

**Final model decision remains RESEARCH ONLY / NO PROMOTION until independent later data and original source rights/clock evidence.**
