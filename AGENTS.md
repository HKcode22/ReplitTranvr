# Pilot branch instructions
Read [governance/README.md](governance/README.md), [governance/PILOT_CONTRACT.md](governance/PILOT_CONTRACT.md) and [governance/PILOT_RESEARCH_PLAN.md](governance/PILOT_RESEARCH_PLAN.md) before engineering changes.
This is the independent public BTS ML experiment, not the UV022 AeroDataBox collector.
Only maintain server/ml, server/ui and the anonymous research preview in server/, commands in scripts/, tests in tests/, examples and short pilot governance. No copying UV022 worker/roles, exact signed f.8 calendar, C+D concurrency, Packet A/B ADB terms, migration tree or historical registers.
Never write to main or UV022, purchase provider API data, change production DB, merge pilot model release or treat past BTS fields as real T−6h observations. No traveler PII, PNR, secrets, raw flight source datasets or customer meeting notes in Git. The anonymous token-free demo is authorized, strictly limited to public schedule inputs and historical research outputs.
Require as-of timestamps for any added dynamic feature, chronological grouped split, sealed test, honest class/missingness reporting, immutable source fingerprint, actionable advisor-only output and regression tests. Keep dependencies and automation minimal.

Maintain the fresh pilot [TIERS/REGISTER.md](governance/TIERS/REGISTER.md) on substantive changes, validate cross-references with npm run tiers and tests. No inherited UV022 closures. Read [competitive strategy](governance/COMPETITIVE_STRATEGY.md). Work toward an earlier prototype completion (internal Dec 22, outer Dec 24) without treating research CI as customer acceptance.

## Mandatory timestamped pilot progress reports
Every substantive change to the `pilot` branch MUST add a new immutable UTC/Pacific-timestamped Markdown progress file under [checkpoints/](checkpoints/README.md) **in the same engineering commit**. Use `npm run checkpoint:write -- --summary "Actual implementation" --change "File-level change and outcome" --ci 50484447159` (repeating `--change` and `--ci` as appropriate); the CLI only permits CI run IDs from the existing pinned historical evidence catalog and truthfully marks this new commit's CI pending. Commit both the new Markdown and updated checkpoints/README.md. Fast CI `node scripts/verify-pilot-checkpoints.mjs --require-head` rejects substantive commits without a new checkpoint. This is a distinct small chronological archive; do NOT append new progress exclusively to the oversized historical governance/CHECKPOINTS.md. Do not invent successful training, source receipts, customer access, deadline completion or current commit's CI status.


## Combined team LightGBM / aviation evidence (December 20)
Read [binding pilot coauthor model directions](governance/TEAM_COMBINED_MODEL_DIRECTION.md) and [clickable actual trainer, trained LightGBM weight and CI proof map](docs/LIGHTGBM_TRAINING_PROOF_AND_TEAM_DIRECTIONS.md) before altering combined, source or historical model code. The combined v2 LightGBM models merged by @mahidbma and original public BTS/weather/CatBoost/XGBoost research are **one team's work**; preserve both. Maintain separate historical DOT vs cancellation/material label semantics, external FAA/NWS/TAF issue/receive/durable and tail assignment verification. The original peer's GitHub model parity checks do not prove that its multi-source fitting ran in GitHub nor how long it took. The owner's official BTS LightGBM workflow now reports real fitting seconds on a separate source cohort; never conflate these. No new paid source, main/UV022 edit, production PostgreSQL write, auto alert or unverified customer-readiness claim.


**Before changing FAA/NWS/aircraft or combined models:** read [the binding original aviation source provenance and source-access research plan](governance/AVIATION_DATA_PROVENANCE.md). Do not turn historical FAA advisory claimed SIGNATURE into a proven receiver clock, NWS VTEC event-start into issuance, or final BTS tail into a live assigned aircraft. One-shot old-date FAA original HTML source/peer Parquet comparisons are research-only, bounded and no secrets/paid/production data.


Pilot data-first engineering: [same-flight FAA + archived TAF + BTS four-horizon source joins](scripts/bts_faa_horizon_join.py) preserve unknown FAA program intervals and source received/durable uncertainty. [Temporary historical data provenance questions](governance/AVIATION_DATA_PROVENANCE.md) must not be interpreted as deletion without original external workstation evidence. Do not read raw/paid UV022 provider data into pilot.


## Binding learning-friendly pilot scientific engineering
The owner is learning advanced ML engineering from a bachelor's-level data-science background; proactively investigate and implement sound software/science decisions, run code and CI, and explain source/training/validation concepts with real counts, meaningful paths and evidence. Never assume they know model leakage, forecasting as-of clocks or CI storage. [Scientific standard](governance/SCIENTIFIC_DATA_AND_ML_STANDARD.md) and [beginner handbook](docs/PILOT_ML_DATA_TRAINING_HANDBOOK.md) are required reading for pilot changes. Distinguish original combined v2 3m **per-head cap** from measured count (unknown), separate public BTS static 300k split, small 2024 timed LightGBM fit and 3412 research source features. Preserve one team and actual original scripts/weights; never invent deleted data, source rights, precision or customer-ready gates.


Original team FAA derived event source rows have only *minute precision* without immutable advisory IDs. Source integration MUST refuse conflicting same airport/program/claimed-issue-minute actions rather than choose Parquet row order. Keep absent, unknown original interval, contradictory actions, proposed, cancelled and confirmed-active distinct. Preserve source-bound feature vector NULL and no-customer flags and give beginner-readable actual CI evidence.


