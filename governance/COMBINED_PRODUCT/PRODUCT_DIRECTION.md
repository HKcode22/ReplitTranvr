# Travnr — combined product and model direction

**Effective December 27, 2026 Pacific. Binding pilot product contract and technical direction.** [Execution checklist](EXECUTION_PLAN.md) is the only working plan; [scientific standard](../ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md) remains binding; [ML methods](../ML_SCIENCE/ML_METHODS.md) is reference. Earlier 15-minute historical classifier preserved as distinct legacy target. No original-study authorization or automatic release.

## 1. Customer outcome

One advisor-facing decision-support workflow, not a historical score or another flight status tracker. Establish exact operating leg and schedule version, evaluate early cancellation/material disruption and uncertainty, show actual source freshness, prioritize useful human review of verified ticket/waiver/policy/connection facts, compare against permitted agency status feed and document advisor action. Initial authorized shadow trial 4–5 opt-in travelers is feasibility/usability, not accuracy validation or commercial SLA. Later larger trial, pricing, provider costs, support hours and commercial terms need separate agreement.

Differentiation hypothesis: useful earlier signal vs agency's existing FlightAware/Power Automate workflow, evidence-backed uncertainty, fewer wasted reviews and policy-aware intervention. Existing [FlightAware Foresight](https://www.flightaware.com/commercial/foresight/) already provides aviation prediction; no unsupported superiority or guaranteed avoidance of stranding. Never claim actual seat/fare/waiver availability without evidence.

## 2. Common combined architecture

| Layer | Direction |
|---|---|
| Intake/identity | Raya and owner-side booking work: approved itinerary, operating carrier, codeshare, UTC/timezone, segment, connection, schedule revision and duplicate/conflict handling; PNR excluded from research/Git |
| Sources | Mahid live/source work + BTS, FAA, NOAA/IEM, NWS/SPC and qualified public aircraft inputs; common rights, original hashes, issue/receive/durable and explicit missingness |
| Features | Shared normalized flight/horizon schema; schedule, lagged history, route/carrier/airport/network, FAA, weather, qualified inbound; per-family coverage and exact order, no hindsight |
| Learners | Original combined v1/v2/v3.1 LightGBM and owner-side logistic/CatBoost/XGBoost/HGB/source work one project; preserved native weights and successors compared on matched cohorts |
| Calibration/routing | Calibrated target/horizon probabilities, admitted source-specific fallback or no-score, coherent marginals, frozen model/calibrator/feature fingerprint |
| Advisor workflow | Raya board/options/rules, human-only policy/ticket approval, source freshness, uncertainty, escalation; no unverified booking or notifications |
| Evidence/operations | Immutable original forecast, independent matured outcome, exact policy/model, monitoring, retry/restart/idempotency, retention, rollback and separate release gate |

Hamza and assistant advance whole product; Mahid and Almurtada follow their own plans. Integrate rather than replace or compete. No assignments to teammates, no duplicate paid ADB acquisition, activation, retention/backup or national collection. Preserve ongoing test, source rights/spend/retention, existing model artifacts. V3.1 nine-head shadow remains incumbent (DOT, cancel, material at T24/T6/T120), no independent T90 claim. Original saved weights not proof of original exact fit rows or live clock validity. [Model manifest](../../models/combined/v3/manifest.json), [runtime](../../server/ml/combined/combined-model.mjs), [baseline](../PILOT_MODEL_EVIDENCE_BASELINE_2026_12_27.md).

## 3. Output contracts and supported scope

| Output | Meaning |
|---|---|
| Cancel | P(cancelled) on eligible labelled scheduled operating flights; primary |
| Material60 | P(cancelled OR noncancelled gate departure >=60 min late); primary |
| DOT | P(arrival >=15 min late OR cancelled OR diverted); distinct supplementary peer target |
| Legacy Dep15 | Cancellation OR observed gate departure >=15 min late; preserve legacy comparison |
| Conditional operated severity | Noncancelled observed gate delay q10/q50/q90 and nested 15/30/60/120 thresholds where valid; cancelled not zero, diversion/unknown excluded and counted |
| Arrival/connection | Separate ETA/missed-connection risk only with true arrival, MCT, segment/ticket evidence and independently validated target |

