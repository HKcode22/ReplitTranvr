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
# Only install a known, registered research artifact. Verify actual bytes before moving.
if [ -e "$OUT" ] || [ -L "$OUT" ]; then
  test -s "$OUT/model.json" && test -s "$OUT/manifest.json" || {
    echo "Existing incomplete directory preserved: $OUT" >&2; exit 1;
  }
  node scripts/verify-model.mjs "$RUN_ID" "$OUT/model.json" "$OUT/manifest.json"
else
  mkdir -p pilot-artifacts/runs
  TMP="$(mktemp -d "pilot-artifacts/runs/.download-$RUN_ID.XXXXXX")"
  trap 'rm -rf -- "$TMP"' EXIT
  # GitHub may include a signed storage URL in a failed download error.
  # Never echo that short-lived credential into CI, checkpoints or a terminal log.
  if ! gh run download "$RUN_ID" --repo HKcode22/ReplitTranvr --name "$ARTIFACT" --dir "$TMP" >/dev/null 2>&1; then
    echo "Artifact download failed for successful run $RUN_ID; check GitHub access, storage reachability and artifact retention." >&2
    exit 1
  fi
  test -s "$TMP/model.json" && test -s "$TMP/manifest.json" || {
    echo "Downloaded archive did not include model.json and manifest.json" >&2; exit 1;
  }
  node scripts/verify-model.mjs "$RUN_ID" "$TMP/model.json" "$TMP/manifest.json"
  # Retain verified stage before linking: interruption must not leave a dangling published link.
  # A race or failure can leave an orphan stage; inspect before manual cleanup.
  trap - EXIT
  if node scripts/publish-artifact.mjs "$TMP" "$OUT"; then
    :
  else
    code=$?
    if [ "$code" -ne 3 ]; then exit "$code"; fi
  fi
  node scripts/verify-model.mjs "$RUN_ID" "$OUT/model.json" "$OUT/manifest.json"
fi
echo "MODEL=$PWD/$OUT/model.json"
echo "MANIFEST=$PWD/$OUT/manifest.json"
echo "TO_SCORE=node scripts/score.mjs $OUT/model.json examples/flight.json"
