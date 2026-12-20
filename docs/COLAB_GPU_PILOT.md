# Travnr Pilot — optional Google Colab GPU research handoff (not a live service)

**Owner-run only.** Source is four PUBLIC original BTS 2024 monthly archives. No TravelPlex passenger records, production PostgreSQL, protected April outcome labels, UV022 paid API, customer messages or deployed prediction service. This is an experiment to compare better models and hardware while preserving the exact chronological scientific partitions.

## What is automated

`scripts/run-colab-gpu-pilot.sh` verifies it is on `pilot`, checks NVIDIA CUDA and Node 22+, installs the existing bounded research dependencies, downloads and checksum-verifies *only January–April 2024 official BTS*, rebuilds Jan train/Feb calibration/Mar exposed development with April outcomes SEALED, runs strict prefit feature/source/identity validation, and fits CatBoost on GPU, XGBoost on GPU and LightGBM on CPU. Per-family matched Brier/AUC/AP and date-block comparisons are written to a local ignored output folder; raw predictions and artifacts never alter the public pilot demo or customer model.

**Optional:** set `PILOT_TABICL=1` to also run **TabICLv2 (ICML 2026, BSD-3-Clause)** with a predeclared 8,000-row training-only context; it downloads official third-party model checkpoint weights the first time, needs substantially more GPU compute, and is **not** part of the current verified CI. The default does not install or invoke the foundation model. The AutoGluon/Amazon **Mitra-v2 (September 2026, Apache-2.0)** remains a research candidate, not silently inserted into this script without an independently implemented matched comparator. TabPFN-3.5 weights require separate commercial licensing and are not part of the pilot.

## Owner Google Colab setup (no Replit shell commands)

1. In a Colab notebook, select **Runtime → Change runtime type → NVIDIA T4/L4/A100 GPU**, depending on availability. Verify GPU in the runtime before running.
2. Open an authorized GitHub checkout of `HKcode22/ReplitTranvr` branch **`pilot`**. For a public repo, a notebook cell can use `!git clone --single-branch --branch pilot https://github.com/HKcode22/ReplitTranvr.git`. If private, use Google's/GitHub's supported interactive authentication; **never paste tokens into notebook cells, run logs or ChatGPT.**
3. Ensure **Node.js 22+** is installed in this notebook runtime (the shell script refuses an older version) and that Python/pip are available. Do not change Replit settings just to install Colab Node.
4. In the repo's current working directory, run `!bash scripts/run-colab-gpu-pilot.sh`. For the optional TabICLv2 experiment, run in a **fresh GPU runtime** with `!PILOT_TABICL=1 bash scripts/run-colab-gpu-pilot.sh`. Do not re-run into the same immutable output directory without a new approved working copy.
5. Review the printed **exact Git SHA** and results path `pilot-private/colab-<SHA>/results/report.json`. Export **only approved aggregate model scorecards/SHAs** into the repository checkpoint after manual provenance review. Do not commit original BTS CSV, training schedules, model weights from unknown rights, or source secrets.

**If GPU run hits out-of-memory:** stop before fitting larger foundation contexts; first evaluate matched GPU CatBoost and XGBoost, then compare bounded TabICLv2 separately. CUDA acceleration does not manufacture as-of weather/flight-status observations; no reported historical performance confers real customer eligibility.

## PostgreSQL decision

The source/source-issuance manifest, experiment provenance, artifact hash, feature version, training splits and model family metrics would be appropriate for a separately permissioned `pilot_research` schema on the existing PostgreSQL service. [Read-only proposal](PROPOSED_PILOT_RESEARCH_STORAGE.sql) is not executed. Original BTS archives and GPU model binaries should be stored outside operational tables with a stable SHA and rights-controlled object/drive location. Owner rights/scope/backup permission and a safe independent connection are prerequisites for any actual write.

## Commercial and evaluation boundary

Historical BTS *final published schedule* is not an airline-issued T24/T6/T2/T90 observation. Future independent operational tests must join original issue→receipt→durable clocks, fresh scheduled/operating flight identity, permitted weather and aircraft evidence, later objective ground truth and TravelPlex advisor outcomes. Model comparisons on repeatedly exposed March 2024 or Apr–Jun 2026 are **research-only**, no customer-ready or deployed release.