Initial domestic reporting-carrier population; disclose unsupported airports, carriers, international, missing aircraft/sources. Static BTS final schedule is a research proxy, not genuine T-minus. Use original scheduled version and actual source availability for true horizon. Physical gate departure != wheels-off != revised departure != arrival. Cancel ≤ both composites on common eligible population; M60 and DOT not nested. T24 planning, T6 review, T120 update, T90 only independently qualified. No guaranteed dynamic update or unsupported risk.

## 4. Improvement and model selection

First improve source quality/identity, legitimate data support and missingness; then calibration, architecture, feature/model optimization. E01 scale improved rank/captures but M60 ECE worsened and Apr24 role conflict holds affected results. 2025 rich-source work and earlier-fold calibration next. Compare prevalence, smoothed past rates, static, weather/FAA, qualified inbound, original combined and reduced-source successor on same flights/targets. All-scheduled and complete-case separate. Optimize proper scores AND advisor capture/false/missed workload with uncertainty, not model count/AUC alone. Compare source family ablations, native tree challengers, availability specialists, coherent joint/conditional heads and justified ensembles. Native replay/feature parity, no arbitrary weights or silent switch. Choose using prespecified chronological earlier roles; independent future validation under existing blind protocol. Research failure can be productive; no auto promotion.

## 5. P0 readiness evidence — release-critical checklist

| Area | Done when | If missing | Current status |
|---|---|---|---|
| P0.1 Schedule and identity | Real permitted itinerary, exact operating leg/version/time, codeshare and dedup; roster frozen | No real flight inference | ADVANCED/HOLD — agency and mailbox code, exact real authorized leg absent |
| P0.2 Operational status | Permitted original live source, freshness/clocks/version and independent outcome source | Unknown; no live status claim | ADVANCED/HOLD — live source and cache code, independent outcome/receipt not certified |
| P0.3 Inbound assignment | Verified cutoff assigned tail/prior leg, or independently admitted reduced-source alternative | No aircraft-dependent inference | ADVANCED/HOLD — operating-carrier inference and registry, aggregate registration-selection census verified in 1102/1102 CI; training-empty inbound regression verified; actual cutoff assignment qualification absent |
| P0.4 FAA/weather | Qualified issue/receipt/validity/station/rights at intended horizon, or admitted reduced-source alternative | No unsupported dynamic feature | ADVANCED — historical FAA/METAR/TAF evidence; prospective receipt/validity still HOLD |
| P0.5 Forecasts | Native reproducible coherent calibrated model, scope/coverage, probability and useful review vs baselines | Research-only / no-score | ADVANCED — 118 verified research fits, coherent candidates; no independent model release |
| P0.6 Independent prospective evaluation | Frozen original forecast before independent matured outcome, matched lead time/accuracy/capture with uncertainty; independent promotion where changing incumbent | No live efficacy claim | HOLD — independent prospective evidence/approval not established |
| P0.7 TravelPlex integration | Actual authorized itinerary through human review, real ticket/waiver/policy/connection facts, feedback; no automated booking | Fixture/engineering only | IN PROGRESS/HOLD — API and advisor integration; truthful projection readback and API-to-advisor bridge verified in exact software CI; actual authorized ticket/partner case absent |
| P0.8 Privacy, security, hosting | Consent, rights, auth/least privilege, protected storage, budget/retention, restart/monitoring/rollback, exact CI | No real customer deployment | IN PROGRESS/HOLD — scoped keys/private files and durable receipt regression verified; local pending-effect recovery and ordering verified by CI; hosting/retention/restart commissioning incomplete |
| P0.9 Advisor trial and acceptance | Actual partner scope/owner approval, human workflow, effort, misses/false reviews, feedback | LIVE_CUSTOMER_HOLD | HOLD — actual partner trial and owner/partner acceptance absent |

P1: more features/models, broader coverage, reliability and speed; not extra gates solely to inflate feature count. Optional missing feature is not global blocker for independently valid static research. Separate historical research, software integration, authorized prospective feasibility, independently validated model release, customer production. Each has distinct evidence. Release only supported approved scope. Green CI and 4–5 cases alone cannot establish broadly validated accuracy.

### Verified scoped product milestones and active work — Dec 29, 2026 02:55 PST

