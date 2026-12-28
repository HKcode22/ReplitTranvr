# Travnr Pilot — research and engineering

**Current owner-directed governance (Dec 27 Pacific):** [Execution checklist](governance/01_COMBINED_PRODUCT/EXECUTION_PLAN.md) · [Combined product direction](governance/01_COMBINED_PRODUCT/PRODUCT_DIRECTION.md) · [ML methods](governance/02_ML_SCIENCE/ML_METHODS.md) · [Data and evaluation standard](governance/02_ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md). These four replace the 14 listed former plans; original versions and dated guidance preserved. The execution checklist alone determines active execution priorities. Jan 4/5 freezes unchanged; no additional paid AeroDataBox, no teammate assignment or automatic promotion; LIVE_CUSTOMER_HOLD.

**The real repository is organized in its existing top-level folders — without duplicate workspace shortcuts.** Use [scripts](scripts/README.md) for code, [research](research/README.md) for flat research documentation, [reports](reports/README.md) for preserved experiment results, [data](data/README.md) for original FAA derived sources, [models](models/README.md) for saved bundles, and [checkpoints](checkpoints-progress/README.md) for progress. The user-rejected `00-PILOT-WORKSPACE/` and `PILOT/` symlink copies were removed. **192 scientific files were moved to appropriate canonical folders with original Git blob SHAs and file modes preserved**, not discarded. [Full relocation manifest](governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json) records every original and destination path. The original content is also accessible in Git history.

**Independent from UV022 Phase 6B AeroDataBox collection.** This GitHub **pilot branch** holds an open, inspectable historical BTS ML prototype and local advisor demo. Do not confuse a successful BTS train with a live T−6h flight prediction or customer-ready agent.

