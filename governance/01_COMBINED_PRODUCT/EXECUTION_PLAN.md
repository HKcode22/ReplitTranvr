# Travnr pilot — execution plan: the working checklist

**Effective December 27, 2026 Pacific. Pilot branch only.** This is the single execution plan for Hamza and the engineering assistant. [Product direction](PRODUCT_DIRECTION.md) sets what we build and what counts as readiness. [ML methods](../02_ML_SCIENCE/ML_METHODS.md) and [data and evaluation standard](../02_ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md) support it. Existing 5B, TIERS, independent promotion, rights and owner approvals remain binding; no new gate hierarchy. Other documents are evidence/registers, not competing schedules.

## 1. Deliverable and deadlines

Deliver actual TravelPlex human-advisor disruption decision support: authorized booked flight intake, early cancellation and Material60 probabilities, uncertainty and source freshness, actionable human review and independently verified ticket/waiver/policy constraints. Start with supported US domestic flights. Real customer readiness and historical research readiness are distinct. No fictional deliverable, automatic booking/alerts, or invented accuracy.

| Deadline (PST) | Required output |
|---|---|
| Jan 4 2027, 18:00 | Science freeze: freeze tested candidates, source/split/metrics/limitations and independent validation status; no last-minute selection |
| Jan 5 2027, 20:00 | Code/evidence freeze: exact verified build, partner workflow, security/rollback, release evidence |
| Jan 5 2027, 23:59 | TravelPlex delivery: authorized real shadow product where evidence passes; truthful limited delivery and explicit HOLD for unmet capabilities |

The owner requests approximately 192 hours of execution; actual countdown follows [current schedule](../PILOT_CURRENT_DELIVERY_SCHEDULE.md). These are deadlines, not assigned workdays. Start next ready task immediately, aim to finish early. No waiting for a calendar block.

## 2. Begin here — highest-value actions now

- [ ] Resolve E01 April 2024 scope conflict before using affected models for selection. E01 completed 12 native fits, 39 months, 22,599,721 scanned rows and up to 3M fit rows, but included April 2024 despite earlier sealed declaration. Preserve results; independently reconcile actual roles; no further affected label access. Start unaffected 2025-only work in parallel.
- [ ] E04: build full eligible 2025 FAA + METAR/TAF + BTS source-rich cohort now; retained FAA notices cover all 12 months of 2025, partial Dec24 and Jan–Mar26 only among requested months. Validate original coverage, clocks, weather and issue validity; FAA plans quarantined until qualified. Compare static, weather, FAA and combined on same flights. Older weather-only years independently where qualified.
- [ ] E07/E09: improve calibration and useful capture using already preserved predictions; analyze paired errors by date, airport, carrier, source regime and target. 3M Material60 ECE worsened despite better ranking. Test raw/intercept/Platt/isotonic/beta and modest class weights on earlier folds; never select on exposed Feb–Mar.
- [ ] E12: advance real advisor integration immediately. Inspect Raya departures-board, field hints, itinerary/rules and Mahid source/scoring contributions; repair reproducible integration gaps, stale/refusal/no-score handling, frozen prediction and advisor review. Obtain actual partner scope/rights in parallel; do not wait for all ML work.
- [ ] E11: inspect current exact combined v1/v2/v3.1 weights, input schema, real source/lineage and runtime. Request existing authorized original matrices only if essential; continue public research without waiting. Never alter active teammate experiment.
- [ ] E05/E08: source-specific fallbacks, availability robustness, coherent joint heads and ensemble comparison once matched tables/predictions ready.