- [x] **PASS (scoped engineering)** E12 ambiguous fall-back clock refusal: [exact successor CI 52513435276](https://github.com/HKcode22/ReplitTranvr/actions/runs/52513435276) passed; prior-store compatibility and deployment remain open. [Checkpoint](../../checkpoints-progress/2026-12-29/2026-12-29T11-44-00-000Z-f8cb2beac746.md).
- [x] **PASS (scoped engineering)** E12 128-receipt full-store regression: exact [offline CI 52514496880](https://github.com/HKcode22/ReplitTranvr/actions/runs/52514496880) passed 1117/1117 tests, including full-capacity keyed replay and new-request refusal. Reviewed retention/expansion remains OPEN.
- [x] **PASS (scoped engineering)** E12 cross-zone chronology and sequence-only revision: exact [offline CI 52515186725](https://github.com/HKcode22/ReplitTranvr/actions/runs/52515186725) 1118/1118 and independent governance/promotion guards passed; actual partner source and historic order review still OPEN. [Checkpoint](../../checkpoints-progress/2026-12-29/2026-12-29T11-55-04-977Z-5e047cb446e3.md).
- [x] **PASS (scoped engineering)** E12 cancellation retains original agency/source attribution even without input source: [exact offline CI 52515479453](https://github.com/HKcode22/ReplitTranvr/actions/runs/52515479453) passed 1119/1119 including direct cancellation, replay, stale revision and checkpoint integrity. Historical overwritten records still need reviewed correction; real partner acceptance remains HOLD. [Checkpoint](../../checkpoints-progress/2026-12-29/2026-12-29T11-57-00-484Z-dfc92484b242.md).

Use the same checklist convention as [execution plan](EXECUTION_PLAN.md): checked means exact scoped evidence, not completed P0 or commercial readiness. Unchecked items show ADVANCED, IN PROGRESS or HOLD. Preserve acceptance criteria and update evidence with each checkpoint.

- [x] Combined-team agency API foundation, private scoped keys, codeshare/timezone and schedule revision fields merged and verified by predecessor offline/same-booking CI. [checkpoint 645](../../checkpoints-progress/2026-12-29/2026-12-29T00-48-48-000Z-8dbeab1ed1bb.md) · [CI 52420238793](https://github.com/HKcode22/ReplitTranvr/actions/runs/52420238793).
- [x] Shadow comparison includes Material60, refuses invalid labels/probabilities and weakened cutoff, and cannot grant promotion; exact predecessor regression passed. [CI 52420238793](https://github.com/HKcode22/ReplitTranvr/actions/runs/52420238793) · [CI 52420238748](https://github.com/HKcode22/ReplitTranvr/actions/runs/52420238748).
- [x] Historical coherent cancellation/Material60 models and matched FAA/METAR/TAF evidence verified; no robust incremental TAF gain established. [CI 52316733097](https://github.com/HKcode22/ReplitTranvr/actions/runs/52316733097) · [CI 52322741559](https://github.com/HKcode22/ReplitTranvr/actions/runs/52322741559).
- [x] Research artifact audit and model inventory distinguish original weights, copies, new candidate and actual fit counts. [CI 52318363092](https://github.com/HKcode22/ReplitTranvr/actions/runs/52318363092) · [inventory](../../checkpoints-progress/CURRENT_MODEL_INVENTORY.md).
- [x] **PASS (scoped engineering)** Agency idempotent booking receipt persisted with mutation and exact retry recovery: restart and interrupted-watchlist regressions passed in the 1078/1078 suite. [CI 52421951862](https://github.com/HKcode22/ReplitTranvr/actions/runs/52421951862) · [checkpoint 647](../../checkpoints-progress/2026-12-29/2026-12-29T01-04-56-000Z-61541e4458b6.md). No cross-file/external exactly-once or production claim.
- [x] **REJECTED WITH EVIDENCE (completed research)** E10 four actual matched CPU fits; neural challenger worse on both primary targets, no serving admission. [CI 52421951935](https://github.com/HKcode22/ReplitTranvr/actions/runs/52421951935) · [checkpoint 650](../../checkpoints-progress/2026-12-29/2026-12-29T02-03-01-000Z-991fd92f9863.md).
- [x] **PASS (scoped engineering)** Local agency pending-effect recovery without client retry and refusal of newer writes while older projection blocked. Exact 1080/1080 suite passed; actual hosting/retention/external delivery remain open. [CI 52423238302](https://github.com/HKcode22/ReplitTranvr/actions/runs/52423238302) · [checkpoint 650](../../checkpoints-progress/2026-12-29/2026-12-29T02-03-01-000Z-991fd92f9863.md).
- [x] **PASS (scoped audit)** Additional 32 native weight hashes verified in independent archive readback; 58 total receipts across both audits. [CI 52423238339](https://github.com/HKcode22/ReplitTranvr/actions/runs/52423238339).
- [x] **PASS (scoped engineering)** Candidate comparison grade binding, deduplication and mixed model guard; exact 1083/1083 offline passed. [CI 52430254436](https://github.com/HKcode22/ReplitTranvr/actions/runs/52430254436) · [checkpoint 651](../../checkpoints-progress/2026-12-29/2026-12-29T02-13-51-000Z-5e2684e27b5e.md). No independent outcome claim.
- [x] **PASS (scoped engineering)** Bounded agency HTTP intake and revoked-key recheck before mutation/replay; exact 1085/1085 regression passed. TLS/reverse proxy and actual load/acceptance remain open. [CI 52431615958](https://github.com/HKcode22/ReplitTranvr/actions/runs/52431615958) · [checkpoint 652](../../checkpoints-progress/2026-12-29/2026-12-29T02-22-03-000Z-498fc31caa3e.md).
- [x] **PASS (scoped engineering)** Exported frozen-score chain hash/head verification and refusal of inconsistent exports; exact 1086/1086 offline passed. [CI 52432693763](https://github.com/HKcode22/ReplitTranvr/actions/runs/52432693763). Independent custody and truth remain open.
- [x] **PASS (completed historical research)** E03 geographic transfer and E04 schedule-bank studies, 12 additional native fits, mixed results retained. [CI 52432693903](https://github.com/HKcode22/ReplitTranvr/actions/runs/52432693903) · [CI 52431616105](https://github.com/HKcode22/ReplitTranvr/actions/runs/52431616105).
- [ ] **IN PROGRESS — E04 outcome integrity**: enforce cancellation nested within Material60 on the actual selected 2025-only source cohort; preserve unknown labels; expose observed/unknown audit counts by source month and combined matched roster; fail before fitting if contradictions. Added four offline unit cases and protected scope retained; successor source CI and possible 8-fit study pending, no new fit claimed. [Checkpoint](../../checkpoints-progress/2026-12-29/2026-12-29T12-10-02-065Z-2b5bf9962b33.md).
- [x] **PASS (scoped research audit)** Latest 16 stored model receipts and exact post-hoc origin routing replay verified. 74 cumulative audited receipts, M60 paired interval below zero; no serving change. [CI 52466017597](https://github.com/HKcode22/ReplitTranvr/actions/runs/52466017597) · [checkpoint 661](../../checkpoints-progress/2026-12-29/2026-12-29T10-09-18-000Z-c7aa892d895d.md).
- [ ] **IN PROGRESS** Coherent FAA+METAR model comparison with exact original FAA-only reference, eight intended fits, workflow running; no serving admission or independent outcome claim. [checkpoint 661](../../checkpoints-progress/2026-12-29/2026-12-29T10-09-18-000Z-c7aa892d895d.md).
- [x] **PASS (scoped engineering)** API-origin private advisor workflow, exact projected operating itinerary, truthful capacity/age and stale/cancel/refusal tests including loopback HTTP; exact 1101/1101 verified. [CI 52499330145](https://github.com/HKcode22/ReplitTranvr/actions/runs/52499330145) · [checkpoint 663](../../checkpoints-progress/2026-12-29/2026-12-29T10-26-10-000Z-571212985fcb.md). No actual partner or ticket/inventory authority.
- [x] **PASS (scoped engineering)** E11/E12 aggregate same-day selection accounting: exact 1102/1102 offline suite; registration, support, prior enrollment, cap and future observation regression verified. [CI 52500995715](https://github.com/HKcode22/ReplitTranvr/actions/runs/52500995715) · [checkpoint 664](../../checkpoints-progress/2026-12-29/2026-12-29T10-29-00-000Z-d297fdb7505e.md). No selection policy change, live deployment, complete schedule census or independent outcome claim.
- [x] **PASS (scoped engineering)** E09/E11/E12 selection-log diagnostics: four regressions passed, prior index failure recovered by PR1149; exact successor 1108/1108 and 666-report index [CI 52502646390](https://github.com/HKcode22/ReplitTranvr/actions/runs/52502646390) PASS. No live-log or all-scheduled claim. [checkpoint 667](../../checkpoints-progress/2026-12-29/2026-12-29T10-41-00-000Z-e569866250b7.md).
- [x] **PASS (scoped retrospective study)** E02 unaffected 2025-only nested scale: 100k/500k/1M, four new unweighted native fits and two reused exact E07 reference weights; identical Jan calibration and exposed 200k diagnostic, fixed intercept, paired loss and capacity, source hash/roster/replay checks. No affected E01 reads or development selection. [CI 52503557323](https://github.com/HKcode22/ReplitTranvr/actions/runs/52503557323) completed four new fits; original 1M weights reused. [checkpoint 667](../../checkpoints-progress/2026-12-29/2026-12-29T10-41-00-000Z-e569866250b7.md). **Correction:** previously published 100k/500k/1M Brier/AUC values were January-calibrated, not raw; raw values are separate in the experiment report.
- [x] **PASS (scoped retrospective scientific evaluation)** E09 paired reviewer-slot displacement: three tests, pinned archive/native metric replay and global 5/10/20% budget displacement reports passed [CI 52502646195](https://github.com/HKcode22/ReplitTranvr/actions/runs/52502646195). At 3227 review slots, routing captured 156/891 vs 132/891 cancellation events, and 625/3509 vs 582/3509 Material60 events. M60 paired Brier interval below zero; cancellation crosses zero. Artifact 18135509774; detailed subgroup report not independently downloaded in this session. Repeated 16 receipts not additional fits or unique weights; post-hoc exposed only. [checkpoint 668](../../checkpoints-progress/2026-12-29/2026-12-29T10-43-00-000Z-9c124fbd6a0d.md).
- [x] **PASS (scoped engineering)** E11/P0.3 team PR1150 V3 training-empty inbound handling and pre-capture predecessor-origin NWS fetch; exact 1112/1112 tests, five workflows green [CI 52504260383](https://github.com/HKcode22/ReplitTranvr/actions/runs/52504260383). Not independent confirmation of no predecessor, actual tail assignment, FAA/NWS receipt, real scoring or deployment. [checkpoint 670](../../checkpoints-progress/2026-12-29/2026-12-29T10-50-00-000Z-4c136bac0191.md).
- [x] **PASS (scoped retrospective study)** E07 natural FAA-support calibration: [CI 52505001324](https://github.com/HKcode22/ReplitTranvr/actions/runs/52505001324) stopped before source access, two tests errored on Pandas numpy.str_ date conversion; replaced with exact January civil-date whitelist and added regression for invalid dates. Same strict source/weight/calibration boundaries. Successor [CI 52505581793](https://github.com/HKcode22/ReplitTranvr/actions/runs/52505581793) passed; retrospective Brier intervals cross zero for both targets, with mixed results. [checkpoint 671](../../checkpoints-progress/2026-12-29/2026-12-29T10-55-00-000Z-e6790febb88c.md).

- [x] **PASS (scoped engineering)** E08 independent native receipt audit: pinned completed artifact 18137587835; checks eight exact weight hashes, fit inventories, coherent probability-violation receipts and research boundaries. Synthetic refusal tests and [hosted artifact readback](https://github.com/HKcode22/ReplitTranvr/actions/runs/52507482038) passed. No new fits or source acquisition.

- [x] **PASS (scoped engineering)** E12 unkeyed booking recovery: persist an internal receipt before local effects so a failed watchlist projection can be drained before later changes; focused 20-test suite and [exact-head offline CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/52512131453) passed. The existing 128-receipt hold now also applies to unkeyed mutations; no client retry guarantee without an idempotency key.

- [x] **PASS (scoped engineering)** E12 receipt capacity visibility: operator status exposes aggregate used, pending, completed, remaining and full counts with no receipt contents; 21 focused tests and [exact-head offline CI 52512470502](https://github.com/HKcode22/ReplitTranvr/actions/runs/52512470502) passed. Retention and safe capacity expansion remain open.
- [x] **PASS (scoped engineering)** E12 operator projected-watchlist count: exact [offline CI 52514496880](https://github.com/HKcode22/ReplitTranvr/actions/runs/52514496880) passed targeted and full suite. Feed ingestion and partner acceptance remain OPEN.
- [x] **PASS (scoped aggregate readback)** E09 independent aggregate subgroup readback: pinned artifact 18135509774, all 18 target/candidate/capacity partitions and origin/carrier/month conservation, exact original review budget parity, readable net captures and false/unknown reviews; two tests passed in [CI 52505582054](https://github.com/HKcode22/ReplitTranvr/actions/runs/52505582054). No new source or base-model fit. [checkpoint 671](../../checkpoints-progress/2026-12-29/2026-12-29T10-55-00-000Z-e6790febb88c.md).
- [x] **PASS (scoped retrospective readback)** E09 bounds for ungraded reviewer-slot outcomes: exact [CI 52517832832](https://github.com/HKcode22/ReplitTranvr/actions/runs/52517832832) completed 5/5 source-free Python tests, pinned artifact 18135509774, and 18 checked matched target/candidate/capacity comparisons with origin/carrier/month bounds and no promotion. At 10% capacity origin routing gained 24 known cancellation and 43 known Material60 captures on the exposed cohort; both replaced-slot unknown counts were zero. Prospective utility/partner acceptance remain OPEN. [Checkpoint](../../checkpoints-progress/2026-12-29/2026-12-29T12-11-29-409Z-113c61343699.md).
- [ ] **HOLD** Real authorized TravelPlex cases, source receipt/independent outcomes, ticket/policy verification, private hosting and partner acceptance. LIVE_CUSTOMER_HOLD.

## 6. Human decision and safety

Authorized advisor checks exact ticket, waiver, fare, corporate policy, interline, connection and real availability in permitted system. Alternative airline usually new ticket absent contrary proof. No autonomous issue/change/cancel, traveler email, notification or fare/seat promise. Log actual sent/unsent decision, source, outcome time, lead time, missed/false review, action and effort. Unknown/not due not negative. PII separate restricted storage, minimal retention, scoped secrets/permissions. Existing Replit PostgreSQL instance only with actual schema/role/rights/privacy/retention readback and explicit approval. No guessed database write, new DB/role/migration or UV022 clean.flight_snapshots/flight_outcomes mixing. No extra paid ADB. At freeze provide exact release package, runbook, security, rollback, supported limitations, independent acceptance and explicit GO/HOLD. If external dependency absent deliver actual tested work and truthful HOLD, never fictional customer package.

## 7. Consolidated originals

- [DELIVERY.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/DELIVERY.md) (`09717c6ccd3da76b2323c38ea7737b086cb08e01`)
- [PILOT_CONTRACT.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PILOT_CONTRACT.md) (`b52958270b4d4caab556e9ecaa4a6b73b887059f`)
- [PRODUCT_MODEL_GOAL.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PRODUCT_MODEL_GOAL.md) (`8c574300c544abc434a614c98db497190b3c52ff`)
- [TEAM_COMBINED_MODEL_DIRECTION.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/TEAM_COMBINED_MODEL_DIRECTION.md) (`19fdf98a1d1d858c7ae199cf55b93a3cf81ad8c6`)


## 8. Current model families, responsibilities and intended evolution

[Current live model census](../../checkpoints-progress/CURRENT_MODEL_INVENTORY.md) records actual saved artifacts, family, head/horizon, target, reported and verified fit counts, metrics and release status. It is updated independently of this binding product direction.

| Architecture | Goal | Improve next |
|---|---|---|
| Combined V1 historical HGB/LightGBM ensembles | Original benchmark, nine heads | Preserve lineage and compare qualified feature/target equivalents, not replace artifacts |
| Combined V2 LightGBM nine heads | DOT, cancel, material at T24/T6/T120 | Original matrix and source availability audit, matched per-head grade, native parity |
| Combined V3/V3.1 nine heads | Richer original combined shadow; V3.1 policy not newly fitted weights | Verify actual feature-source clocks, safe missingness, target calibration/grade, restricted supported scope |
| BTS static logistic/HGB/tree research | Cheap schedule prior, meaningful baseline | Causal history, scale/recency, calibrated cancel and M60, robust fallback |
| FAA/weather rich LightGBM/CatBoost | Improve useful risk with early operational context | Full eligible 2025 coverage; group ablations, origin/dest/peer, quality and outage |
| Source-specific specialists/joint/ensemble | Handle unavailable dynamic inputs, preserve coherent marginals | Matched support and calibration, label-independent routing; no automatic switch |
| Conditional severity / connection | Support actual advisor intervention | Separate labels/quantiles and connection truth; no inference from composite alone |

No number of model fits establishes customer readiness. Distinguish stored file count, unique weights, head count, model families, experiment configurations, actual full fits and commercial approval.

## 9. Concrete end-to-end product acceptance scenarios

These are requirements to test on actual authorized cases; synthetic tests can only establish software behavior. Each scenario needs exact source/input, expected contract, actual result, refusal or user-facing behavior and CI/runtime receipt.

| Scenario | Expected supported behavior |
|---|---|
| Booked operating flight with verified source | Exact carrier/leg/date/UTC, schedule version, eligible horizon; correct frozen risk and clear source age, no disclosure of PNR |
| Codeshare, duplicate, revision or removed segment | Resolve actual operating identity or refuse; preserve prior frozen receipt, no duplicate grade or stale card |
| Missing, stale, contradictory or inaccessible source | Explicit status/why, qualified fallback only or no-score; never fake clear weather/normal status/assigned tail |
| Elevated cancellation or material delay | Calibrated target-specific probabilities with support, review priority at advisor capacity, evidence and human verification; no promise event occurs |
| Real departure-board alternative | Existing authorized board/timestamp; eligible same-route/connection, local time and same-ticket/new-ticket caveats; no guessed availability, fare or waiver |
| Policy or ticket unknown/refused | Clear missing requirement and human follow-up; no automatic action |
| Due independent outcome | Original forecast matched by exact version/horizon, one grade, unknown or not due retained, honest false/missed review and lead time |
| Restart/network outage | Recover lease and append receipts without duplicates, fail closed, bounded retries, preserve lawful data; rollback tested |
| Real advisor trial | Authorized real itinerary and existing workflow comparator, actual human review/time/effort/policy feedback, no unauthorized emails or booking |

### Delivery package checklist

- [ ] Product scope and actual TravelPlex approved workflow; supported target/horizon/carrier/airport/source and known exclusions. **HOLD** — actual partner-approved workflow absent.
- [ ] Exact build/weights/calibration/feature manifests, version and reproducible evidence; native parity and release safeguard. **ADVANCED** — exact candidate manifest/weight census and predecessor CI verified, release package and original matrices not certified.
- [ ] Advisor-readable interface with confidence, freshness, actionable reason, no-score, verified ticket/policy caveat and human acceptance. **ADVANCED** — advisor interface and synthetic same-booking tests; actual advisor acceptance absent.
- [ ] Secure hosting/runbook, auth/roles, private data location and retention, secrets handling, retry/health/monitoring, restart and rollback; owner steps only if necessary. **IN PROGRESS** — durable intake receipt restart/retry tests passed; local pending-effect recovery verified by CI; approved hosting and broader runtime recovery remain.
- [ ] Independent outcome and paired workflow evaluation, actual sample/coverage/false/missed review, model limits and supported prospective claim. **HOLD** — historical paired diagnostics verified, prospective independent evaluation absent.
- [ ] Explicit owner/partner GO/HOLD per capability, not blanket ready merely by deadline. **HOLD** — release safeguards preserved; no actual partner GO.

## 10. Research-to-serving contract

The serving package must use exactly the admitted training feature order and units, source eligibility rules, categorical dictionaries, missingness, model/calibrator hash, target/horizon, and support conditions. Native reload plus Node/Python parity when applicable; a model is not deployed merely because CI saved an artifact. Validate threshold/decision separately from probability. Freeze source identity, cutoff and schedule revision, preserve previous predictions. Compare drift and no-score/coverage over actual periods, disable only affected unsupported capability; rollback to approved incumbent or no-score, never experimental fallback automatically.
