# UV022 Phase 6B — governing-document completion and remaining-work audit

**Baseline:** `66304bb0f4e2b1685eec3b75ed3def5f25b15010` on `phase6b/uv022-clean-restart`. [Exact hosted CI 50442682935](https://github.com/HKcode22/ReplitTranvr/actions/runs/50442682935) all four jobs passed (155642454819, 155642455065, 155642455229, 155642455346). Previous exact `e341f51e2a46641a2cba2d6bdf81aa3f369f14ef` passed 4/4 hosted and owner 50/50 focused tests. These are candidate engineering results, not production adoption. This audit is an execution checkpoint, not a second governing document or replacement tier register. It distinguishes implemented/tested, native staging, remaining engineering, and evidence/authority. No exact live role plan was configured in the owner's Replit diagnostic; do not repeat the same diagnostic as a coding task.

## Source and scope

Read [AGENTS](../AGENTS.md), [governing hub](../CURRENT_GOVERNANCE/README.md), [status](../CURRENT_GOVERNANCE/DOCUMENT_STATUS_MATRIX.md), [precedence](../CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md), [Phase 6B](../CURRENT_GOVERNANCE/PHASE_6B.md) §§1–11 and later amendments, [Phase 5B](../CURRENT_GOVERNANCE/PHASE_5B.md) §§1–5 and clean-restart direction, [f.8](../CURRENT_GOVERNANCE/V3.9_F8_FULL_PLAN.md) and [current crosswalk](../CURRENT_GOVERNANCE/V3.9_CURRENT_EXECUTION.md), [C+D](../CURRENT_GOVERNANCE/C_PLUS_D_ARCHITECTURE.md) §8, [E](../CURRENT_GOVERNANCE/AMENDMENT_E_CANONICAL.md), [paired observability](../CURRENT_GOVERNANCE/AMENDMENT_E_PAIRED_OBSERVABILITY.md), [Packet A](../CURRENT_GOVERNANCE/PACKET_A_SOURCE_CUSTODY_DESIGN.md), [Packet B](../CURRENT_GOVERNANCE/PACKET_B_DERIVED_RELEASE.md), [field correction](../CURRENT_GOVERNANCE/REFERENCE/PACKET_AB_FIELD_PRESERVATION_CORRECTION.md), [field parity](../CURRENT_GOVERNANCE/REFERENCE/FIELD_PARITY_AUDIT_NO_GO.md), [canonical tier ledgers](../CURRENT_GOVERNANCE/TIERS/README.md) and [issue #413](https://github.com/HKcode22/ReplitTranvr/issues/413). Audit covers governing workstreams, not a complete line-by-line recertification of every historical I/T or production permission. Dated main evidence is not UV022 deployment. Work simultaneously on compatible gaps, prioritizing P0 preservation/admission and P1 causal repairs; distinguish downstream model work and optional future scope from current launch.

## Full workstream inventory at the baseline

| # | Scope | Governing reference | Implemented / tested / available at baseline | Remaining engineering or verification |
| --- | --- | --- | --- | --- |
| 01 | Original 31-day calendar, sampling frame, 20/5/6, washout, original draws and signed day publishing | f.8 §§4–9; current execution; Phase6B §§2–3 | Existing main calendar solver, signed-day reader and frozen inputs; no elapsed scope reconstruction | Verify current eligible dates/draws and exact owner calendar/pin; prospective successor finite calendar transition; no redraw. No replacement calendar engine. |
| 02 | Budget, pacing, quotas, STOP, irreversible reservation | f.8 §§3,11,14; C+D; F003/F010/F016 | Existing one-original V0080 reservation/receipt, exact prearm/pacing and no-replay tests; multi-page generic primitive is not admitted by original child | Complete protected adoption and fresh scoped seven-category/UTC cap, account/Alert/STOP readback; evaluate 5/15s counterfactual, no spend. |
| 03 | SOURCE FIDS request, native identity, immutable original, population and physical attempt | F003/F005/F017; Packet A; current execution §3 | source.mjs, production.mjs, signed-day.mjs, uv022-source-runtime; actual prior SQL disposable regression; staged native SOURCE child | Reconcile genuine exact physical GET→original→population→timely member denominators, raw expiry, acknowledged 204/5xx vs unknown; host adoption not established. |
| 04 | PREPARE, private signed roster publication, exact enrollment | C001/C002; S004/S019/S026; V0091/V0114 | Existing protected later enrollment adapter, signed roster and task admission, independent original-main staging | Actual protected day publisher/issuer, enrollment and roster readback; audit native T24 and later enrollment caller coverage; no new queue. |
| 05 | C+D controller, independent bounded workers and rolling restart | C+D §§3–5,8; C009/C010 | worker.mjs, runtime.mjs, one-wake.mjs, lease watchdog connection; offline peer isolation | End-to-end native parent/child, scheduler/relay, restart and same-task fencing; confirm exact deployed pins and capacity; avoid duplicate scheduler. |
| 06 | Independent T24 comparator and V0081 witness | E; S012/S021/S024; C001/C002 | Existing queue and witness-specific role, scoped proof admission | Verify original T24 owner and native writer/witness, exact cutoff and lawful independent receipt; no T24 veto on separately admitted T6. |
| 07 | Principal independent T6 | E; Phase6B §8; S005/S012/S019/S029 | pre-queue.mjs, signed-day.mjs, pre-attestation.mjs, original Stage14/atomic PRE; fixture independent horizons | Finish original-main scheduled caller and detached exact T6 proof/attestation publisher connection; prove ontime original readback independent of optional peers. |
| 08 | Independent T90 update | E; C+D; S019/S024 | Existing shared later PRE worker and isolated horizon scopes; fixtures | Native T90 owner and immutable update readback, no overwrite of T6; paired comparisons only where observed. |
| 09 | Actual PRE writer, durable queue, lease expiry and unknown COMMIT | C+D §8; F026/F027/F033/F048 | Existing V0087/V0088/V0092 queue and Stage14; production-shaped SQL contracts, no-replay and peer regression | Measure original real Stage14 lane 1/2/4/8/16 × 50/100/250/500 overlaps, p95/p99, locks, serialization, pool and cutoff margins; complete full staged original integration/fault injection. |
| 10 | Prospective timing profile | Phase6B §11; F033/S024 | Reviewed timing plumbing, old geometry remains; 900/900/300 execution and 300s review lead are distinct proposals | Compare 900/600/300 leads, profile signer/producer/registry/claimant/writer/witness compatibility and prospective review; do not activate from test. |
| 11 | Packet A operational field custody | Packet A/B correction §3–4; f.8 §§6–7 | Existing raw/source population, private signed archive, clocks, expiry; authentic SQL fixture coverage | Full actual catalog/lineage and source-specific expiry inventory, preserve all identity/route/tail/cutoff and received clocks; no long-term raw copy. |
| 12 | Packet B independently reviewed transformations and signed PRE fragment | Packet B; field parity; S014 | packet.mjs/pre.mjs/review-wake.mjs; atomic fragment and native signed archive publication tests | Complete native independent signer/publisher handoff, authentic field classification, rights-approved reconstruction tests, actual independent readback before expiry. |
| 13 | Six native FIDS feature slots | E; field parity audit | Native Stage14 selector connected; fixture values and missingness tested | Prove actual original source→selected flight/horizon→exact feature→signed field proof→PRE/Packet B for each, rights disposition not equivalence. |
| 14 | Four NOAA METAR/TAF feature slots | f.8 §10; E; S005 | noaa-original.mjs, noaa-weather-tick.mjs, noaa-metar.mjs, noaa-taf.mjs; disposable custody and selection | Actual authorized weather producer/reader, station+forecast issue/validity/cutoff, lawful source archive and native join; missing route weather honest; no extra veto. |
| 15 | Two prior-aircraft ADS-B fields | E; C008; ODbL | adsb-original.mjs, adsb-pre.mjs, supplemental runtime/fixture | Actual independently approved ADSB.lol source rights and same-tail/leg linkage, captured clocks and native feature proof; not gate-out. |
| 16 | Four history/turnaround/congestion fields | f.8 §12.2.1; E; S008 | historic-pre.mjs; native bitemporal readback adapter; fixtures | Connect actual existing restricted history reader and evidence reviewer to native proof; prove support counts/as-of, multi-record derivation, no leakage or fabricated counts. |
| 17 | Detached POST original acquisition | F042/S039; E; C003 | post.mjs, production.mjs, signed-day.mjs; existing detached reservation/recovery SQL and adapters | Wire actual native protected owner/signed request publication/acquisition; preserve original group and independent schedule cutoff; prove no second paid original. |
| 18 | Detached POST recovery and signed review/settlement | Packet B; F042/F048; S039 | association.mjs, review-wake.mjs, packet.mjs; staged native settlement and archive publication; PG16 readback tests | Complete exact original native reviewer/producer/receiver connections, restricted separate role and signed publication/settlement positive live evidence; reconcile expired source via lawful retained proof. |
| 19 | Continuous physical gate-out primary, cancellation/diversion, negative delay and censoring | E; F029/C004 | physical target adapter and native qualification tests; conditional schedule target separate | Authentic same-operating-leg actual gate-out evidence and rights (or independently reviewed prospective endpoint decision), separate cancel/unknown/censored; no estimate or ADS-B proxy. |
| 20 | AIRBORNE/arrival ETA and receiver/Alert scoped obligations | f.8 §§6–7,11; E; C008 | Historical main retained receiver/ADSB foundation; clean branch ADS-B PRE candidate | Audit original scoped airborne/OOOI and raw-before-ACK path; no ordinary REST prerequisite; only actually authorized receiver/Alert route and separate budget, label and clock semantics. Route/en-route weather not established. |
| 21 | Independent retention and due-only primary/private/research expiry | F015/F041; S040; Packet A/B | Existing primary/private/research expiry, readback and bounded independent retention; disposable PG16, staged retention owner | Verify actual installed roles and positive physical deletion/zero due before deadlines incl. private index revisions, source-specific surfaces, backups/PITR/log copies; no rights extension. |
| 22 | Restricted DB roles, ACLs, schemas and indexes | C005/C009; Phase5B S009/S010/S022 | roles.mjs, protected-runtime.mjs; authentic original migration fixtures; staged V0130/V0131 only | Obtain genuine reviewed exact-code contract, actual catalog and endpoint proof, compare existing schema with staged requirements; no generic credentials/new role or migration by assumption. |
| 23 | Heartbeat, watchdog, alert/notification, recovery and metrics | C+D §8; C010; S011/S025/S026 | Existing native watchdog integration; redacted lane counts and no-replay receipts | Audit actual relay→native worker job liveness, queue/backlog/unknown commits/retention/STOP plus linked scientific denominator daily evidence. Remove obsolete diagnostics only after proof. |
| 24 | Selective full-main integration and release/cutover | AGENTS; Phase6B §§5,7,10; S009/C007/C009 | 11 staged exact native connections; complete-main build and native tests; clean branch remains isolated | Finish remaining native caller connections; reconcile complete-main candidate PR, exact adopted tree/role-plan code pin, target/relay pin readback, no wholesale clean merge; safe rollback and no live change without owner authority. |
| 25 | Prospective continuation and measurable yield | Phase6B §§2–3,8,11 | Existing original calendar planning and retained inventory/QA primitives | Actual per-horizon/tier/source/split eligible/attempted/timely/PRE/Packet B/qualified label counts, unknown denominators, matched yield, predeclare successor coverage and rights/budget. No guaranteed full sample. |
| 26 | Downstream Phase7B | Phase6B §4; Phase7B | Retained candidate and research QA code/test exists | Preserve independently accepted components now; model training, calibrated validation, dataset eligibility and deployment downstream, not a launch gate. |

## Canonical failure census (as recorded, not freshly recertified)

The existing closure matrix records 24 narrow corrections, 35 partial/open, 1 exact CI green/deploy pending, 2 historical losses. Counts are the matrix's own retained snapshot, not a new current closure total. All 62 failure IDs accounted below; open historical families must not be replayed or assumed to require new coding solely because binary closure is absent.

**Narrow closed:** F001, F002, F004, F006, F009, F013, F014, F022, F025, F028, F032, F035, F040, F043, F046, F047, F049, F050, F052, F055, F056, F057, F058, F059.

| Not closed | Recorded classification | Risk | Workstream |
| --- | --- | --- | --- |
| F003 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | source_effectiveness |
| F005 | PARTIAL_OR_OPEN | P0_SCIENTIFIC | preservation_admission |
| F007 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F008 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F010 | HISTORICAL_LOSS_NO_BACKFILL | P0_SCIENTIFIC | release_reliability |
| F011 | PARTIAL_OR_OPEN | OPERATIONAL | source_effectiveness |
| F012 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | source_effectiveness |
| F015 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F016 | PARTIAL_OR_OPEN | OPERATIONAL | source_effectiveness |
| F017 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | source_effectiveness |
| F018 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F019 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F020 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F021 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F023 | PARTIAL_OR_OPEN | OPERATIONAL | preservation_admission |
| F024 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F026 | HISTORICAL_LOSS_NO_BACKFILL | P0_SCIENTIFIC | preservation_admission |
| F027 | PARTIAL_OR_OPEN | P0_SCIENTIFIC | preservation_admission |
| F029 | PARTIAL_OR_OPEN | P0_SCIENTIFIC | outcome_truth |
| F030 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F031 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F033 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F034 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F036 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F037 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F038 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F039 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F041 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F042 | PARTIAL_OR_OPEN | P0_SCIENTIFIC | outcome_truth |
| F044 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F045 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F048 | PARTIAL_OR_OPEN | OPERATIONAL | preservation_admission |
| F051 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F053 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | preservation_admission |
| F054 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |
| F060 | EXACT_CI_GREEN_DEPLOYMENT_PENDING | P0_SCIENTIFIC | preservation_admission |
| F061 | PARTIAL_OR_OPEN | P1_SCIENTIFIC | source_effectiveness |
| F062 | PARTIAL_OR_OPEN | OPERATIONAL | release_reliability |

All C001–C010 retain scope-specific engineering/deployment/validation distinctions: C001 atomic PRE/Packet B, C002 independent proof/rights, C003 standalone/detached POST, C004 physical evidence, C005 actors/watchdog, C006 SOURCE effectiveness, C007 commissioning/pins, C008 prospective scientific evidence, C009 integrated adoption/simplification, C010 continuity/retention/relay. See exact [recovery register](../CURRENT_GOVERNANCE/TIERS/RECOVERY_REGISTER.md). Existing W/H and I/T remain linked there and in the closure matrix; do not renumber or infer blanket closure.

## All forty simplification assignments

The short status extracts are from the canonical S register's primary row, not a new status decision. Historical ENG_CLOSED means the narrow tested mechanism only. Later dated entries control their applicable scope; preserve all original receipts.

| ID | Governing assignment | Canonical status extract (historical/scoped) |
| --- | --- | --- |
| S001 | Repeated whole commissioning after non-atomic GitHub status metadata drift; bounded fresh read-only snapshot instead of starting stage again | ENG_CLOSED for existing tested bounded commissioning reconciliation; DEPLOY_PENDING Day8 |
| S002 | Giant copied shell, duplicate inactive protected preview, manual assembly of identical policy and separate secret-install workflow | ENG_CLOSED for exact policy reuse; DEPLOY_PENDING |
| S003 | Historical plans, stale instructions and competing reading order | ENG_CLOSED for deployed #984 consolidated controlling addendum |
| S004 | Repeated policy copies / secret distribution and legacy successor selector paths after tokenless derivation | ENG_CLOSED scoped legacy-path removal I208/T205 on e83992b2 45/45; DEPLOY_PENDING actual active SOURCE policy readback; historical read-only custody retained |
| S005 | Optional weather/ADSB/context blocks otherwise admissible base PRE | ENG_CLOSED at faeba9e8; DEPLOY_PENDING; VALIDATION_PENDING actual PRE Dec11: prior I244/T241 canonicalized without changing its identity; C008 actual airborne production commissioning still open. |
| S006 | Whole conditional POST page aborted when one T6 has no live scoped Packet B mapping | ENG_CLOSED for tested peer paths; VALIDATION_PENDING; Dec3 witnessed publisher peer isolation ENG_CLOSED scoped exact 07924617 (59 pass, 33 skips); DEPLOY_PENDING; Dec4 lazy standalone custody and exact signed peer selec |
| S007 | Separate duplicate native/conditional processing where only evidence tier differs | ENG_CLOSED for tested shared path; VALIDATION_PENDING; Dec3 witnessed publisher peer isolation ENG_CLOSED scoped exact 07924617 (59 pass, 33 skips); DEPLOY_PENDING; Dec3 existing protected resources/source scope delivery |
| S008 | Repeated per-flight source/group reads and serial round trips | S022 scoped clock reuse ENG_CLOSED; S032 conditional group planning read batch green at e02be840; in-read local expiry correction ENG_CLOSED exact 85b24412 39/39; further measured N+1 optimization only ; I203/T200 single |
| S009 | Repeated full-suite releases and per-PR hand-coded mode branches / stale blob pins | ENG_CLOSED for tested launcher/V6/workspace prep, owner-installer isolation, explicit owner-controlled draft promotion, and removal of the oversized npm-cache restore; exact #997 head `3442c124` passed 64 checks with 33  |
| S010 | Redundant repeated readbacks of already-installed migration/roles | ENG_CLOSED tested stack installer and reuse; DEPLOY_PENDING |
| S011 | Retention-only dashboards and source counts being treated as science | ENG_CLOSED shared release CI and scoped duplicate migration census removal at exact #997 `f46bfe8d`; disposable PG16 job 144068596419 passed 12/12; VALIDATION_PENDING science denominator; I202/T199 current later PRE glob |
| S012 | Treating T24 availability as optional or mandatory by accident | ENG_CLOSED existing native mechanism; owner design DECISION_CLOSED; new prospective compiler ENG_CLOSED scoped regression at 305bbe33; standalone signed PRE/POST receipt verifier and one-row censored T6 bundle preparatio |
| S013 | Repeated outcome assembly / separate paid calls for each member or horizon | ENG_CLOSED tested settlement reuse; DEPLOY_PENDING; VALIDATION_PENDING |
| S014 | Permanent raw copying or unnecessary Packet A → B duplication | I260/T257 exercises the existing V0116 writer and independent reader against a canonical Packet B bundle shape without introducing a new storage table or role. Actual lawful Packet B field parity and production data rema |
| S015 | First-attempt-only offline release checks | ENG_CLOSED at faeba9e8 for exact offline reruns/attempt-bound job checks; DEPLOY_PENDING |
| S016 | Redundant CI unrelated owner-script triggers | ENG_CLOSED at faeba9e8 for scoped historical trigger and shared 37-path gate; DEPLOY_PENDING; Dec4 main-base job 145314667473 failed two real private-custody tests with PG16 40001 (including commit refusal); separate con |
| S017 | Repeated V6 pin edits in CI/tests | ENG_CLOSED single V6 pin and stale-ancestor test expectation at exact candidate c3dd27cb; V6 hosted verification and full exact PR CI passed; DEPLOY_PENDING adoption/publication; Dec4 paused target/relay pin recovery and |
| S018 | Documented HTTP204 fails body validation and entire SOURCE workflow | ENG_CLOSED; DEPLOY_PENDING |
| S019 | Global quarantine veto and repeated per-singleton lease reaper block independent flights | ENG_CLOSED exact tested scope; DEPLOY_PENDING |
| S020 | Universal prior reserved-response binding equality in continuation | ENG_CLOSED exact tested scope; DEPLOY_PENDING |
| S021 | Authenticated local T24 roster checked again against missing global environment | ENG_CLOSED at 5c466e5c 34/34; DEPLOY_PENDING; VALIDATION_PENDING |
| S022 | Repeated role/session checkout and catalog checks during DB clock polling | Earlier clock-poll scope remains ENG_CLOSED at 305bbe33. UV022 direct-login session reuse I261/T258 is ENG_CLOSED for its scoped behavior at exact hosted run 49855646023; role-switched, unmarked and uncertain sessions re |
| S023 | Overlapping production admission/arm/hosted and route flags complicate pause and restart | ENG_CLOSED scoped matching inactive shadows I209/T206 verified exact green successor; DEPLOY_PENDING owner execution; independent STOP, arm and retention purposes preserved |
| S024 | Three-minute PRE execution window vs ten-minute wakes; paired comparator dependency | Owner prospective direction approved; exact 15/15/5-minute early windows proposed; I204/T201 legacy runtime geometry remains ENG_CLOSED exact cd4c96f4 42/42. I221/T218 binds exact canonical profile bytes to the prospecti |
| S025 | Heartbeat stale native cron observations despite actual relay-triggered worker runs | ENG_CLOSED scoped regression at 305bbe33; DEPLOY_PENDING; current-main relay-dispatched watchdog and retention success 47032994614/47032488766, native cadence not established; Dec4 relay #34 d99bd312 scoped ENG_CLOSED (3 |
| S026 | Intentional paid disarm causes red nonpaid scheduled jobs; cleanup depends on paid arming | ENG_CLOSED scoped I195/T192 at 305bbe33; #998 I195/T192 PRODUCTION_DEPLOYED; broader I218/T215 code scope ENG_CLOSED at #997 exact `ffeebbe9`, watchdog-safety job 144034265040 passed. DEPLOY_PENDING for I218 adoption; na |
| S027 | Concurrent release branches with conflicting .replit source pins and repeated integration CI | ENG_CLOSED combined tested tree and single V6 source pin; exact e83992b2 45/45, f2cad634 45/45, 6fb0b2b0 46/46; DEPLOY_PENDING; integrated #997 source ancestor c3692546, fresh exact main CI and coordinated deployment pen |
| S028 | Duplicate manual F/I/T reciprocal links and closure-matrix copies drift when new defects are recorded | ENG_CLOSED for the tested projection and complete-census scopes: I206/T203 exact effc1bbb 42/42 and I219/T216 exact #997 head `ca0947b0` (55 executed checks passed, 33 skipped); latest exact #997 head `14b59a8d` also pas |
| S029 | Prospective policy derivation forces standalone scope null; paired POST compiler rejects coexistence | ENG_CLOSED scoped regression at 305bbe33; DEPLOY_PENDING; VALIDATION_PENDING |
| S030 | Legacy token-based six-secret conditional successor staging duplicates commissioned tokenless recipe | ENG_CLOSED exact e02be840 39/39; DEPLOY_PENDING |
| S031 | Protected custody preview compiles identical policy and validates all 31 plan pins twice | ENG_CLOSED exact e02be840 39/39; DEPLOY_PENDING |
| S032 | Conditional POST planning page repeats restricted role/ACL checks and a separate transaction per flight; expiry of a peer can discard otherwise live groups | e02be840 39/39 for original batching; in-read individual expiry correction ENG_CLOSED exact 85b24412 39/39; DEPLOY_PENDING |
| S033 | Duplicate identical aggregate CI suite execution | ENG_CLOSED scoped actual hosted test evidence; DEPLOY_PENDING |
| S034 | Permanent authority mixed with dated operational and pilot-specific instructions | ENG_CLOSED index and navigation update authored; DEPLOY_PENDING coordinated adoption |
| S035 | Identical per-day packet counts repeated for each near-expiry original | ENG_CLOSED scoped; DEPLOY_PENDING; superseding DEPLOY_PENDING: #1001 PRODUCTION_DEPLOYED 328d9b84, performance validation separate |
| S036 | Duplicated conditional T6 PRE/POST evidence reconstruction | ENG_CLOSED scoped; DEPLOY_PENDING |
| S037 | Three active private readers duplicate setup and swallow uncertain rollback | ENG_CLOSED scoped; DEPLOY_PENDING; Dec3 I109/T103 native hint lifecycle reuse ENG_CLOSED scoped exact e13c686d (59 pass, 33 skips); DEPLOY_PENDING; Dec3 conditional retained-PRE snapshot reuse and declaration repair ENG_ |
| S038 | Separate count and private registry transport round trips in the same signed-day snapshot | ENG_CLOSED focused real PG16 and offline scope; DEPLOY_PENDING |
| S039 | Future POST and durable settlement coupled to expiring PRE operational custody (W068/W069/W075) | ENG_OPEN; partial detached adapters tested; protected transport, actual restricted dispatch and independent durable settlement incomplete; prospective authority and actual yield separate; narrow host lane admission ENG_C |
| S040 | Physical retention coupled to other lanes and due-only execution at the hard maximum (W067) | ENG_OPEN; scoped dependency census and recovery tested; I258/T255's fresh due-only continuation now refuses foreign-due, same-clock, residual-work and hard-due cases in the offline candidate; live independent predeadline |

## Exact sixteen-field parity — all still require authentic source evidence

FIDS: origin_icao, destination_icao, operating_carrier, scheduled_arrival_utc, provider_revised_departure_utc, reported_pre_departure_status. NOAA: origin_metar_visibility_m, origin_metar_wind_kt, origin_taf_flight_category, destination_taf_flight_category. ADS-B: prior_aircraft_adsb_not_ground_reported, prior_aircraft_adsb_position_age_seconds. History: prior_aircraft_turnaround_minutes, prior_route_departure_delay_median_minutes, prior_airport_departure_delay_median_minutes, airport_congestion_1h. Structural 16/16 wiring and fixture parity do not prove a single real observed feature or its long-term rights. Packet A retains required operational fields under expiry; Packet B must record allowed transform or honest missingness/LONG_TERM_RIGHTS_REQUIRED without invented equivalence.

## Engineering performed after baseline

- Existing protected one-original SOURCE child now captures its exact host/run/role-plan/request configuration and rechecks before and after restricted catalog admission and live acquisition admission. A changed run or owner flag cannot be treated as current admission; previously observed response custody is not blocked by that added scope check. The already approved output path is captured before awaits. Added no-network regression for asynchronous drift. Actual SQL STOP/rights/budget, one original and no-replay are unchanged.
- Existing complete-main CI additionally exercises native POST observability/recovery and scoped group tests. These are tests, not live label acceptance.
- New candidate CI pending at creation. Workstream list is not a claim of all implementation complete. No main/pilot/production/paid change.
