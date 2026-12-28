# Travnr — combined product and model direction

**Effective December 27, 2026 Pacific. Binding pilot product contract and technical direction.** [Execution checklist](EXECUTION_PLAN.md) is the only working plan; [scientific standard](../02_ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md) remains binding; [ML methods](../02_ML_SCIENCE/ML_METHODS.md) is reference. Earlier 15-minute historical classifier preserved as distinct legacy target. No original-study authorization or automatic release.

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

| Area | Done when | If missing |
|---|---|---|
| P0.1 Schedule and identity | Real permitted itinerary, exact operating leg/version/time, codeshare and dedup; roster frozen | No real flight inference |
| P0.2 Operational status | Permitted original live source, freshness/clocks/version and independent outcome source | Unknown; no live status claim |
| P0.3 Inbound assignment | Verified cutoff assigned tail/prior leg, or independently admitted reduced-source alternative | No aircraft-dependent inference |
| P0.4 FAA/weather | Qualified issue/receipt/validity/station/rights at intended horizon, or admitted reduced-source alternative | No unsupported dynamic feature |
| P0.5 Forecasts | Native reproducible coherent calibrated model, scope/coverage, probability and useful review vs baselines | Research-only / no-score |
| P0.6 Independent prospective evaluation | Frozen original forecast before independent matured outcome, matched lead time/accuracy/capture with uncertainty; independent promotion where changing incumbent | No live efficacy claim |
| P0.7 TravelPlex integration | Actual authorized itinerary through human review, real ticket/waiver/policy/connection facts, feedback; no automated booking | Fixture/engineering only |
| P0.8 Privacy, security, hosting | Consent, rights, auth/least privilege, protected storage, budget/retention, restart/monitoring/rollback, exact CI | No real customer deployment |
| P0.9 Advisor trial and acceptance | Actual partner scope/owner approval, human workflow, effort, misses/false reviews, feedback | LIVE_CUSTOMER_HOLD |

P1: more features/models, broader coverage, reliability and speed; not extra gates solely to inflate feature count. Optional missing feature is not global blocker for independently valid static research. Separate historical research, software integration, authorized prospective feasibility, independently validated model release, customer production. Each has distinct evidence. Release only supported approved scope. Green CI and 4–5 cases alone cannot establish broadly validated accuracy.

## 6. Human decision and safety

Authorized advisor checks exact ticket, waiver, fare, corporate policy, interline, connection and real availability in permitted system. Alternative airline usually new ticket absent contrary proof. No autonomous issue/change/cancel, traveler email, notification or fare/seat promise. Log actual sent/unsent decision, source, outcome time, lead time, missed/false review, action and effort. Unknown/not due not negative. PII separate restricted storage, minimal retention, scoped secrets/permissions. Existing Replit PostgreSQL instance only with actual schema/role/rights/privacy/retention readback and explicit approval. No guessed database write, new DB/role/migration or UV022 clean.flight_snapshots/flight_outcomes mixing. No extra paid ADB. At freeze provide exact release package, runbook, security, rollback, supported limitations, independent acceptance and explicit GO/HOLD. If external dependency absent deliver actual tested work and truthful HOLD, never fictional customer package.

## 7. Consolidated originals

- [DELIVERY.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/DELIVERY.md) (`09717c6ccd3da76b2323c38ea7737b086cb08e01`)
- [PILOT_CONTRACT.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PILOT_CONTRACT.md) (`b52958270b4d4caab556e9ecaa4a6b73b887059f`)
- [PRODUCT_MODEL_GOAL.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PRODUCT_MODEL_GOAL.md) (`8c574300c544abc434a614c98db497190b3c52ff`)
- [TEAM_COMBINED_MODEL_DIRECTION.md — original](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/TEAM_COMBINED_MODEL_DIRECTION.md) (`19fdf98a1d1d858c7ae199cf55b93a3cf81ad8c6`)
