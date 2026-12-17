#!/usr/bin/env bash
# Download exact successful CI run into a fresh directory. No silent model overwrites.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
if [ "$#" -lt 1 ]; then
  echo "Usage: bash scripts/download-model.sh RUN_ID [ARTIFACT_NAME]" >&2; exit 2
fi
RUN_ID="$1"
if [ "$#" -ge 2 ]; then ARTIFACT="$2"; else ARTIFACT="travnr-pilot-public-bts-model"; fi
if [[ ! "$RUN_ID" =~ ^[0-9]+$ ]] || [[ ! "$ARTIFACT" =~ ^[a-zA-Z0-9._-]+$ ]]; then
  echo "Invalid run ID or artifact name" >&2; exit 2
fi
STATE="$(gh run view "$RUN_ID" --repo HKcode22/ReplitTranvr --json conclusion --jq '.conclusion')"
if [ "$STATE" != "success" ]; then
  echo "Run $RUN_ID is not successful (conclusion: $STATE); no download attempted." >&2
  exit 1
fi
OUT="pilot-artifacts/runs/$RUN_ID"
if [ -e "$OUT" ]; then
  echo "Directory exists: $OUT. Refusing to overwrite; inspect the existing model." >&2
  exit 1
fi
mkdir -p "$OUT"
gh run download "$RUN_ID" --repo HKcode22/ReplitTranvr --name "$ARTIFACT" --dir "$OUT"
test -s "$OUT/model.json" && test -s "$OUT/manifest.json" || {
  echo "Downloaded archive did not include model.json and manifest.json" >&2
  exit 1
}
echo "MODEL=$PWD/$OUT/model.json"
echo "MANIFEST=$PWD/$OUT/manifest.json"
echo "TO_SCORE=node scripts/score.mjs $OUT/model.json examples/flight.json"