## START HERE — open these GitHub pages
- **[Independent February-calibrated real six-head BTS experiment, with negative material-risk result](reports/BTS_2024_FAMILY_CALIBRATION.md)** — actual run 50468181401 PASSED, 2/6 Brier heads beat baseline, material event recall ~11%; no alert model promoted.
- **[Actual six-head 2024 BTS experiment — candid negative accuracy report](reports/BTS_2024_FAMILY_MODEL_FIRST_RUN.md)** — four real source months, 120k sample, six fitted models; all underperform constant Brier, no live promotion.
- **[New actual six-head, three-family BTS training implementation](docs/FAMILY_MODEL_RESEARCH.md)** — independent cancellation / conditional severity / material-event research models; bounded official four-month run, no key or production promotion.
- **[CRITICAL: repair diverged local pilot without discarding commits](docs/LOCAL_DIVERGENCE_RECOVERY.md)** — bootstrap remote guarded sync even though outdated local script fails.
- **[Read-only prospective clock and horizon audit](docs/PROSPECTIVE_HORIZON_CAPTURE.md)** — true capture density, zero unverified-source T-minus claims.
- **[Verified Sunday one-command model + booking proof CI 50465147671](https://github.com/HKcode22/ReplitTranvr/actions/runs/50465147671)** — true registered model plus invented bookings, not live GDS or selected Run workflow.
- **[Sunday one-command proof](docs/SUNDAY_PARTNER_DEMO.md)** — HTTP-served historical research demo plus 2 fictional itinerary email formats and idempotency/privacy, no partner secrets.
- **[Prospective schedule-only capture](docs/PROSPECTIVE_HORIZON_CAPTURE.md)** — real time clock, T−24/T−6/T−90 candidate windows, no invented historical snapshots.
- **[LATEST: HTTP preview works; Replit Run workflow still invokes legacy tsx](docs/REPLIT_RUN_WORKFLOW.md)** — select Run Replit App; Git commits cannot select the UI task.
- **[New prospective T-minus capture recorder](docs/PROSPECTIVE_HORIZON_CAPTURE.md)** — actual operator entry time, local-only and unqualified as provider-issued evidence.
- **[Verified Node-only default port 8800](docs/PORT_8799_RECOVERY.md)** — tracked pilot .replit now routes 8800 to development Preview; actual model smoke 50464348583 passed.
- **[Pilot Replit development default is now 8800](docs/PORT_8799_RECOVERY.md)** — avoids the occupied 8799, maps .replit port 8800 to Preview, and leaves unrelated processes alone.
- **[NEW: 8799 collision recovery](docs/PORT_8799_RECOVERY.md)** — your pilot Git sync succeeded; diagnose without killing an unidentified process, or start on 8800.
- **[Actual owner + CI checkpoint](governance/CHECKPOINTS.md)** — local 37 tests and 84 tiers, independent registered-model CI and browser still unverified.
- **[Public /research ML scoreboard](server/ui/research.html)** — real training metrics and links, separate from the older logistic reference the demo serves.
- **[Fix Replit preview / blocked pull](docs/REPLIT_PREVIEW_RECOVERY.md)** — preserve untracked .replit, fast-forward only pilot, select correct Run workflow, inspect HTTP.
- **[Live engineering checkpoints](governance/CHECKPOINTS.md)** — exact evidence vs remaining actual Replit and customer blockers.
- **[Verified Sunday booking CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50459586078)** — synthetic import, idempotency, local private dashboard; not a live partner mailbox.
- **[Verified NOAA current receipt CI](https://github.com/HKcode22/ReplitTranvr/actions/runs/50459433939)** — two TAF and two METAR records, not a retrospective forecast feature.
- **[Sunday private email-import plan](governance/TRAVELPORT_CONNECTION.md)** — synthetic proof vs unapproved real mailbox/API.
- **[Actual ML training jobs and code](docs/ML_TRAINING_MAP.md)** — named GitHub Action steps and research artifacts.
- **[Sunday acceptance and commands](docs/SUNDAY_ACCEPTANCE.md)** — public preview vs localhost private import.
- **[Additional public and licensed data sources](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/EXTERNAL_SOURCE_MATRIX.md)** — strict as-of and rights distinctions.
- **[Measured tail-chain and weather evidence](reports/BTS_TAIL_WEATHER_RESEARCH.md)** — corrected prior-leg association and archive forecast diagnostic, with explicit non-qualified live-feature status.
- **[Verified CatBoost/LightGBM feature-ablation results](reports/BTS_2024_2026_RICH_FEATURES.md)** — all 34 month source-column inventory and actual positive/negative experiments.
- **[Prior-aircraft tail-chain study](governance/TAIL_CHAIN_RESEARCH.md)** — bounded rotation association, not fabricated T−6 assignment.
- **[What the demo actually is](docs/WHAT_IS_THE_DEMO.md)** — browser, server, model and how to use it.
- **[Pilot TIERS tracker](governance/TIERS/REGISTER.md)** — fresh F/W/H/I/T/C/S status; `npm run tiers`.
- **[FlightAware and Travnr competitive strategy](governance/COMPETITIVE_STRATEGY.md)** — documented strengths, hypotheses and proof required.
- **[One-million-row challenger results](reports/BTS_2024_2026_CHALLENGERS.md)** — completed same-cohort comparison; no promotion.
- **[Demo and beginner guide](docs/LEARN_THE_PIPELINE.md)** — interactive walkthrough and exact code locations.
- **[Seven-day delivery plan](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/SEVEN_DAY_PILOT.md)** — demo, data quality, stronger ML and prospective evidence milestones.
- **[Engineering handbook: what, why, how, when, where](docs/PILOT_ENGINEERING_HANDBOOK.md)** — actual data and model construction, source comparison, storage and meaning.
- **[Team Replit setup](docs/REPLIT_TEAM_SETUP.md)** — fresh safe checkout, verified artifact and private preview.
- **[Governing product/model goal](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PRODUCT_MODEL_GOAL.md)** — staged differentiating product, outcomes and measurable evidence.
- **[Completed 34-month results](reports/BTS_2024_2026_MULTISEASON.md)** — actual 20 million parsed rows, 9.05 GB, sample, timing and evaluation.
- **[Where every file and dataset lives](docs/HOW_TO_FIND_EVERYTHING.md)** — GitHub vs Replit vs GitHub Actions vs PostgreSQL; local diagnostics and port collision.
- **[Official BTS 2024–2026 dataset catalog](docs/DATA_CATALOG.md)** — exact 34 monthly archives, CSV names, SHA reproducibility and predeclared splits.
- **[Pilot scientific protocol](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/PILOT_RESEARCH_PLAN.md)** — three-year seasonal cohort, train/validation/sealed test, labels, as-of leakage, tail/flight identity, bias and outcome standards.
- **[Trained model SHA registry](models/README.md)** — exact verified model/manifest weights checksums and GitHub artifact link.
- **[Already verified model card and metrics](reports/BTS_2026_JUN_OCT_REFERENCE.md)** — *historical* run with actual SHA-256 and error performance, not the prospective multi-season experiment.
- **[Customer product and competitive hypothesis](docs/PRODUCT_HYPOTHESIS.md)** — why a flight-status predictor alone does not differentiate Travnr.
- **[PostgreSQL schema blueprint](schema/README.md)** — optional isolated metadata tables, **not installed**.
- **[Pilot governing index](governance/README.md)** — compact relevant Phase 5B, Phase 7B, Amendment E/Stage14 principles; no duplicated old UV022 docs.

## Model question and limitations
For an eligible U.S. domestic reporting-carrier flight: estimate historical `P(cancelled OR gate-departure delayed >=15 minutes)` using static schedule, airline and route properties. BTS **does not** provide archived T−24h/T−6h/T−90m provider snapshots, independently verified tail-chain, aviation weather issue receipts, true commercial waiver or aircraft-specific arrival ETA. Do not confuse this label with the original Amendment E continuous physical gate-out target.

The current code is JavaScript feature-hashed logistic regression on CPU: no TensorFlow, PyTorch or GPU. Code: [server/ml/](server/ml/). Commands: [scripts/](scripts/). Offline tests: [tests/](tests/). Local advisor demo (not live status): [server/demo-server.mjs](server/demo-server.mjs).

## Replit quick start (separate checkout)
```bash
cd "$HOME/travnr-pilot"
git fetch origin pilot
git pull --ff-only origin pilot
npm test
npm run inspect
npm run demo -- --model pilot-artifacts/model.json --port 8799
```
Use another **free** local port if needed. The default 8787 collision means another app already owns it, not a training or DB failure. No server is started by `npm test` except a temporary test-only loopback server that the tests shut down.

## Reproducible official BTS source data
The historical 34-month extension is January 2024 through October 2026. `pilot-data` holds CSVs only if fetched in **this** checkout; an Actions runner downloads its own temporary files and deletes them at job end.

```bash
python3 scripts/download_bts.py --start 2024-01 --end 2026-10 --list-months
# Download only when local storage/network budget is acceptable:
python3 scripts/download_bts.py --start 2024-01 --end 2026-10 --out pilot-data
```

Train locally with fixed historical cutoffs:
```bash
node scripts/train.mjs --out pilot-artifacts/multiseason \
  --sample 0.1 --max-rows 300000 \
  --train-through 2025-12-31 --validation-through 2026-06-30 \
  pilot-data/bts_2024_*.csv pilot-data/bts_2025_*.csv pilot-data/bts_2026_*.csv
node scripts/report.mjs pilot-artifacts/multiseason/manifest.json
```
**Note:** shell globs include only files present. For a complete study, verify that `pilot-data/download-manifest.json` shows all 34 SHA-confirmed months and the GitHub workflow enforces the full month list.

## CI
- [Fast offline tests](.github/workflows/verify.yml): every relevant pilot code push.
- [Original June–October on-demand training](.github/workflows/train-public.yml): manual GitHub Actions; 30-day artifact.
- [Multi-season historical training](.github/workflows/train-multiseason.yml): distinct bounded GitHub Actions workflow, separately versioned output, explicit train/validation/test cutoff; no paid calls, no Replit PostgreSQL writes. It cannot prove a real T−6h advance alert.

**Storage truth:** Git contains code, small documentation and the fixed verified **reference** model card; CI artifacts have model weights and manifests temporarily; BTS CSVs are local/ephemeral; existing `DATABASE_URL` is NOT used by the pilot. The proposed `pilot_ml` schema exists only as SQL source code until a separately reviewed, explicit database change.

## Safe one-command local helpers
- `npm run inspect` shows exact local BTS/model paths and checksums without touching PostgreSQL.
- `bash scripts/download-model.sh 50009938787` downloads a successful model into a *new* `pilot-artifacts/runs/50009938787/`, avoiding file-exists conflicts.
- `bash scripts/run-multiseason-local.sh` runs the complete 34-month experiment only after a free-disk check; does not modify the existing database.
- Fast GitHub tests are limited to one latest pilot head; the heavy multi-season training workflow remains independent.

### New research comparison
[research-challengers.yml](.github/workflows/research-challengers.yml) runs a bounded up-to-one-million-row cleaned cohort and compares scikit-learn logistic and gradient-boosted classifiers with a same-cohort JS baseline and simple historical route rates. Separate Jan–Mar calibration and Apr–Jun comparison; no July–Oct holdout export. See [beginner code walkthrough](docs/LEARN_THE_PIPELINE.md). The current demo still uses the verified reference artifact until a separately evaluated candidate is adopted.

### One-command anonymous demo
In the pilot checkout: `npm run demo:public`. This verifies or retrieves the registered historical model and starts the anonymous HTTP preview on port 8799. No pilot token required. If the port is occupied, run `npm run demo:public -- 8800`. Only schedule fields are accepted; no live provider or customer data.

## Differentiation and separate outcomes
[Verified separate-target report](reports/BTS_2024_2026_SEPARATE_TARGETS.md) documents actual cancellation and delay severity metrics. The [competitive strategy](governance/COMPETITIVE_STRATEGY.md) now includes direct substitutes, overlap, testable wedge and stop/pivot criteria. The anonymous demo includes a synthetic decision lab showing why raw risk alone is not a useful advisor queue; it does not compare real vendor performance.

### Archived weather feasibility
[Three-airport coverage experiment](https://github.com/HKcode22/ReplitTranvr/blob/90b0e1607ce469ba682317dcd48843990e2ffb2b/governance/WEATHER_SOURCE_FEASIBILITY.md) tests a small public TAF archive join without AeroDataBox. No actual time-aware prediction is claimed. The experimental candidate and daily-review-budget comparisons use the challenger workflow, not the currently served reference model.

## Prediction-first development
[Full field and model plan](governance/PREDICTION_FEATURE_PLAN.md) expands static schedule candidates, frozen historical rates and CatBoost/LightGBM. [Verified budget and weather results](reports/BTS_REVIEW_BUDGET_WEATHER.md) record actual negative weather coverage and weak material-event recall. The demo is not the focus of new prediction work. Root Replit uses `.replit` run `npm run demo:public`; legacy custom workflows may require selecting the correct command.
