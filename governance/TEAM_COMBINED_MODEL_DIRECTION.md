# Travnr pilot — unified combined-team LightGBM model direction

**Binding pilot-only governance expansion, December 20, 2026.** Read with [PILOT_CONTRACT](PILOT_CONTRACT.md), [PRODUCT_MODEL_GOAL](PRODUCT_MODEL_GOAL.md), [PILOT_RESEARCH_PLAN](PILOT_RESEARCH_PLAN.md), [TIERS/REGISTER](TIERS/REGISTER.md) and the [team evidence report](../reports/2026-12-20-pilot-team-model-audit.md).

## One team; preserve both contributor lines

Travnr has **one joint model effort**, not an owner model versus Mahid's model. @mahidbma merged combined LightGBM v1/v2 in [PR #1097](https://github.com/HKcode22/ReplitTranvr/pull/1097) and [#1098](https://github.com/HKcode22/ReplitTranvr/pull/1098), with intermediate GitHub commits authored by claude. Earlier owner-side public BTS cleaning, calibration, 34-month source research, six-family targets, NOAA/IEM issued weather, train-only network features, same-cohort CatBoost/LightGBM/XGBoost, and research provenance remain part of the **same** pilot. Develop and integrate all useful work without overwriting any teammate files or force-pushing. Preserve exact-previous-HEAD checkpoints.

The [clickable LightGBM training and evidence guide](../docs/LIGHTGBM_TRAINING_PROOF_AND_TEAM_DIRECTIONS.md) is the primary code map. Real serialized [v2 weights](../models/combined/v2/manifest.json) contain **DOT, cancellation and material heads at 2h, 6h and 24h**, scored by [the combined Node runtime](../server/ml/combined/combined-model.mjs); they are existing models and must not be replaced without true matched evaluation. A **genuine independent T−90** version is not present.

## Targets and evidence gates

TravelPlex's primary predeparture product needs **(1) cancellation probability, (2) operated gate-departure severity with conditional q10/q50/q90, ≥15/30/60/120m where support allows, (3) direct material risk: cancellation OR operated departure ≥60m**. The teammate v2's DOT target (arrival delay ≥15m OR cancellation OR diversion) is an important **additional research task**, not interchangeable with these departure-oriented outcomes.

The v2 [April/June 2026 historical grade](../research/model-showdown/round2/results/sealed-apr-jun-2026/grade.json) reports better DOT AUC, Brier and top-decile precision at T−2/T−6/T−24, with paired daily uncertainty, than the compared v1 component. It has no equivalent published April/June cancellation/material per-head grade. The April/June outcome periods were already examined by the wider project; they are NOT pristine project-wide holdouts. Final BTS aircraft tail and revised schedule may not have been available at the actual cutoff. Never promote a model or claim material customer accuracy merely from these DOT results.

**Measure:** same-flight eligible population, exact as-of issue horizon, source-unknown abstentions, class prevalence, train-only prevalence baseline, Brier/log loss, PR-AUC/ROC AUC, ECE/reliability, date-block confidence intervals, airport/route/carrier coverage and practical advisor review cost. Preserve cancellations as a separate event; unknown is not on-time. Use source/feature ablations on the same dates and original flight identities before accepting improvement.

## Aviation source strategy — beyond BTS