[Actual E01/E04 run 52217491438](https://github.com/HKcode22/ReplitTranvr/actions/runs/52217491438) · [checkpoint](../../checkpoints-progress/2026-12-28/2026-12-28T04-13-15-000Z-a0a475233350.md) · [baseline](../PILOT_MODEL_EVIDENCE_BASELINE_2026_12_27.md) · [queue](../PILOT_ML_EXECUTION_QUEUE.json) · [latest handoff](../../checkpoints-progress/LATEST_PILOT_HANDOFF.md). Incumbent V3.1 shadow unchanged. LIVE_CUSTOMER_HOLD is not research stop.

## 3. Prioritized execution checklist

P0 = necessary for supported-scope product or adjudicating material risk. P1 = targeted improvements once P0 moving. These are tasks, not new gates. Track PASS, REJECTED WITH EVIDENCE, HOLD WITH EXACT DEPENDENCY or N/A WITH REASON. Do not mark release-critical dependencies N/A to claim readiness.

| ID | Implement / experiment | Completion evidence and decision |
|---|---|---|
| E01 P0 | Audit completed 100k/500k/1M/3M static scale and equal-row history experiments; reconcile Apr24 role | Actual fit rows, runtime, source receipts, both targets; affected results isolated; unaffected baseline as needed |
| E02 P1 | Expand eligible rows/history if justified by learning curve; fixed 2025-only vs eligible 2023–25, recency weights, older 2022/2019 only if worthwhile, pandemic separate | Matched roster, resource costs and marginal gain; stop on plateau/negative |
| E03 P0 | Broaden from STL/ORD/ATL/DEN/DFW/LAX to verified team airport list and national BTS; compare equal-size fit and fixed six-hub/national panel | Subgroup support and coverage, temporal/airport transfer, sparse fallback/no-score, no unproved international claim |
| E04 P0 | Build genuine source-rich data, shared feature matrix, source clock QA; weather/FAA/network/history/qualified inbound ablations | Exact originals/derived hashes, source coverage and missingness by role, matched static/one-group/combined fits |
| E05 P0 | Full and reduced-source models, FAA/METAR/TAF/inbound outages, train missingness and specialists | Same-roster metrics and coverage by regime; label-independent source health, stale/refused and no-score tests |
| E06 P1 | Small inner-time LightGBM/CatBoost tuning; logistic baseline, XGBoost/HGB only if meaningful | Frozen settings before dev, proper loss and review utility, all trials/negative results, compute receipts |
| E07 P0 | Rare cancellation/Material60, class weights, calibration raw/intercept/Platt/isotonic/beta, source-regime reliability | AP/Brier/log loss/ROC/ECE/slope, calibration support, 5/10/20% daily reviews, captures/misses/false reviews |
| E08 P0 | Direct cancel/M60 vs joint states/conditional factorization, fixed mean/OOF ensemble; DOT separate | Coherent marginals, matched probability and capacity metrics, native reload; no arbitrary score multiplier or promotion |
| E09 P0 | Error/shift diagnosis, missed positives, false reviews, leakage, attribution, route/carrier/source support | Paired date-block uncertainty and actual actionable hypothesis; no leaderboard fishing |
| E10 P1 | Bounded modern TabM/RealMLP/TabPFN/TabICL, distillation, graph/sequence only with real lineage | License/hardware/latency, fair baseline, stop if no material benefit |
| E11 P0 | Combined-team original model/source compatibility; authorized horizon-table successor when available | Per-head lineage, feature order, model SHA, real matched grade; no guessed original populations |
| E12 P0 | TravelPlex intake, source/identity, advisor workflow, privacy/reliability, release and prospective evidence | Detailed delivery checklist below; fixture tests are engineering only |

### Data and feature engineering — E03–E05

- [ ] Reuse original normalizers, scripts, source contracts and qualified artifacts; inspect current CI and teammate PRs before modifying anything.
- [ ] Official BTS ZIP hashes, source months and actual latest release, deduplicated operating identity, chronology and role ledger, streamed month-partitioned Parquet, target-specific unknowns and counts.
- [ ] FAA original event/plan coverage per month/airport; verify signed issue, receive/durable clock where claimed, amendments, same-minute conflicts, cancelled vs absent, valid bounds, rights. Search lawful original advisory archives; revised ASPM aggregates not original notices.
- [ ] IEM archive and NOAA AWC current weather: station/IATA/ICAO/timezone, METAR observation age and trends, TAF issue/validity and AMD/COR/FM/TEMPO/PROB semantics. Origin/destination/peer weather, forecast valid at departure/arrival, visibility/wind/ceiling/temperature/severe context. No future actual weather.
- [ ] Static/calendar: cyclic hour/day/month, holiday, route/carrier/airport, scheduled duration/distance, bank/network density, support and seasonal/recency context. Lagged outcome history only after verified publication+ingestion; train-only categorical encoding, sparse smoothing.
- [ ] Inbound/fleet: verify actual assignment and preceding-leg identity/status/clock, reassignment, turn slack and registry effective date. Final BTS tail/actuals not prediction-time. Missing aircraft -> admitted reduced-source model or abstain.
- [ ] Build reusable common matrix, not arbitrary column count. Publish per-role source coverage, feature-group missingness and actual trained counts; test static vs each group vs combined with identical eligible rows and all-scheduled denominator; use group ablation and interactions only when justified.

### ML and experimentation — E06–E11

- [ ] Predeclare each experiment's target, cohort/roles, feature allowlist, settings, baselines, decision, and resource budget. Protect stronger existing split restrictions; distinguish schedule proxies from real T-minus.
- [ ] Prevalence, smoothed past-only rates, logistic baseline; LightGBM/CatBoost matched native fit first. Earlier expanding time folds for selection, later calibration, fixed exposed diagnostic, independent test only authorized. Modest grid (leaves, depth, min leaf, learning rate, L2, early stop); do not sweep all combinations.
- [ ] Independent target workers (cancel/M60), shared source matrices and caches; CPU/memory-aware concurrency. Run useful source QA, integration and offline CI while fits run. Keep failures, don't rerun unchanged negative results.
- [ ] Compare natural-prevalence raw and calibrated outputs, weighted loss only with recalibration, conditional source calibration with support, fallback specialists vs native missingness, joint cancel/M60 coherence, fixed and earlier-OOF ensemble. Review budget plus proper scores, uncertainty, subgroup and coverage; no automatic promotion.
- [ ] Persist exact source/code/model/calibrator hashes, feature order, per-head actual train/cal/eval rows, native fit and other stage timings, library version, CI/job/artifact IDs, metrics and failure receipts. Reload native model and validate serving parity.
- [ ] Diagnose each result and choose expand/repair/reject/hold; apply findings across combined team models. No model-count quotas, no exposure of protected labels, no fabricated original fit lineage.

## 4. Use the remaining window

Start P0 immediately in parallel. Default two heavy source/model jobs when capacity allows plus short offline, data QA and product work; adapt to memory, cost, runner limits. Share cached lawful inputs. One focused diagnosis/repair before switching to another ready task if blocked. Don't cancel active teammate runs; don't keep polling instead of working. Each session leaves actual code/test, meaningful CI launch, artifact decision or exact owner dependency. Before science freeze finalize viable candidates and evidence, not last-minute selection. Product/integration/security work proceeds from the beginning. Before code freeze verify exact package, permissions, integration and rollback. Final hours package actual evidence, supported scope and GO/HOLD; not-due prospective outcomes remain not due.

## 5. TravelPlex and customer readiness checklist — E12

- [ ] Confirm actual advisor desired intake, review capacity, current status/notice workflow, operating hours, policy constraints and success measures; secure actual partner consent/authorization. Start 4–5 opt-in travelers as feasibility, not statistically credible accuracy.
- [ ] Real approved booked itinerary through agency export/email/feed, exact operating leg/date/timezone, codeshare, schedule version, connections and duplicates. Protect PNR/PII separately; never put in public repo or public demo.
- [ ] Join lawful original schedule/status/weather with issue/receive/durable cutoff and source rights; verify T24/T6/T120/T90 individually, source freshness, no-score and revised version. Freeze earlier receipt; don't rewrite past.
- [ ] Render cancellation and material risk, actual horizon, uncertainty, availability, provenance, reasons and advisor priority; supplemental DOT/conditional severity only when qualified.
- [ ] Integrate Raya options/board/rules and Mahid scoring/source, verify actual ticket, MCT/connection, same-ticket/new ticket, fare/waiver/corporate policy and source timestamp; human-only action. No guessed seat/price/free change, automated booking or alerts.
- [ ] Compare same real agency cases to permitted current workflow: time first useful notice, captures/misses, false reviews, no-score, sent/unsent, advisor effort, policy correctness, actions and actual independent matured outcome. No unknown outcome as negative; small feasibility separate from validation.
- [ ] Privacy/auth/least privilege, consent, scope/rights, retention and approved storage/budget, bounded retry/idempotent restart, monitoring, source outage and rollback; protected secrets. No new database or production write without separate scope approval; UV022 isolated.
- [ ] Exact CI and release candidate: native model parity, offline/source/identity tests, advisor integration, security and release guard, real authorized case. Fixtures only internal regression. Independent promotion and owner/partner approval for live claim.
- [ ] Deliver actual reproducible package and runbook, minimal owner setup instructions only if needed, supported limitations, trial evidence, unresolved blockers and explicit GO/HOLD in TIERS/hand off. No fictional fallback if dependency missing.

## 6. Combined team and ownership

Hamza + assistant execute this backlog; @mahidbma and @raya-media follow their own plans. Integrate their qualified contributions and inspect current branch, not assume compliance or assign tasks. No duplicate paid AeroDataBox acquisition/activation/retention or backup work; preserve existing adapter and ongoing experiment. Do not interrupt, reset, extend or change its spend/rights. Seek only necessary owner decisions, partner permissions and protected runtime readback; provide precise safe instructions, then move to independent work. No main/UV022 changes.

## 7. Tracking and closure

[TIERS](../TIERS/REGISTER.md), [CI evidence](../ML_CI_EVIDENCE.md), [ship board](../PILOT_TRAVELPLEX_FRIDAY_2026_12_25.md), [queue](../PILOT_ML_EXECUTION_QUEUE.json), [handoff](../../checkpoints-progress/LATEST_PILOT_HANDOFF.md) and [status](../../checkpoints-progress/CURRENT_STATUS.md) are registers/evidence, not parallel plans. Every substantive pilot commit includes immutable exact-parent timestamped checkpoint, indexes and updated handoff/status; actual metrics, fits, CI, failures and next actions, TravelPlex/customer readiness. Don't claim pending tests green. Keep original artifacts and historical evidence. No further plan proliferation.

## 8. Consolidated originals

- [PILOT_EIGHT_DAY_ML_EXECUTION_CHARTER.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PILOT_EIGHT_DAY_ML_EXECUTION_CHARTER.md) (`5dfd387a8ac7211d5deff9eabd6185257acc7dfa`)
- [PILOT_FOUR_STEP_TRAVELPLEX_EXECUTION.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PILOT_FOUR_STEP_TRAVELPLEX_EXECUTION.md) (`f7b397d07b80dd67a1e07c9b84cf6443de7e10b5`)
- [SEVEN_DAY_PILOT.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/SEVEN_DAY_PILOT.md) (`215732868ec97bbc4140658bf2601a9525f3aadf`)

All fourteen exact originals are retained in [the archive](../../docs/archive/pilot-governance-2026-12-28/) and pinned original tree.
