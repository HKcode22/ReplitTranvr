# Travnr Pilot — reproducible engineering and model evidence report (December 21 PST)

## Genuine original BTS advisor utility vs same-day random measured (December 22 Pacific)

Beyond raw AUC/Brier, independently inspected original [four-LightGBM source artifact #51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816) across 5/10/20% **all scheduled** daily review budgets. Actual 23-feature baseline 10% review finds **1,126/3,292 cancellations (34.20% recall) against 329.57 expected by same-day random (3.42×), but makes 27,482 known false reviews and misses 2,166 cancellations**. Material60 finds **5,350/25,375 (21.08%) vs 2,540.63 random expected (2.11×), with 23,258 known false reviews and 20,025 missed events**. This explains where the original model *does* rank better than random, while showing why it is not customer ready and the new 34-feature challenger remains worse. Added real-source pinned aggregate utility code, five tamper tests and dedicated GitHub CI; new exact-head run pending. [Owner-readable original review-utility report](../docs/PILOT_ORIGINAL_BTS_REVIEW_UTILITY_2026_12_22.md). No protected future cohort, model promotion, provider spend or teammate weight changes.

## New actual original BTS 4-model LightGBM research CLOSED — measured 34-feature challenger worse (December 22 Pacific)

The genuine original 21-month BTS [fit #51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816) **SUCCEEDED**, four actual `model.fit` calls (67.5115 seconds combined), 12,148,251 original monthly rows scanned, 1,999,998 sampled schedules, source [artifact #17637609487](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816/artifacts/17637609487). Independently downloaded original artifact: ZIP SHA256 `c7d84648fe78aed20fa236938aa90c5cc233f711813e0e24413e3b7598b78215`, JSON SHA256 `8ece801063575f3e0d9ae0a76d6f66997c128a8fb94aebdc6185f027cf209a53`, independently checked original 21-month source, target labels, 120-day train-only features, 23/34 model metrics and full 91-day reviewer accounting. Same-flights Q2-2026 exposed comparison: cancellation raw Brier **0.01123747 (23) vs 0.01124563 (34)**, AUC **.739991 vs .734098**, AP **.040773 vs .039131**, 10% event catches **1126 vs 1059 (−67)**. Material60 raw Brier **.07809814 vs .07816500**, AUC **.683987 vs .683837**, AP **.170431 vs .169673**, catches **5350 vs 5329 (−21)**. **BOTH 34-feature models worsen all core raw metrics and ranking utility. Reject and archive challenger; no model promotion or repeated tuning on exposed Q2.** New [full measured source/evaluation/negative research report](../docs/PILOT_LAGGED_120D_ORIGINAL_SOURCE_VERIFIED_RESULTS_2026_12_22.md), plus standalone original-artifact GitHub CI audit authored; its new exact-head run remains pending. Original weights and teammate code preserved; TravelPlex `customerReady=false`.

## Original seven-day 64-model original-source artifact independently read back — December 22 Pacific

Downloaded genuine [successful original BTS+FAA+issued IEM TAF workflow #51077165484](https://github.com/HKcode22/ReplitTranvr/actions/runs/51077165484) artifact #17555008273, ZIP SHA256 `dbd3671a5f50408d1f6e84ed48700b0adb2052348929f065cdf09bd2270bc2b0`; 14,764 distinct original April 1–7 schedules (597,919 official BTS original month rows scanned), 8,325 fitting, 2,173 validation, 4,266 exposed comparison schedules. Independently examined original 64 fits (4 algorithms × 4 feature groups × 2 targets × T−2/T−6), fixed 428 advisor slots, plus separate source coverage census. The selected original FAA+TAF ExtraTrees material60 T−2 candidate caught **41 vs 24** historical events for same-algorithm STATIC, out of **256** known material events, while AUC **0.523 vs 0.541** (worse); at T−6, validation-selected LightGBM material60 caught **21 vs 21**, with **worse** Brier than its static control. Both original source and evaluation were already examined; **no model promotion or prospective uplift claim**. Strict archived issued TAF proxy T−2 coverage 12,700/14,764 = 86.0%; **real original receiver timing unavailable**. See [audited original 64-candidate research report](../docs/PILOT_SEVEN_DAY_64_FIT_VERIFIED_SOURCE_DECISIONS_2026_12_22.md).

Added ZIP/JSON byte-pinned, source-free 64-fit study auditor and offline integrity/corruption tests; the new exact-head CI is pending when authored. Continue genuine source-time and future unseen calendar engineering, stop tuning exposed April 6–7. Mahid/Almurtada originals retained, customerReady=false. [New immutable checkpoint](2026-12-23/2026-12-23T05-42-56-192Z-4abb372d0355.md).

## Independently audited recency research completed — December 22 Pacific

[Original successful source run #51249341377](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377) (source SHA `996716d519f302f931dc5d0c680917373fefc28b`) produced genuine six-fit original BTS aggregate [artifact #17629392163](https://github.com/HKcode22/ReplitTranvr/actions/runs/51249341377/artifacts/17629392163). Downloaded ZIP SHA256 `859f560c20af07cf21502d3dbaa8c72339b2872815afdb029a7ff58212ff6eef`; report JSON `d0b0b2cdf554a04c6ec943b83f8f7ec07f165ccd561afae960344d9813c39243`; label-census JSON `464074bc554cc29fe9d0f25392df5d42a15f498c40e8afc6798b057d1e7614a8`. Pinned SHA, independent census and all comparisons passed source-free audit on downloaded source artifact; four local adversarial tests passed.

- Same 23 retrospective schedule/history features and 21 source months. Cancellation trained on 1,142,856 known flights/16,931 events, 285,714 Q1 calibration, 285,714 exposed Q2 comparison. Material60 trained 1,142,855 known flights/106,517 events, 285,713 calibration and 285,713 exposed comparison; one unknown excluded in each material60 split.
- At matched all-scheduled daily 10% capacity, 28,608 review slots: cancellation known event catches UNIFORM 1,126; 90-day 1,026; 180-day 1,057. Material60 UNIFORM 5,350; 90-day 5,296; 180-day 5,349. Every weighted alternative catches fewer events, despite some very small calibrated Brier improvements. All weighted AUC/AP deteriorated against UNIFORM.
- Q1 2026 intercept calibration **worsened Q2 calibration** against raw fitted predictions. Higher Q1 event prevalence than exposed Q2 is directly observed; the cause is not independently proven. Do not select raw-vs-calibrated based on exposed Q2.
- **Decision:** archive this fixed-recency direction as mixed/negative. Stop repeated hyperparameter/half-life tuning on exposed Q2; redirect toward legitimate T−2 airline schedule, verified aircraft/status availability, improved operational feature coverage, truly fresh fixed evaluation and validation-only calibration policy. No model promotion, customerReady=false.

[Detailed verified comparison](../docs/PILOT_FIXED_RECENCY_VERIFIED_RESULTS_2026_12_22.md). The current commit adds an independent offline auditor and four tamper regressions; its CI is pending at the time of authoring. Previous exact-head [offline #51252586927](https://github.com/HKcode22/ReplitTranvr/actions/runs/51252586927) 520/0 and [team synthetic #51252586932](https://github.com/HKcode22/ReplitTranvr/actions/runs/51252586932) 71/0 both passed.

## Six real recency fits completed; postfit census failed (December 22 Pacific)

[Original source CI #51242130269](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242130269), triggering SHA `ce39d147e542378e5c327b4b3d7f9393efec0f01`, job 158280868729: source acquisition and all six fits SUCCESS; postfit verification FAILURE at line 10 (`knownRows.train == 1142856`); aggregate upload skipped, no artifact. The 1,142,856 is the schedule count, not a guaranteed known-label count for every head. Existing label contract explicitly excludes unknown cancellations/operated delays. The precise per-head unknown count is not recoverable from that failed report; do not guess.

| Head | Weight | Logged calibrated Brier | Logged AUC | Fit seconds |
|---|---|---:|---:|---:|
| Cancellation | Uniform | .01145284 | .73999119 | 14.4511 |
| Cancellation | 90d | .01148510 | .73148255 | 17.5833 |
| Cancellation | 180d | .01143455 | .73643246 | 17.4295 |
| Material60 | Uniform | .07950909 | .68398707 | 14.9018 |
| Material60 | 90d | .07937411 | .68157882 | 16.9982 |
| Material60 | 180d | .07939009 | .68320174 | 17.2727 |

Logged results only, not independently verified artifact results; 98.6366 seconds total measured fitting; all weighted variants lower AUC; slight Brier improvement for 3/4 weighted variants, one worse. No AP/ECE/capture or uncertainty claims without artifact. No promotion, no new tuning on exposed 2026Q2. Repair adds independent CSV label/event census for all approved months/splits and fit/calibration/comparison metric reconciliation; preserves exact schedule cap, existing source/chronology checks, unknown outcomes and failure-only aggregate evidence. Two new source-free test methods (including tampering cases); exact new CI pending. A single unchanged-protocol rerun is justified to recover missing aggregate evidence, not a new optimization.

Exact parent offline [#51242948064](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242948064) SUCCESS; combined team synthetic [#51242948015](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242948015) SUCCESS. No new pilot-targeted PRs found in latest search; no teammate source/weights altered. CustomerReady remains false; Stage A synthetic only, authentic operational/aircraft assignment receipts and independent outcomes still missing. [Recency protocol and failure record](PILOT_FIXED_TEMPORAL_RECENCY_EXPERIMENT_2026_12_22.md).

**Scope:** exact repository `HKcode22/ReplitTranvr` branch `pilot`, verified original GitHub Actions runs and downloaded source aggregate artifacts as of 2026-12-22T01:42:06.255Z (UTC, corresponding to December 21 PST). **Evidence is versioned**: a prior successful experiment remains true for its pinned source SHA even when a later feature-source implementation is under test. This report does not assert qualified real-time prediction, actual partner adoption or production deployment.

## Executive answer: what has actually improved?

The six-airport original archived FAA and IEM METAR feature experiments **did improve retrospective research discrimination and Brier loss** compared with their own **same-flight** static CatBoost comparator; the FAA model has a notably stronger discrimination signal than weather alone. **However, expected calibration error (ECE) got worse**, and original FAA signatures and IEM historical observations are NOT independent network receipt timestamps for true 2h decisions. There is no qualified live TravelPlex prediction-model release. The larger 21-month extra-calendar/old-bank 28-feature LightGBM experiment **did not beat the original 9-column static baseline**, despite 1.14m trained flights. The 34-month original hashed baseline exhibits 34.43% distinct-token bucket collisions; an isolated true original-source hash-width experiment is now implemented but not graded yet. The synthetic advisor workflow **has** passed independent saved-model live localhost CI and can be demonstrated with fictional itineraries.

## A. Population accounting — don't mistake scans, encoded columns, horizons or passengers for independent flights

| Source-backed experimental population | Original raw source | Trained (per target where known) | Calibration | Development comparison | Protected later outcomes |
|---|---|---:|---:|---:|---|
| [34-month public BTS source #50782161757 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757), original [artifact 17434651430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757/artifacts/17434651430) | **20,002,715 BTS rows scanned** in 34 original Jan2024–Oct2026 monthly files; 800,000 deterministic sample retained | **563,258 cancellation** / **563,257 material60** (2024–25) | Not separate; Jan–Jun26 used as development validation | **139,710** Jan–Jun26 | **97,032 Jul–Oct26 schedule-only rows; outcome columns masked at ingestion** |
| [21-month original source #50797705417 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797705417), [artifact 17438389050](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797705417/artifacts/17438389050) | 2024 Jan–Mar **285,714 earlier historical schedule reference**; 2025 and Jan–Jun26 official BTS; selected 21 month subset, not full 20m fitted | **1,142,856 cancellation / 1,142,855 material60** in 2025 | **285,714 / 285,713** Jan–Mar26 | **285,714 / 285,713** Apr–Jun26 | 2026 Jul–Oct NOT used by this study |
| [Six-hub FAA original #50801600429 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50801600429), [artifact 17439260893](https://github.com/HKcode22/ReplitTranvr/actions/runs/50801600429/artifacts/17439260893) | 10 selected BTS months, **25,225 FAA event** and **59,555 operations-plan** historical Parquet rows; same 6 airports | **104,438** 2025 subset | **78,004** Jan–Mar26 | **80,734** Apr–Jun26 | No Jul–Oct26 labels |
| [Six-hub METAR #50796014203 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796014203), [artifact 17436833705](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796014203/artifacts/17436833705) | Same 10 BTS months and **60 actual historical IEM station-month source records** | **104,438** | **78,004** | **80,734** | No Jul–Oct26 labels |

**Definitions:** Cancellation = confirmed BTS reported canceled flight. **Material60** = canceled OR operated departure delay at least 60 minutes; unknown and invalid labels are excluded from each head rather than mapped to on-time. The 163 **distinct union** of archived v2/v3 LightGBM feature names is **not** the input width for these experiments: 9 (static) / 21 (FAA) / 27 (IEM) / 39 (joint preliminary). Four horizon representations per underlying flight are NOT four independent flights.

## B. Full matched six-hub original research grade — historical T−2 and T−6 proxies

Both original FAA and IEM weather experiments evaluated **80,734 exact same-population April–June 2026 BTS flights**: **1,306 cancellations** and **8,371 material60 events**. Each independently compared to its own 9-column static CatBoost baseline. The April–June comparison has been repeatedly inspected by the project; this is exploratory retrospective model selection evidence, not a pristine untouched future test.

| Label (historical proxy) | Static ROC AUC | FAA-only ROC AUC | IEM weather ROC AUC | Combined FAA+IEM AUC* | Static Brier | FAA Brier | IEM Brier | Combined Brier* |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Cancellation T−6 | .60268 | .76234 | .69427 | **.79241*** | .016062 | .015535 | .016037 | .015310* |
| Cancellation T−2 | .60268 | **.81123** | .73936 | **.82981*** | .016062 | .014703 | .015675 | .014677* |
| Material60 T−6 | .64817 | .70697 | .68407 | **.71562*** | .090725 | .085773 | .089017 | .085252* |
| Material60 T−2 | .64817 | **.73094** | .70264 | **.73982*** | .090725 | .081422 | .086678 | .080723* |

* **Combined entries are PRELIMINARY logs**, NOT a fully verified artifact: original [joint #50802719061](https://github.com/HKcode22/ReplitTranvr/actions/runs/50802719061) fitted all 14 models and then **FAILED its postfit JSON key check**. A repaired later full-source run must pass and publish artifacts before calling joint model verified. The FAA and weather individual results come from separately completed PASS artifacts; **new FAA source ambiguity quarantine is still subject to actual-source rerun**, so prior reported AUC is not claimed to represent its newly changed features.

### How accurate are these probabilities, not just ranking?

**ECE is a calibration diagnostic where LOWER is better.** On the same T−2 six-airport retrospective comparison: cancellation STATIC ECE **.00749**, FAA **.01693**, IEM **.01095**; material60 STATIC **.00711**, FAA **.03124**, IEM **.01745**. Every added dynamic research source worsened this ECE despite improving Brier and AUC. Thus the original model is **not proven well calibrated for a traveler-facing risk percentage**, and no source model is promoted to an alert or actual waiver decision.

### Advisor-capacity result from *exact same historical flights*

These are *simulated*, ranked reviews on **8,035 of 80,734** flights chosen at a fixed top-10%-per-service-day review capacity, not actual TravelPlex advisor interventions or value saved:

| Label, true events in comparison | Static captured / 8,035 | Weather captured / 8,035 | FAA captured / 8,035 | FAA extra vs static | FAA false reviews |
|---|---:|---:|---:|---:|---:|
| Cancellation, 1,306 positive | **241** | **414** | **636** | **+395** | **7,399** |
| Material60, 8,371 positive | **1,631** | **2,168** | **2,385** | **+754** | **5,650** |

The FAA model caught 754 additional material-disruption events versus static for the same 8,035 hypothetical reviews, while the IEM weather model caught 537 more. Still **5,650 FAA-ranked material reviews were false alarms**, and only **2,385/8,371 = 28.49%** of material events were captured at this capacity. We must evaluate advisor workload, false alarms and intervention lead time before claiming customer benefit.

## C. The 21-month new-feature experiment is a genuine negative result

Original [source-backed 8 new LightGBM fits #50797705417 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797705417) compared **24/37/38/51** input columns, including 15 public date/cyclical features and 13 genuinely earlier 2024 schedule-bank features, against the same-population existing 9-field static LightGBM. All new variants had source-negative tests and 2024-only reference measurements; source feature missingness was reported zero, **which does not imply good predictive generalization**.

| Model; same Apr–Jun 2026 comparison | ROC AUC | Average precision | Brier |
|---|---:|---:|---:|
| Cancellation — old STATIC 9 fields | **.73720** | **.04084** | **.011440** |
| Cancellation — best new AUC CALENDAR_BANK 37 fields | .73065 | .03134 | .011794 |
| Material60 — old STATIC 9 fields | **.68321** | **.16954** | **.079519** |
| Material60 — best new AUC CALENDAR_HIST 38 fields | .67987 | .16196 | .079916 |

**Reason worth investigating, not assumed:** 2025 cancellation prevalence **1.48%** (16,931/1,142,856), Jan–Mar26 **3.27%** (9,344/285,714) calibration, Apr–Jun26 **1.15%** (3,292/285,714) comparison. A calibration intercept fitted to unusual Jan–Mar prevalence may degrade Brier in later lower-prevalence months. Example: new 24-field cancellation RAW comparison Brier **.011427**, Jan–Mar intercept-CALIBRATED Brier **.011801**. But changing calibration based on repeatedly seen Apr–Jun is NOT a valid new prospective model certification. The original 23-field frozen historical benchmark sometimes slightly improved on 9 static; this negative result applies specifically to **these eight new 24–51-field candidates**, not all historical features in general.

## D. Source quality and timing: why promising FAA metrics may be misleading

The archived [FAA original source quality CI #50723155003 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003), [artifact 17404294958](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723155003/artifacts/17404294958), revealed **7 conflicting airport/family/claimed-minute groups across 216 airports**, **1,418 FAA event rows with missing end timestamp**, and **11 with end before start**. Original source signatures have minute precision and lack immutable advisory IDs, so a derived row's last Parquet order cannot establish whether an advisory was active. Source conflict quarantine is now implemented: ambiguous signed source groups yield UNKNOWN original FAA features at affected historical cutoffs rather than picking a random `on` or `cnx`. [Current code and tests](../scripts/pilot_six_hub_faa.py); [plain-English audit](PILOT_FAA_SIGNATURE_AMBIGUITY_GUARD.md). Actual six-hub affected group count and post-quarantine results are pending the genuine original-source CI.

On the earlier successful FAA original study, **52,342 / 80,734 = 64.83%** of comparison flights had **no archived signed FAA notice in prior 24h**. Absence of archived source is NOT confirmed no restriction; it may reflect archive completeness, airport/time sampling and original data availability. The FAA sender signature is not an independently recorded HTTP `received_at`, and the BTS final published schedule may have been revised after the claimed T−2/T−6 cutoff. The IEM observed METAR time is historical observation, not proof of actual Travnr original receiver availability. Source temporal shortcuts could inflate apparent model skill. No user-owned paid UV022 source is mixed into pilot.

## E. The 34-month static model's 34.43% hash-token collision risk — now tested separately

Original 34-month actual train-only model artifact [17434651430](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757/artifacts/17434651430) reported **7,567 distinct train-only schedule tokens**, only **4,962 distinct hashed 8,192-wide model positions**, **2,605 distinct token positions collided = 34.43%**. This is a real feature encoding issue distinct from new FAA or IEM sources. The new [isolate-width workflow](../.github/workflows/pilot-34month-hash-widths.yml) fits **8,192, 32,768, 131,072** widths on identical *actual 34 months and exactly the same original 800k sample*, in two heads, with original 8,192 whole-weight SHA parity as a hard gate. [Experiment implementation and rationale](PILOT_34MONTH_HASH_WIDTH_COLLISION_STUDY.md). This may reduce collisions, but no benefit is claimed until original GitHub source CI completes. The historical registered TravelPlex preview model and peer 163-feature names are untouched.

## F. CI triage by actual process stage (not a green/red guess)

| Evidence | Actual outcome | What it verifies; what it does not |
|---|---|---|
| [#50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) | PASS | Official 34-month source scan, 800k sample and separate 9-static-target fits; not 20m training flights or live T2. |
| [#50797705417](https://github.com/HKcode22/ReplitTranvr/actions/runs/50797705417) | PASS | Full original 21-month source audit + eight new 28-feature variants fitted, **no lift**; original 2026 Jul–Oct protected. |
| [#50796014203](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796014203) | PASS | Six-hub real archived IEM source and six fitted models, retrospective uplift; not live receiver. |
| [#50801600429](https://github.com/HKcode22/ReplitTranvr/actions/runs/50801600429) | PASS | Original archived FAA signed-source research, six CatBoost fits and artifact; before new same-minute ambiguity guard. |
| [#50802719061](https://github.com/HKcode22/ReplitTranvr/actions/runs/50802719061) | FAIL AFTER FITS | All 14 source-matched genuine model fits ran; final CI referenced wrong JSON boolean and failed before artifact. Repaired field in later commit. |
| [#50945317352](https://github.com/HKcode22/ReplitTranvr/actions/runs/50945317352) | FAIL in checkpoint guard | Previous progress file had incorrect heading, not a model issue. Corrected checkpoint-only commit; [#50945740446](https://github.com/HKcode22/ReplitTranvr/actions/runs/50945740446) then PASS. |
| [#50945843334](https://github.com/HKcode22/ReplitTranvr/actions/runs/50945843334) | FAIL in synthetic FAA tests | Two added tests wrongly unpacked helper's source index instead of raw event/plan frames; source test corrected, new [#50946366515](https://github.com/HKcode22/ReplitTranvr/actions/runs/50946366515) offline PASS. |
| [#50803062027](https://github.com/HKcode22/ReplitTranvr/actions/runs/50803062027) | PASS | True registered **historical 15m composite** BTS model localhost + five-case fictional TravelPlex advisor workflow, two safe JSON receipts; not real partner alert feed. |
| [#50946666888](https://github.com/HKcode22/ReplitTranvr/actions/runs/50946666888) | PASS | New hash-width algorithm/model metric parity tests, not the expensive 34-month source-trained result. |

Original new full-source FAA, joint, hash-width workflows run independently in GitHub: [FAA](https://github.com/HKcode22/ReplitTranvr/actions/workflows/pilot-six-hub-faa.yml), [Joint](https://github.com/HKcode22/ReplitTranvr/actions/workflows/pilot-six-hub-joint-faa-metar.yml), [Hash widths](https://github.com/HKcode22/ReplitTranvr/actions/workflows/pilot-34month-hash-widths.yml). Their statuses must be read from the actual latest workflow attempt and original artifact, not assumed from this frozen report's preparation time. Cancelling a pending workflow because a newer branch push replaced it is not the same as a failed model fitting.

## G. What TravelPlex can actually receive today

**Demonstration yes:** [Registered original synthetic TravelPlex proof #50803062027 PASS](https://github.com/HKcode22/ReplitTranvr/actions/runs/50803062027), [artifact 17438563173](https://github.com/HKcode22/ReplitTranvr/actions/runs/50803062027/artifacts/17438563173) contains real inspected JSON readback of the old registered historical model and **2 fictitious itineraries, 3 scheduled legs, 5 fictional advisor priority scenarios, and 3 synthetic ticket-rule checks**; no real airline status or authorized customer mailbox, no booking. This is the fast, safe demo story; clearly label it research-only.

**Genuine customer alert service no:** No independent live issued/received T−2 source timestamps and airline published schedule version, no validated model weights for real service, no truly new prospective labeled 2h performance, no authorized partner PNR/mailbox/waiver/fare/seat verification and no customer benefit vs existing workflow. A full partner-ready 2h product should not be declared simply because historical AUC exceeded .8. The next scientifically meaningful decisions are source-clock qualification, production-safe abstention on missing/ambiguous FAA, prospective evidence and advisor false-alert economics. New paid aviation providers and GPU are **not** immediate engineering prerequisites for the already authorized public BTS+FAA+IEM historical research.

**Original references:** all CI IDs, artifact IDs, source train/validation counters, original data source archive SHA and executable GitHub scripts are linked above. This report is a **reproducible research and implementation status**, not a forecast service certification or commercial contract.


## Verified late-December 21 CI readback correction

[Full real-source 14-fit original FAA+IEM matched study #50945317469 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50945317469), original [artifact 17501950478](https://github.com/HKcode22/ReplitTranvr/actions/runs/50945317469/artifacts/17501950478), *before new FAA signed-minute conflict quarantine*. Material T−2 joint ROC AUC .73982 vs static .64817 and Brier .080723 vs .090725, but ECE .03031 vs .00711; importantly at LAX material subgroup AUC **decreased** .62046 static to .61705 joint. Thus aggregate improvement does not mean all airports improve, and calibration remains worse. [Real full 34month hash-width #50946666897 PASSED](https://github.com/HKcode22/ReplitTranvr/actions/runs/50946666897), [artifact 17503265621](https://github.com/HKcode22/ReplitTranvr/actions/runs/50946666897/artifacts/17503265621): cancellation AUC 8192 .68492, 32768 .68617, 131072 .68623; material .63136/.63114/.63081. While hash collisions shrink from 2605→813→207, this is negligible or negative predictive improvement. No qualified new customer model. Post FAA conflict source QA #50946366586/#50946366487 failed at mixed census counters, fixed now and re-run pending.
