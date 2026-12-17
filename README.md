# Travnr Pilot — independent BTS machine-learning baseline

**Separate from UV022 Phase 6B AeroDataBox collection.** This branch intentionally contains **no UV022 scripts/server code, migrations, paid workers, production SQL, old research freeze or duplicated source-governance library**. It is a small ML prototype.

## The first prediction
For a **scheduled US domestic flight**, estimate the historical risk of **cancelled OR departed from gate 15+ minutes late**. This is a static preflight risk baseline, **not** a T−6h live alert, exact delay minutes, future schedule change, physically observed gate-out target or reservation recommendation. The historical model is not calibrated for a customer.

**Official BTS data source**: [Reporting Carrier On-Time Performance — select fields](https://transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=b0-gvzr&gnoyr_VQ=FGJ).
**Exact monthly download directory**: [BTS PREZIP](https://transtats.bts.gov/PREZIP/).
First successful baseline trained on June–September 2026. **October 2026 was released by BTS on December 15, 2026**, so the current training workflow now also downloads October. This is historical monthly data, not real-time flight status.

**Read one governing hub**: [governance/README.md](governance/README.md). [Pilot task/rights/science](governance/PILOT_CONTRACT.md) · [Original 16-feature gap analysis](governance/FEATURE_PARITY.md) · [Advisor shadow pilot](governance/DELIVERY.md) · [Scientific risks](governance/SCIENTIFIC_RISKS.md). Applicable Phase 5B/Phase 7B simplicity and scientific principles are **adapted here**, not wholesale duplicated. Historical UV022 Packet A/B and the C+D production architecture do not apply to this file-only training prototype.

## Run locally or in Replit (Node 20+ and Python 3; no pip/npm dependencies)

From the pilot branch repository root:

    npm test
    python3 scripts/download_bts.py --year 2026 --months 6 7 8 9 10 --out pilot-data
    npm run train -- --out pilot-artifacts --sample 0.2 --max-rows 150000 \
      pilot-data/bts_2026_06.csv pilot-data/bts_2026_07.csv \
      pilot-data/bts_2026_08.csv pilot-data/bts_2026_09.csv pilot-data/bts_2026_10.csv
    npm run score -- pilot-artifacts/model.json examples/flight.json
    npm run demo -- --model pilot-artifacts/model.json

Local demo: http://127.0.0.1:8787 . Data/artifacts are ignored by git. Historical training uses deterministic reservoir sampling, groups calendar days into chronological train/validation/reserved test, hashes source file contents and saves validation metrics, subgroup/calibration audits and a readable model report. **Do not unseal test to tune the model.**

## GitHub Actions
- [verify.yml](.github/workflows/verify.yml): fast offline tests on pilot branch edits; no paid or external API.
- [train-public.yml](.github/workflows/train-public.yml): optionally download official public BTS months, train and publish a seven-day model/manifest/report artifact and human-readable GitHub job summary, but no raw CSVs. It is *not* a production inference/monitoring workflow.

## Layout
- server/ml/model.mjs + assessment.mjs: pure feature selection, classifier, risk and conservative policy messages.
- server/demo-server.mjs + server/ui/demo.html: localhost advisor preview with anonymous schedule inputs.
- scripts/download_bts.py, train.mjs, score.mjs: data prep and local/CI ML commands.
- tests/: offline end-to-end tests, not invented customer accuracy.
- examples/: non-personal example flight.
- governance/: pilot-only rules.

The first workflow tested on 2026-12-16/17 UTC: ~2.42M BTS flight rows read, 150K reservoir rows, 97,822 training rows, validation AUC ~0.675 and AP ~0.362; test remained sealed. A successful retrospective evaluation does not demonstrate forward-looking forecast quality. See the specific [initial training run](https://github.com/HKcode22/ReplitTranvr/actions/runs/49977580692).

**Latest verified month:** October 2026 — [BTS official release history](https://transtats.bts.gov/releaseinfo.asp) and [exact October ZIP](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_10.zip). New runs use a different chronological cohort than the first June–September benchmark. Report their results separately; never compare numbers without split/source context.