| Feature | Existing actual team code/source | Required proof before T−24/T−6/T−2/T−90 |
| --- | --- | --- |
| FAA ATCSCC programs, ground stops and daily plans | [FAA original artifact folder](../research/model-showdown/round2/data/), [builder](../research/model-showdown/scripts/round2/build_extra_live.py) | Advisory issuance, version/revision, receipt and durable timestamps, validity for the operating airport, commercial usage rights |
| NOAA NWS warnings and SPC outlooks | [combined weather builder](../research/model-showdown/scripts/round2/build_extra_live.py) | Actual issue/received/durable; NWS event start is NOT a receipt timestamp |
| Historical TAF/METAR | [real IEM TAF original study](../scripts/probe_iem_taf_archive.py) and [actual BTS-to-TAF source join](../scripts/bts_taf_join.py) | Published weather product, forecast period, amendments, original receipt, no guessed segment end |
| Aircraft and upstream leg | [historic fleet/aircraft builder](../research/model-showdown/scripts/round2/build_extra_hist.py) | The ACTUAL assigned tail or previous-leg was independently published and received before the requested issue cutoff; not BTS eventual final tail |
| Carrier/airport recent operating issues | [research-only bounded event-pressure helper](../server/ml/combined/research-pressure.mjs) | Distinct other flights, event observed ≤ published ≤ received ≤ durable ≤ cutoff, no private IDs, live rights/retention |
| Historical carrier/route/flight banks and published schedules | [baseline source loader](../server/ml/model.mjs) and [team feature builder](../server/ml/combined/features.mjs) | Published original schedule version, past outcome/publication cutoff, no revised postflight timetable membership |

**Use [nine-head v2 source feature audit](../scripts/audit-pilot-v2-feature-provenance.mjs) to identify source dependency by actual model input.** That schema-only audit is NOT real feature non-null coverage, external source rights or source-replayed model quality.

## Binding engineering priorities

**P0-A — training transparency:** Show real code, exact source/feature hashes, each fitted head's train/calibration/eval dates, UTC start/completion and monotonic **LightGBM fit seconds**, trained rows, saved model SHA, CI run/job and actual feature source provenance. The original teammate v2 trainer is [here](../research/model-showdown/scripts/round2/train_combined.py); its external working directory and intermediate Parquet training inputs were **not fully committed**, so the peer's original training duration has NOT been independently verified through GitHub CI. The older [actual official BTS LightGBM source training CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50633276911) did fit a separate cancellation/material LightGBM in GitHub; the newly instrumented [workflow](../.github/workflows/pilot-modern-tabular-research.yml) now records true per-fit times + model hashes/rows and uploads the report. It must **never** be relabeled as retraining peer combined v2. The additional [peer model readback workflow](../.github/workflows/pilot-combined-lightgbm-evidence.yml) verifies all nine serialized weights and Python/Node parity, not original training.

**P0-B — better data and same-population ML improvement:** Preserve and advance combined LightGBM v2 using better source-qualified FAA, NWS/SPC/TAF, true timely aircraft assignment and independently timed airline/airport operating events. Train on identical, strictly as-of source feature sets and test ablations, calibration, target-specific material/cancellation quality, support and missingness. Keep CatBoost/XGBoost and historical rates as matched challengers; 2026 TabICLv2/Mitra-v2 are optional GPU candidates, not assumed winners.

**P0-C — true T−90 and independent validation:** A 2-hour model selected for a 90-minute query is NOT an independently trained T−90 predictor; require a separate source-qualified cutoff, material/cancel and DOT evaluation. Reserve a genuinely future period not already exposed across the team; no repeated October/April/June model selection disguised as pristine held-out science.

**P1 — customer shadow:** Only owner-authorized source/rights/consent/retention for TravelPlex, no new paid provider or separate production customer data, independently captured pre-departure inputs and postflight outcomes, compare earlier useful advisor review and real false warnings against customer's existing tools. Do not auto-book, alert or promise a waiver. Existing Replit PostgreSQL may store an isolated research catalog **only after explicit owner role/schema/retention approval**; no pilot write into UV022 study tables.

## Evidence / closure

[Team research report](../reports/2026-12-20-pilot-team-model-audit.md), [five-factor decision register](PILOT_MODEL_IMPROVEMENT_DECISIONS.md), [LightGBM evidence guide](../docs/LIGHTGBM_TRAINING_PROOF_AND_TEAM_DIRECTIONS.md), [canonical progress TIERS](TIERS/REGISTER.md), [timestamped checkpoints](../checkpoints/README.md). Distinguish **source fitness**, **weights on disk**, **offline parity CI**, **actual original-source training**, **fresh prospective label evidence** and **commercial GO**. Never use green offline CI or a claim from an external workstation to imply the next stage is complete.
