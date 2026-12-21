# Owner-side original Mahid/Claude source-workspace recovery — read-only

This is **not a new ML training command**, remote connector, token request or raw data transfer. It answers whether the original teammate's external model-fitting working files are still present on **this particular machine**. It **cannot prove Claude deleted anything**; absence in GitHub or your Replit Shell may mean the original separate workstation was never mounted there.

## What was actually run in the original teammate script

[Original source training queue](../research/model-showdown/scripts/round2/queue_prod_v2.sh) starts with `cd /home/user/work` and invokes [train_combined.py](../research/model-showdown/scripts/round2/train_combined.py), which fits 2/6/24-hour LightGBM outcome heads from historical local weather, FAA, aircraft and BTS matrix Parquets, then saves `out/prod_v2/c2/result.json`, `c6/result.json`, `c24/result.json`. It emits `seconds` after training and evaluation. [raw_cache.py](../research/model-showdown/scripts/round2/raw_cache.py) writes `data/raw_all.parquet`; [FAA scraper](../research/model-showdown/scripts/round2/faa_adv_scrape.py) writes old day FAA original HTML text to `data/faa_adv/YYYY-MM-DD.jsonl`; [NWS fetch](../research/model-showdown/scripts/round2/nws_fetch.py) writes `data/nws/<airport>.json`. Those raw/cached parts are not fully Git tracked. Some binary derived FAA Parquets and the nine trained weights **were** committed. We have **no deletion log, explicit deletion command, or proof they were deleted**.

## Owner/teammate shell steps (safe and read-only)

**On a machine that has the authorized pilot Git checkout**, run:

```bash
git branch --show-current
git rev-parse HEAD
python3 scripts/inventory_pilot_peer_workspace.py --root /home/user/work
```

This only checks a small fixed list of known training paths and reports file *presence*, size, bounded SHA256 or omission for files >128 MiB, and the original `result.json.seconds` when present. It does **not** print raw flight rows, PNR, original URLs, environment values or credentials. It does not modify data, call a provider, run a training job or upload anything.

If this Replit shell does not have the teammate's `/home/user/work`, that is not an error or proof of deletion; ask Mahid whether his Claude training agent used a **separate persistent Linux machine** and, if so, have him run the same source-audit script there. The original script hardcodes `/home/user/work`; `~/workspace` may contain only the Git clone. **Do not copy private raw datasets, paid provider source records, secrets or workstation tokens into chat or Git.** If the original environment has the files, share only the **redacted JSON metadata** from this script or the elapsed seconds/SHA and feature source provenance, subject to teammate review.

If your current repo is under a different directory, switch to the pilot checkout before running it. Do not check out `pilot` if doing so would overwrite uncommitted teammate work; run in a clean authorized checkout instead.

## Owner approvals required before new protected training or real pilot use

- Historical combined v2 full-source replay: access to the *actual original research workstation* and its source/feature manifests, original 2026 training `result.json` elapsed seconds and working code/requirements. An original 2024 BTS fitting run is not equivalent.
- Real T-minus flight operational features: legitimately permitted flight schedule revisions/actual airline operating-leg identity and original aircraft assignment/status, with issue, received and durable time at T−24/T−6/T−2/T−90. The original paid AeroDataBox Phase 6B and UV022 provider/source rights are **separate**; do not simply turn on their feed for the pilot.
- Live TravelPlex demo/advisor shadow: written customer/partner scope, data handling and access rights, human-in-the-loop operation, independently validated calibration/decision benefits. Current synthetic/demo and historical model remain research-only.

## Work ChatGPT completed independently, without owner intervention

