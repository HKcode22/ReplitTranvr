# Travnr pilot: independent technical audit and owner learning guide

**Snapshot:** 2027-01-01 19:21:54 PST / 2027-01-02 03:21:54 UTC, commit [53a4c1a222b1](https://github.com/HKcode22/ReplitTranvr/commit/53a4c1a222b13e183d7bf44ec0066f6d100b0c02). Audit performed January 1 Pacific, immediately after that revision. Branch: pilot only. **Status: research prototype; LIVE_CUSTOMER_HOLD.** This is an explanatory audit, not a governing plan, model promotion, permission to collect data, or deadline change. No implementation, model, existing checklist, experiment or teammate work was changed.

## 1. What we are building, and why
TravelPlex needs a way to decide which booked operating flights deserve an advisor's attention before disruption, with useful reasons, uncertainty, actual source freshness, connection context and verified rebooking/policy information. We are not promising to know the future or automatically rebook anyone.
- L0: historical/synthetic advisor preview (software evidence exists).
- L1: consented 4–5 traveler shadow feasibility trial; real licensed sources, secure booking intake and advisor approval required. Too few travelers to establish forecast accuracy.
- L2: validated live product with independent prospective outcomes and agreed operational/commercial terms. Not ready.
See [product direction](COMBINED_PRODUCT/PRODUCT_DIRECTION.md) and [execution plan](COMBINED_PRODUCT/EXECUTION_PLAN.md).

### Targets and time horizons
| Output | Label | Why |
|---|---|---|
| Cancellation | 1 if cancelled, otherwise 0 for eligible known outcomes | Rare, expensive disruption |
| Material60 | 1 if cancelled OR noncancelled gate departure >=60 min late | Main advisor triage target |
| DOT | arrival >=15 min late OR cancellation OR diversion | Different legacy/supplementary question |
| Connection | probability-like historical late-arrival lookup at specified layover | Not an independently validated missed-connection probability |
| Conditional severity / ETA | distribution of delay for operated flights; real arrival/connection requires independent truth | Research/open, not the primary candidate |

Cancellation is nested within Material60 on a common eligible roster. DOT and Material60 are not nested. A cancellation is not zero delay; a diverted/unknown outcome needs a distinct policy. A prediction horizon (2h, 2.5h, 6h, 6.5h, 24h) is time BEFORE scheduled departure; it is not predicted delay length. T120 and T150 are different and cannot be claimed interchangeable.

## 2. Two distinct systems, not a single model release
**Official V3.1 shadow:** [release declaration](PILOT_OFFICIAL_SHADOW_RELEASE.json) has customerReady=false, no review key/promotion evidence. [V3 manifest](../models/combined/v3/manifest.json) lists LightGBM for DOT, cancellation, Material60 at 2/6/24h (9 heads); 24h uses V2 weights. Manifest reports Oct 2025–Aug 2026 training, Sep 2026 isotonic mapping; 2/6h Apr/Jun 2026 comparisons as described by original authors, not independently reconstructed fit rows. V3.1 is an inference policy with FAA-plan quarantine, not nine extra fits. JavaScript scoring: [combined-model.mjs](../server/ml/combined/combined-model.mjs). This remains the official incumbent.
**Research Python system:** saved candidates below, not promoted. Uses 2025 historical timetable, archived FAA/meteorology and simulated observable status. [Model guide](../docs/guide/MODELS.md), [scorecards](../docs/PILOT_SCORECARDS.md).

| Package | Target | Candidate features | Reference features | State |
|---|---|---:|---:|---|
| [X71](../models/candidates/pilot-x71-forecast-material60/model.json) | Material60 T150 | 118 | 76 | forecast-rich; historical replay passed |
| [X56](../models/candidates/pilot-x56-material60/model.json) | Material60 (2.5h study) | 90 | 76 | no TAF; replay passed |
| [X81 M60](../models/candidates/pilot-x81-runnable-material60/model.json) | Material60 | 23 | 9 | no FAA or weather; replay passed |
| [X81 cancel](../models/candidates/pilot-x81-runnable-cancellation/model.json) | cancellation | 23 | 9 | ranking only |
| [X65](../models/candidates/pilot-x65-connection/report.json) | connection proxy | lookup table | flat baseline | useful for 45–90 min, not validated missed connection |
| X71 T390 | Material60 | measured | — | no saved serving package |
| X84 | nationwide status-only | different schema | — | CI artifact ~238 MB; not served/replayed |

Each of the first four manifests contains 3 model files and 3 mapping entries: reference CatBoost, candidate CatBoost, candidate LightGBM. Therefore four saved packages, 12 model-file entries and 12 calibrator-map entries (not necessarily 12 distinct weights or fits). This is not the number of experiments. The older [model inventory](../checkpoints-progress/CURRENT_MODEL_INVENTORY.md) documents 31 combined stored weight files, 28 unique blobs, plus nine October candidate weight files (six additional distinct blobs) at its dated census; 334 provisional cumulative fits at Dec 28, not a verified current lifetime total. Mahid later added other shadow artifacts. Do not combine stale and current counts to invent a total. There are zero independently accepted customer models.

### What combining actually means
1. A tree asks successive feature questions (e.g., wind, origin, airline, observed delay fraction); leaf scores are added across many trees by gradient boosting. CatBoost handles categorical patterns with leakage-aware encodings; LightGBM is an efficient tree ensemble with a different implementation.
2. Candidate members output probabilities; each is calibrated on a separate May–June sample. In [pilot_candidate_scorer.py](../scripts/pilot_candidate_scorer.py) the code explicitly calculates (mapped_cat + mapped_lgb)/2. Example: .20 and .30 -> .25. Averaging can reduce error if mistakes differ, but is not automatically better. With no usable status the reference replaces the average.
3. Routing is NOT averaging packages. [pilot_scoring_service.py](../scripts/pilot_scoring_service.py) evaluates sets, prefers those with usable status, then configured richest-first order, fills targets from first eligible result. X71 -> X56 -> X81 or refusal; cancellation can be supplied by a different set. The full combinations and routing superiority are not proven. Fresh status snapshot max age is 30 minutes in service; cannot use caller-supplied today/usually-inbound fields or direct TAF features. It checks identity and support, and exposes fingerprints/refusal reasons.
4. Combining targets is different again. P(cancel)=.12 and P(M60)=.28 are possible because cancellation is included in M60; do not sum them. A conceptual coherent model could calculate P(M60)=P(cancel)+(1-P(cancel))*P(60+ departure delay | operated). Cross-package routing needs an end-to-end consistency check; ranking-only cancellation must not be represented as validated probability.

## 3. Data and model pipeline
| Source | What we actually use | Evidence/limit |
|---|---|---|
| BTS monthly airline on-time ZIP/CSV | Operating carrier, origin/destination, schedule, actual gate delay, cancellation, tail and observed historical status; labels and timetable | 2025 six-hub candidates; X84 excludes sealed Apr24; BTS publication delayed, cannot be live status |
| FAA advisory archives | Ground stop/delay program notices, airport and peer network counts, event age | 2025 plus some Dec24 and Jan–Mar26 in earlier E04; archive issue time not actual receipt; operations plans quarantine until qualified |
| IEM METAR | wind/gust, visibility, temperature/dew, observation age and trends, peer/destination weather | Destination coverage incomplete; archive clocks not actual received-at |
| IEM TAF | winds, ceiling, visibility, precipitation, snow/ice, thunder, temporary overlays and age | Full reader corrected after X22; 2025 six hubs; issuance proxy only |
| NOAA/NWS | Current weather and Mahid LAMP forecast shadow work | Not the same as archived IEM TAF candidate; separate serving inputs |
| AeroDataBox | Paid actual flight status/airport boards in teammate live work | Python candidate feed not connected/qualified; no new calls in this audit |
| FAA aircraft registry | Aircraft type/age in live server | Not in these Python candidate manifests |
| Real agency data | None used for training/real candidate proof | Synthetic booking adapter only |

Typical 2025 candidate role split: Jan–Apr fit, May–Jun calibration, Jul–Aug and Sep–Dec retrospective diagnostics (already exposed, not fresh blind tests). 53,507 / 106,564 evaluation flights; 7,214 / 9,750 M60 events; 938 / 1,462 cancellations. Six-hub cohort not national coverage. Same-day status features use known earlier departures, not future actual delay; census counts all eligible hub departures for context, distinct from sampled training/evaluation flights. Usual inbound uses historically frequent predecessor mapping, not guaranteed tail assignment. Simulated status assumes the provider would have reported it at the cutoff; receipt lag and missingness remain.
Earlier E01 scanned 22,599,721 rows across 39 months and 12 native fits, up to 3M fit rows; April 2024 protected-role violation means affected outputs cannot guide selection. X52 repeated a sealed-month incident; X84 clean repeat excludes April 2024. Preserve audit records and investigate access/taint; no sealed-label access here. See [data standard](ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md).

## 4. Actual performance (matched 2025 six-hub retrospective cohorts)
Daily top 10% review budget; captures are true events found in the selected slots, not overall accuracy, and all rows need comparable rosters. AP (higher better) summarizes precision-recall; Brier (lower better) is mean squared probability error. A model that always says 1% cancellation can look accurate by binary accuracy while being useless for ranking. Calibration assesses predicted percentages against event frequencies; monotonic maps may improve probability error without changing ranks.
| Model | Jul-Aug catches / 7214 | Sep-Dec catches / 9750 | AP (two periods) | Brier (two periods) |
|---|---:|---:|---|---|
| Timetable | 1326 (18.4%) | 1713 (17.6%) | — | — |
| Schedule+FAA+weather | 1879 (26.0%) | 2208 (22.6%) | — | — |
| X81 M60 | 1982 (27.5%) | 2771 (28.4%) | .343/.347 | .1045/.0720 |
| X56 | 2248 (31.2%) | 2899 (29.7%) | .401/.371 | .0996/.0701 |
| X71 | 2325 (32.2%) | 2943 (30.2%) | .419/.380 | .0982/.0696 |

X71 vs X56: +77/+44 captures, ~3.4%/1.5% relative increase, not a huge breakthrough by itself; compared with schedule+FAA+weather +446/+735, 23.7%/33.3% relative. X71 6.5h: 1375->1604 and 1868->2219, 16.7%/18.8% relative, still only historical and not saved. X81 cancellation: 288/938 and 510/1462 captured; AP .064/.133, Brier .0169/.0129; 5/12 groups off by >25% in X95. Most alerts false in retrospective use; do not present cancellation as trusted customer chance. No fair V3.1 same-roster comparison yet; Oct–Dec 2025 intersects its manifest training range; Jul–Sep 2025 is earlier than training, a possible retrospective comparison only if exact inputs and roles qualify, not prospective proof. X95 lacks route, per-family coverage and refusal rates. X94 measured X71 vs X56, not V3.1.

## 5. X97 independent result and X98 in-flight
Read actual successful [X97 CI #53167511560](https://github.com/HKcode22/ReplitTranvr/actions/runs/53167511560), audit job 164641810148 stdout, and [script](../scripts/pilot_x97_recent_cancellations.py). Twelve 2025 months read. Ten new features: previous 1/3 day cancellation rate by carrier, origin, carrier-origin, route, and all six hubs. shift(1) excludes same date. Four CatBoost fits (with/without x two targets), mapped separately. No forecast family in this baseline; not the complete X71 ensemble. Prespecified pass requires upper paired-day Brier interval <0 in both periods; negative means improvement. Does not prove provider availability yesterday.
| Target | Period | Catches baseline -> new | Paired Brier delta 95% interval | Decision |
|---|---|---|---|---|
| Cancel | Jul-Aug | 372 -> 330 | [-.00025133,+.00021146] | no |
| Cancel | Sep-Dec | 546 -> 557 | [-.00020437,+.00010569] | no |
| M60 | Jul-Aug | 2238 -> 2257 | [-.00090924,-.00002523] | this period only |
| M60 | Sep-Dec | 2853 -> 2858 | [-.00020812,+.00016366] | no |
Both targets failed. CI success is execution success, not scientific acceptance. X97 largely repeats X73; do not keep tuning on exposed periods until passing. Use genuinely predeparture cancellation information (known schedule revisions, airport constraints) and predeclared earlier selection folds instead. 
[X98 #53241077292](https://github.com/HKcode22/ReplitTranvr/actions/runs/53241077292) was running at inspection; [code](../scripts/pilot_x98_source_requirements.py) refits full CatBoost feature set and removes FAA, observed weather, TAF, today-status, usual inbound, or FAA+weather. 7 configurations x 2 targets = 14 intended fits, not yet verified. Tests a CatBoost member, not whole X71 ensemble or real live outage. Its rule calls family needed if loss interval positive in at least one period; absence of evidence is not equivalence. Multiple comparisons/descriptive retrospective evidence; use as guidance for fallback designs not proof of safe deployment.

## 6. Chronology, versions, experiments and counts
The [generated experiment register](../docs/guide/EXPERIMENTS.md) at the snapshot contains 12 E work-package rows and 46 X rows (including X98 pending, tooling and non-run entries). X98 is an ID, not 98 completed experiments or fits. Distinguish native fit, calibrator, scoring replay, independent audit and CI software test. Recent guide counts (reported from repository's Git/CI query; not independently reconstructed exhaustively; cutoff Jan 1 19:20 PST):
| Pacific day | Commits | CI runs | Success/failure/cancelled | Main progress |
|---|---:|---:|---|---|
| [Dec 28](../docs/guide/progress/2026-12-28.md) | 59 | 176 | 175/1/0 | E02-E09, Raya API, options |
| [Dec 29](../docs/guide/progress/2026-12-29.md) | 198 | 677 | 632/45/0 | FAA/weather table, source masks, specialists, calibration/coherence |
| [Dec 30](../docs/guide/progress/2026-12-30.md) | 20 | 71 | 70/1/0 | saved model audits; Mahid six-hour LAMP shadow |
| [Dec 31](../docs/guide/progress/2026-12-31.md) | 34 | 125 | 120/5/0 | X2-X13, login and booking safeguards |
| [Jan 1](../docs/guide/progress/2027-01-01.md) | 50 | 202 | 183/5/14 | status/forecast, candidates, replay, X97, X98, plan |
| Reported subtotal | 361 | 1251 | 1180/57/14 | not model counts |
Key experiments:
- E01/E02 scale, E03 airport transfer: more rows do not guarantee benefit; contaminated E01 held. E04 four indicator ablation fits, no new splits or benefit; E05 20 native LightGBM fits across two forward folds, source routing inconsistent; E06 model families/tuning; E07 mapping; E08 coherent targets; E09 diagnostics; E10 neural MLP worse; E11 incumbent provenance; E12 integration.
- X2/4/6/7/9–13: beta/isotonic calibration, disagreement gating, ranking objective, dropout, source-specific ranking, CatBoost tuning/blends; gains mostly failed transfer. X14/17/18–21/22/30: weather, earlier horizons, model families, flawed TAF reader and corrected forecast.
- X23 actual inbound hindsight ceiling -> X46 plausible usual-inbound; X26 leaked final cancellations -> X28 observable-only status; X27/X61 age sensitivity. X47 first saved combination -> X56 full context census -> X59 forecast -> X71 saved forecast; X81 no-FAA/weather fallback; X84 clean nationwide artifact.
- X31 daily budget ladder slightly fewer events, X32 sample size, X33–35 raw labels, X36/39 alert burden, X38/96 recalibration, X63 precision audit, X65 connection lookup, X73/97 recent cancellation rates, X75/92/94 serving replays and harness fixes, X88 clean tuning negative, X89 rolling retrain helped M60 not cancel, X95 subgroup scorecards, X98 source ablation pending. See register for individual run links, including tooling, and checkpoint directories for actual timestamped reports.
Jan 1 precise milestones PST (Git):
| Time | Commit | Change |
|---|---|---|
| 03:58 | 760900c304c7 | X56 package/demo, refuse missing sources |
| 04:16 | cb0951d36036 | X52 sealed-Apr24 incident and loader guard |
| 04:33 | 45170121c5c0 | X81 packages, unknown category refusals |
| 05:43 | 2857295d07bb | forecast serving and X71 |
| 07:03 | 7878dcd023c0 | replay harness next-day forecast repair |
| 07:22 | 9b6c06ea4ad0 | X95 cancellation ranking-only |
| 07:35 | a56de6329f77 | X96 negative result |
| 08:40 | b47e891573e3 | X97 script |
| 09:11 | a1f32ef7a203 | X97 negative recorded |
| 19:18 | fbbb021cf76b | X98 source ablation |
| 19:21 | 53a4c1a222b1 | plan reorganized, guide, adapter, CI test fix |

## 7. Code reading map: where to start and how data moves
Do not read all 2,882 tree entries in arbitrary order. Follow one prediction end-to-end:
1. [download_bts.py](../scripts/download_bts.py): source download and hashes.
2. [pilot_e04_full_year_rich.py](../scripts/pilot_e04_full_year_rich.py), [pilot_bank_matrix.py](../scripts/pilot_bank_matrix.py): construct matched features + labels.
3. [pilot_x30_full_forecast.py](../scripts/pilot_x30_full_forecast.py), [pilot_x46_usual_inbound.py](../scripts/pilot_x46_usual_inbound.py), [pilot_x56_census_candidate.py](../scripts/pilot_x56_census_candidate.py): forecast, usual inbound, status counts.
4. [pilot_x71_forecast_candidate.py](../scripts/pilot_x71_forecast_candidate.py), [pilot_x81_runnable_model.py](../scripts/pilot_x81_runnable_model.py): train, map, compare, save weights/manifest.
5. [pilot_candidate_scorer.py](../scripts/pilot_candidate_scorer.py): SHA check, feature order/categories, maps, average or reference.
6. [pilot_live_features.py](../scripts/pilot_live_features.py), [pilot_forecast_features.py](../scripts/pilot_forecast_features.py), [pilot_portable_features.py](../scripts/pilot_portable_features.py): construct serving features.
7. [pilot_scoring_service.py](../scripts/pilot_scoring_service.py): private loopback endpoint, input checks, status freshness, target-specific selection and NO_SCORE.
8. [pilot_booking_adapter.py](../scripts/pilot_booking_adapter.py): synthetic agency format -> operating flight, timestamps, stripped booking identifiers, no invented arrivals.
9. [pilot_shadow_log.py](../scripts/pilot_shadow_log.py), [pilot_shortlist_page.py](../scripts/pilot_shortlist_page.py): freeze prediction/fingerprints, show review list; not deployed product.
10. [pilot_x75_rehearsal.py](../scripts/pilot_x75_rehearsal.py), [pilot_x95_candidate_audit.py](../scripts/pilot_x95_candidate_audit.py): historical replay and subgroup diagnostics; .github/workflows contains automation.
JavaScript product lives in server/: [server/ml/combined](../server/ml/combined), [server/live](../server/live), [server/booking](../server/booking), [server/integration](../server/integration). Node .mjs is operational product; Python is research workshop and private candidate service. JSON is schema/metadata, .cbm and .lgb.txt learned weights, .parquet tabular data, .yml CI, .md evidence/governance. Tests do not substitute for data. See [code/data map](../docs/guide/CODE_AND_DATA_MAP.md).

## 8. Combined team work
Mahid merged PRs #1156–1158 usual inbound 2h, #1166–1170 NOAA LAMP and 6h shadow candidate, #1171 heap guards, #1172 LAMP bounded fetch, #1173 optional unsigned FAA advisories, #1175 Jan 1 default-off 15-minute per-horizon alert. These are real additions, not evidence of new customer approval. [PR #1170](https://github.com/HKcode22/ReplitTranvr/pull/1170), [#1175](https://github.com/HKcode22/ReplitTranvr/pull/1175). Preserve Mahid live experiment and budget. The candidate's Python feed is not wired even though incumbent live shadow infrastructure exists.
Raya contributed agency booking API, agency keys, signed webhooks and itinerary email parsing; departure board options and field hints. See [server/integration/booking-api.mjs](../server/integration/booking-api.mjs), [server/booking/advisor-options.mjs](../server/booking/advisor-options.mjs) and daily Dec28 guide. Booking adapter bridges schema synthetically, not production network or actual customer intake. Next compare JavaScript vs Python frozen same-input scores, normalize timestamps/identity, use retained lawful data only with agreement; connect risk + rebooking options + rules to one advisor case without duplicate paid calls or changing teammate's experiment. No teammate assignments or merges by this audit.

## 9. Independent audit concerns and recommended order
- P0 scientific integrity: E01 and X52 Apr24 role violations, X26 leakage, exposed retrospective periods, X23 hindsight; formalize dataset/role manifest and quarantine tainted derivatives. X33 label match and shuffled-label checks help but cannot prove absence of all leakage.
- P0 serving: code accepts caller-supplied FAA/METAR base values with no receipt proof; snapshot checks are not sufficient for exact clock fidelity. Earlier or later asOf than training horizon is not itself validation; bind horizon and source cutoffs, audit references separately. Candidate routing prioritizes set-level liveStatusUsed, not target-specific evidence in every possible future mixed set; test mixed target coherence and suppression of untrusted cancellation probability. No integration claim.
- P0 evaluation: X75/X94 replay harness previously failed or could pass vacuously; latest head serving CI [53241449657](https://github.com/HKcode22/ReplitTranvr/actions/runs/53241449657) and offline [53241449915](https://github.com/HKcode22/ReplitTranvr/actions/runs/53241449915) succeeded, but synthetic/replay only. Reported local 28 serving tests and 1310 Node tests. Require exact loaded fingerprints, known refusal denominator, direct parity and real as-of source clocks.
- P0 source/partner: qualified status feed, FAA/weather receipt contracts, actual consent and private itinerary, current waiver/policy (34 bundled waivers expired), human review. Never convert an operational HOLD into GO because deadline moves.
- P1 science: read X98 actual results; compare X71 and V3.1 fairly (same targets, same real eligible roster, T120 vs T150 harmonized or explicitly separate); freeze early selection before new comparisons; save and replay T390; evaluate X84 artifact and source-specific fallbacks; avoid repeated low-value tuning of cancellation. Quantify review burden, subgroup calibration, lead time, unknown/refusal.
- P1 product: one advisor screen integrating booking, source freshness, risk reasons, connections, options, policy; test failure and restart with retained permitted inputs. L0 delivery possible without waiting for L2, not equivalent to live trial.
- P2 docs: execution plan now open-first, but still has completed C1/R1 among next items, historical 107/133/137 hour countdown and old dates lower down. Guides contain stale earlier docs (e.g. model system artifact list mentions only X56/X65) and an oversimplified statement that no live feed exists (Python vs incumbent distinction). The inventory stops before recent X-series; run count register title-based and not a deduplicated fit ledger. Update authoritative inventory with fit IDs, data-role hash, seed, native weight hash, calibration map, metrics, run link, status and timestamps. Keep immutable failed evidence, distinguish source CI vs independent readback vs promotion.

### Deadline
Original Jan 4 18:00 science, Jan 5 20:00 code/evidence, Jan 5 23:59 delivery PST. Latest execution plan proposes Jan 11 18:00, Jan 12 20:00, Jan 12 23:59. Not confirmed as partner agreement or independently updated governing schedule; do not silently change it. Recommend a one-week working extension for integration, source qualification and bounded experiments, not a guarantee of readiness. Offer truthful L0 if customer needs Jan5; L1 only with consent/rights/security; L2 only prospective evidence. Stop expanding X IDs simply to spend time.

## 10. Checkpoint template for every meaningful advance
Use an immutable UTC timestamp + Pacific date, Git SHA, responsible actor, goal and scope, changed files and why, data source/month/count/role/receipt hashes, feature family and cutoff, model version/target/horizon, exact fit and calibration counts, CI run/job/artifact and outcome, matched baseline metrics including denominator/uncertainty, negative results/refusals, what is unproven, decisions and next work. Keep a rolling owner dashboard plus append-only evidence, do not report intended fits as completed. This report is a point-in-time explanation; the original daily guides and checkpoint archive remain source of truth for individual dated entries.

## Scope and verification limits
Pinned repository files and manifests directly read, X97 actual stdout verified, X98 and exact-head CI status checked, recent PR metadata read, daily counts taken from repository-generated reports. Not an independent replay of all native weights, raw BTS/FAA/IEM archives or ZIP artifacts; no live database or paid feed inspected, no partner approval confirmed, no full lifetime fit count deduplicated. Scientific results other than X97 are reported repository evidence with run links, not newly trained by auditor. No modifications except this single Markdown file.
