#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."
RUN=50300751124
OUT="pilot-artifacts/candidates/$RUN"
if [ -e "$OUT" ] || [ -L "$OUT" ]; then
  node scripts/score-candidate.mjs "$RUN" "$OUT" examples/flight.json
  exit 0
fi
mkdir -p pilot-artifacts/candidates
TMP="$(mktemp -d "pilot-artifacts/candidates/.download-$RUN.XXXXXX")"
trap 'rm -rf -- "$TMP"' EXIT
test "$(gh run view "$RUN" --repo HKcode22/ReplitTranvr --json conclusion --jq .conclusion)" = success
if ! gh run download "$RUN" --repo HKcode22/ReplitTranvr --name travnr-pilot-challenger-evidence --dir "$TMP" >/dev/null 2>&1; then
  echo "Candidate artifact download failed for successful run $RUN; check GitHub access, storage reachability and artifact retention." >&2
  exit 1
fi
node scripts/score-candidate.mjs "$RUN" "$TMP" examples/flight.json
# Retain verified stage before linking: interruption must not leave a dangling published link.
# A race or failure can leave an orphan stage; inspect before manual cleanup.
trap - EXIT
if node scripts/publish-artifact.mjs "$TMP" "$OUT"; then
  :
else
  code=$?
  if [ "$code" -ne 3 ]; then exit "$code"; fi
fi
node scripts/score-candidate.mjs "$RUN" "$OUT" examples/flight.json