Source coverage before retraining: read [complete seven-day BTS×FAA×IEM source experiment](docs/PILOT_AVIATION_SEVEN_DAY_SOURCE_EXPANSION.md). The earlier 853 two-day samples came from a **120k first-source-record cap**, not the complete two-day airport population; do not equate 3,412 4-horizon feature vectors to 3,412 independent flights. New pipeline streams the full April BTS month with official SHA and analyses all eligible April 1–7 ATL/ORD/STL flights, with raw files runner-local, aggregated records only, no labels/accuracy/cutoff promotion.


Seven-day public source coverage is full-row census (not 120k first-month-row sampling). Repeated BTS rows with equal airport/scheduled UTC/minute and horizon may reuse one *source-only* FAA/TAF snapshot, but all original flight rows must remain in every denominator and no tail/flight identity/outcome can enter the cache key. Never mistake cache keys for independent flight samples or as-of originally received sources.


7-day verified original source census [CI 50723707403](https://github.com/HKcode22/ReplitTranvr/actions/runs/50723707403) read all 597919 original BTS April monthly report rows and selected 14764 genuine 3-airport 7date outcome-blind source rows (ATL6082/ORD7475/STL1207), 316 IEM archive issued product groups. Source coverage is NOT actual qualified cutoff receiver proof/model fitting or 14764 independent labeled ML training flights. Future source optimization must preserve entire original per-row denominators and same-minute products/TAF overlays rather than arbitrary selection.


Data-first observability: maintain a readable original-source *feature missingness* card for the full 7-day 3-airport BTS+FAA+issued-IEM source population; report each FAA/TAF engineered numeric source field's PRESENT/MISSING per independent prediction horizon, with denominator 14,764 original BTS report rows, never 59,056 independent flights. No missing source input is 0/no restriction, a non-NULL FAA status is not a positive FAA program, source issuance is not receipt, and no source-only card proves model lift/customer readiness. See scripts/pilot_source_feature_coverage_card.py.


Indexed original IEM issued TAF source original parity verified in CI 50724869177; all original sources/feature statuses exactly equal unindexed 14,764 source rows. New aggregate readable source feature card (26 fields) runs at source CI with no per-flight records/public PNR or result-label/model score.


New teammate original v3 combined model [PR #1102](https://github.com/HKcode22/ReplitTranvr/pull/1102) brings 2/6h incoming aircraft-leg predictors from retrospective BTS final tail; DO NOT enable in customer/live scoring. Read [binding v3 science/score source receipt protocol](docs/PILOT_COMBINED_V3_INBOUND_AUDIT.md). Source-clock-gated research v3 requires independently self-declared before-T tail assignment and each critical z_in_ predecessor status/FAA/NWS source, abstain on missing/inconsistent statuses and prevent T90 substitute, preserve T24 original v2; no proof original actual tail or original training timing. Original v3 saved nine-head artifact and archived DOT-only grade can be independently audited with dedicated new v3 science CI. No new external provider or paid source.


## Pilot 5B: data-first simplification and learner transparency (December 21)

Owner requests **practical data/feature development over adding unnecessary strictness or new launch ceremonies**. Read [Pilot-only 5B](governance/5B.md) and the [complete beginner-readable model/peer scoring map](docs/PILOT_TEAM_SCORING_FEATURES_AND_PEER_CHANGES.md). Keep essential chronology/target/rights/privacy scientific correctness but don't treat absent optional FAA/TAF/inbound inputs as universal blockers for an independently trained static baseline or offline experiment. Clearly distinguish machine-learned LightGBM probabilities, source-clock research helper, model support checks and hand-selected advisor alert thresholds; do not conflate any of these with an old heuristic. Produce exact per-feature schema/model evidence through the small [actual archived v2+v3 feature atlas script](scripts/report-combined-feature-atlas.mjs) and CI. The owner is learning and needs all counts/definitions/explanations and real clickable evidence. Continue improving real features, not building more redundant approval layers.


**Pilot 5B** canonical path is [governance/5B.md](governance/5B.md), not UV022 Phase 5B. The hand-selected advisor bands require a separate matched retrospective/validation diagnostic before any commercial claims; see [advisor threshold audit](docs/PILOT_ADVISOR_THRESHOLD_AUDIT.md). Missing, NaN and out-of-range trained scores must be presented as UNSCORED instead of NORMAL. This is a measurement task, not a new global gate for static/source-only research.


## Non-destructive repository organization

The user explicitly prohibits deleting anything: preserve each original tracked path, saved model bundle, source dataset fingerprint, historical result, immutable checkpoint and GitHub Actions workflow. Reorganize by per-folder README indexes and the [single authoritative folder map](docs/REPOSITORY_MAP.md), **not** by moving executable files (Git renames delete old tracked paths) or copying binaries (which makes duplicates). All tests, workflow filters, import paths and saved model references must continue to work. `npm run repo:audit` is a read-only current Git-tree exact-content duplicate and navigation audit with a no-deletion/no-rename HEAD diff guard; `npm run repo:map` prints a full current Git tracked-file inventory. Do not claim this navigation update changes customer readiness.


## Physical Replit explorer organization preserving every original

The owner explicitly rejected both generated `00-PILOT-WORKSPACE/` and `PILOT/` folder shortcuts. They are removed. Research is physically flattened and 192 archived files were relocated with original Git blobs preserved in history; seven historic Markdown pages additionally received link-only current-path repair; canonical path mapping is [PILOT_RESEARCH_RELOCATION_MANIFEST.json](governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json). Keep all original scientific content, version distinctions, original model weights, checkpoint history, and work only on pilot. `npm run repo:layout` and `npm run repo:audit` enforce actual new locations and SHA-identical archived originals. Do not recreate shortcut explorer trees. Replit local-only commits need branch backup and safe checked-out reconciliation, never a force pull.
