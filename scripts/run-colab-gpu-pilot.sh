#!/usr/bin/env bash
# Research-only owner-invoked Google Colab GPU entrypoint.
# Never deploy, use production PostgreSQL, authorize alerts, push Git, or
# ingest partner data. Only PUBLIC original BTS Jan-Apr 2024.
set -Eeuo pipefail
if [[ "$(git branch --show-current)" != pilot ]]; then
  echo "REFUSED: requires authorized pilot checkout" >&2; exit 1
fi
if ! command -v node >/dev/null || ! command -v python3 >/dev/null; then
  echo "REFUSED: Node.js 22+ and Python 3.10+ are required" >&2; exit 1
fi
if [[ ! "$(node -p 'process.versions.node.split(".")[0]')" =~ ^(2[2-9]|[3-9][0-9])$ ]]; then
  echo "REFUSED: install Node.js 22+ before running this public research CLI" >&2; exit 1
fi
if ! command -v nvidia-smi >/dev/null; then
  echo "REFUSED: allocate a Colab NVIDIA GPU from Runtime > Change runtime type" >&2; exit 1
fi
nvidia-smi -L
python3 - <<'PY'
import torch
if not torch.cuda.is_available():
 raise RuntimeError("CUDA GPU unavailable; no CPU-only substitution")
print("PILOT_CUDA_AVAILABLE", torch.cuda.get_device_name(0))
PY
if [[ "${PILOT_TABICL:-0}" != 0 && "${PILOT_TABICL:-0}" != 1 ]]; then
 echo "REFUSED: PILOT_TABICL must be 0 or 1" >&2; exit 1
fi
export OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2
sha="$(git rev-parse HEAD)"
out="pilot-private/colab-${sha:0:12}"
if [[ -e "$out" ]]; then
 echo "REFUSED: immutable output already exists; no overwrites: $out" >&2; exit 1
fi
python3 -m pip install -r scripts/requirements-research.txt
python3 -m pip install 'xgboost==3.4.1'
if [[ "${PILOT_TABICL:-0}" = 1 ]]; then
 python3 -m pip install 'tabicl==2.2.1'
fi
mkdir -p pilot-data "$out"
python3 scripts/download_bts.py --start 2024-01 --end 2024-04 --out pilot-data
node --max-old-space-size=6144 scripts/train-family-research.mjs \
 --out "$out/reference" --sample .25 --max-rows 120000 \
 --train-through 2024-02-29 --validation-through 2024-03-31 \
 --calibration-start 2024-02-01 \
 --source-selection SCHEDULE_ONLY_ALL_OUTCOMES \
 --feature-variant BASELINE_9 \
 pilot-data/bts_2024_01.csv pilot-data/bts_2024_02.csv \
 pilot-data/bts_2024_03.csv pilot-data/bts_2024_04.csv \
 > "$out/reference-summary.json"
node --max-old-space-size=6144 scripts/export-family-cohort.mjs \
 "$out/cohort" "$out/reference/family-models.json" "$out/reference-summary.json" \
 pilot-data/bts_2024_01.csv pilot-data/bts_2024_02.csv \
 pilot-data/bts_2024_03.csv pilot-data/bts_2024_04.csv \
 > "$out/cohort-summary.json"
args=()
if [[ "${PILOT_TABICL:-0}" = 1 ]]; then args+=(--tabiclv2 --tabicl-fit-rows 8000); fi
python3 scripts/modern_tabular_benchmark.py "$out/cohort" \
 "$out/reference/family-report.json" --out "$out/results" --device gpu "${args[@]}"
python3 - "$out" "$sha" <<'PY'
import json,sys
from pathlib import Path
out,sha=Path(sys.argv[1]),sys.argv[2]
r=json.loads((out/'results/report.json').read_text())
assert not r['holdoutEvaluated'] and not r['customerReady'] and not r['promotionAllowed']
print('GPU_RESEARCH_ONLY_COMPLETE',json.dumps({'gitSha':sha,
 'outputs':str((out/'results').resolve()),'modelFamilies':r['modelFamilyAlgorithms'],
 'heads':list(r['heads']),'customerReady':False},indent=2))
PY
echo "No GitHub push or production database modification was performed."
