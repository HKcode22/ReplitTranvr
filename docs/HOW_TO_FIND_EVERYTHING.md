[Current complete pilot repository/folder map](REPOSITORY_MAP.md) · [Documentation shelf](README.md) · [Actual duplicate-content audit](DUPLICATE_FILE_AUDIT.md). The older shell paths and historical steps below are preserved as reference context, not automatically current.

> **Dec 18 active root: `$HOME/workspace`.** The original nested `$HOME/travnr-pilot` paths below are historical references for another checkout, **not** the owner's observed workspace. [Recover the real pilot preview and blocked pull](REPLIT_PREVIEW_RECOVERY.md); inspect [engineering checkpoints](../governance/CHECKPOINTS.md).

# Find and inspect EVERYTHING in the Travnr pilot

**Start from GitHub → branch selector → `pilot`.** Changing GitHub changes source code only; it does not automatically populate the Replit checkout or PostgreSQL.

| Item you are looking for | Exact location | What it contains |
|---|---|---|
| Pilot source code | [server/ml/](../server/ml/) | Normalization, feature hash, logistic regression weights, predictor, calibration/subgroup/time-risk audit |
| Training commands | [scripts/](../scripts/) | Official BTS downloader, training, scoring, local inspection, readable report |
| UI/server | [server/demo-server.mjs](../server/demo-server.mjs), [server/ui/demo.html](../server/ui/demo.html) | Localhost advisor demo only, no airline/network provider or database writer |
| Test evidence | [tests/](../tests/), [Actions verify](../.github/workflows/verify.yml) | Synthetic correctness and fail-closed source checks; not real model validity |
| Current pilot science | [governance/](../governance/) | Contract, multi-season research plan, bias/leakage/tail-chain safeguards, source parity, customer delivery |
| Training dataset catalog | [DATA_CATALOG.md](DATA_CATALOG.md) | Which exact 34 official BTS months are requested, actual URL pattern, intended cutoff/split |
| Historical verified model card | [../reports/BTS_2026_JUN_OCT_REFERENCE.md](../reports/BTS_2026_JUN_OCT_REFERENCE.md) | Fixed prior real run provenance, metrics, limitations, and GitHub Actions artifact link |
| Persistent database schema **design** | [../schema/](../schema/) | Optional isolated `pilot_ml` metadata schema and read-only catalog SQL; **NOT APPLIED** |
| Actual raw downloaded BTS CSVs | `~/travnr-pilot/pilot-data/*.csv` on Replit if downloaded there | Many large monthly datasets; **not pushed to GitHub** |
| Actual trained weights + metrics | `~/travnr-pilot/pilot-artifacts/model.json`, `manifest.json`, `report.md` | Local copied or freshly trained artifact; **not** a SQL row or Git-tracked model file |
| Hosted GitHub Actions artifact | Actions → successful `train-public` or `train-multiseason` run → Artifacts | Model and manifest/report; ephemeral retention, **not** a durable data lake |
| Existing `DATABASE_URL` | Replit Secrets, not displayed here | Used by earlier UV022 app, NOT by this pilot until separate reviewed integration |

## One read-only shell command (inside the pilot checkout)

    git branch --show-current
    git log -1 --oneline
    npm run inspect

This tells you whether `pilot-data` is present, whether your model is present, its SHA and validation metrics. It **does not** connect to PostgreSQL or modify any file.

## How the existing two Replit errors work

- `listen EADDRINUSE 127.0.0.1:8787` means a server is already listening there. Find it with `ss -ltnp '( sport = :8787 )'` or `lsof -nP -iTCP:8787 -sTCP:LISTEN`; do **not** kill an unknown app. Run the preview on a different local port: `npm run demo -- --model pilot-artifacts/model.json --port 8799`. A socket is not a trained model and is not a database connection.
- `gh run download ... file exists` means the target folder already contains a same-named file. Download into a **new destination** such as `pilot-artifacts/run-50009938787`, not a shared existing directory. Avoid `rm -rf` just to extract the new model. Score using the exact new model path. Check `gh run view` for completed status and artifact first.

## Safe Replit workflow

    cd "$HOME/travnr-pilot"
    git fetch origin pilot
    git pull --ff-only origin pilot
    npm test
    npm run inspect

The branch lives in the **existing Replit filesystem**. Do not automatically replace a different `~/workspace` project, merge `pilot` into `main`, check in CSV files or touch UV022 SOURCE/PRE/POST.

## File visibility vs data persistence
Code lives in Git (versioned). BTS raw CSVs are file-based and may be re-downloaded by official month/ZIP digest; on hosted CI they disappear when the runner is destroyed. A trained model is a versioned artifact, **not** a database table. PostgreSQL, if later used, should hold **small relational metadata** (source checksums, model run identities, advisory event receipts), not mirror millions of source rows. A durable owner-controlled artifact store requires explicit setup and backup/expiry decisions; a GitHub artifact is temporary.

## New safe helper commands

    npm run inspect
    bash scripts/download-model.sh 50009938787
    npm run demo -- --model pilot-artifacts/model.json --port 8799

For an intentional large local three-year experiment, use `bash scripts/run-multiseason-local.sh` only when enough disk is available. The separate GitHub multi-season workflow is better for smaller Replit storage plans.