Verified original archived FAA source and teammate derived FAA 25,225 events / 59,555 operations-plan rows [CI 50702159138](https://github.com/HKcode22/ReplitTranvr/actions/runs/50702159138); found 1,418 unknown program bounds (5.62%). Implemented joint original published BTS schedule vs actual committed FAA and archived IEM TAF four-horizon source-coverage audit in [scripts/bts_faa_horizon_join.py](../scripts/bts_faa_horizon_join.py) and [source GitHub Actions](../.github/workflows/pilot-bts-taf-join.yml), with original receiver/rights still unqualified. New CI to verify independent real cohort and FAA/TAF co-presence.


**Owner metadata-only script contract CI:** [50704248525](https://github.com/HKcode22/ReplitTranvr/actions/runs/50704248525) **SUCCESS** at `28d9c3f49ec7f6d406c8b2126b9c78e0675eedf2`. All tests verify no raw source/secret output, no deletion inference and symlink refusal; **this GitHub Actions runner did not have the teammate's original separate historical training workstation**. Owner/Mahid must run the script on the correct machine to see actual source retention and `result.json.seconds`.


## New exact local original peer train/calibration/October row-date census — owner-only optional

A new **read-only actual Parquet date-column census** is implemented at [`scripts/audit_peer_original_training_population.py`](../scripts/audit_peer_original_training_population.py), with [tests](../scripts/test_audit_peer_original_training_population.py) and [same pilot owner-source-workspace workflow](../.github/workflows/pilot-peer-workspace-inventory.yml). It checks only the original external training command's expected `feat/wx2_2h.parquet`, `feat/wx2_6h.parquet`, and `feat/wx_24h.parquet` under `/home/user/work`. **If** these files actually exist on Mahid/Claude's original research workstation, it reads **only the Parquet `flight_date` column** in bounded batches (not actual outcomes, final tails, flight numbers, private travelers or protected test labels), reports SHA-256, file rows, Oct2025–Aug2026 train candidate rows, Sep2026 calibration candidate rows, Oct2026 blind date rows, and theoretical `min(train, 3_000_000)` train cap. The **exact original fitted per-head population remains UNKNOWN** unless those source versions can be tied to the original fitting run and label eligibility/row-selection proven. It does **not** recover original training `seconds`; the existing [metadata-only inventory](../scripts/inventory_pilot_peer_workspace.py) checks actual original local `out/prod_v2/c*/result.json.seconds` separately. The code explicitly marks missing files on Replit as **not proof Claude deleted another machine's originals**. It doesn't copy or expose any raw source row. Synthetic Parquet source CI validates three month partitions; **new CI pending** at authoring. An owner need not run this until the actual original research machine is identified; do not create new databases or providers for it.

For an authorized existing pilot checkout on that original machine, the one read-only command is `python3 scripts/audit_peer_original_training_population.py --root /home/user/work`. It needs `pyarrow` installed on that machine to read Parquet; the external original ML environment typically has Python Parquet support, but this is not assumed. Share only the aggregate stdout or result after reviewing for confidential metadata; never upload private original data or keys.



### Verified external-original training-population audit contract (does NOT recover absent originals)

[GitHub Actions #50714717705](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717705) **SUCCESS** on original exact commit `8c2da3116cf0cd07cfdcf91c23323c90169615b3`: actual Python3.12 + `pyarrow` synthetic three-Parquet tests confirmed the source-working-file scanner can read **only flight_date**, count the original train Oct2025–Aug2026 / calibration Sep2026 / blind October2026 date partitions, audit file SHA and refuse symlinks, missing external machine false-deletion claims and protected labels. **No teammate original external raw Parquet was available to that GitHub Actions runner**, so original 2026 row counts/time remain **UNKNOWN**, not 0 and not measured by the synthetic test. [Same exact SHA pilot offline CI #50714717704](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717704) and [nine real head model/source + causal publishing-science CI #50714717779](https://github.com/HKcode22/ReplitTranvr/actions/runs/50714717779) both **SUCCESS**. [Owner command and accurate interpretation](../docs/OWNER_PEER_WORKSPACE_RECOVERY.md). No training performed, no production database, provider, source PNR or live customer qualification.
