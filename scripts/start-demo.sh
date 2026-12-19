#!/usr/bin/env bash
# Anonymous research demo only. Verify the exact completed historical model.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
RUN=50011607358
OUT="pilot-artifacts/runs/$RUN"
if [ ! -s "$OUT/model.json" ] || [ ! -s "$OUT/manifest.json" ]; then
  bash scripts/download-model.sh "$RUN" travnr-pilot-bts-2024-2026-multiseason
fi
node scripts/verify-model.mjs "$RUN" "$OUT/model.json" "$OUT/manifest.json"
DEMO_PORT=8800
if [ "$#" -gt 1 ]; then echo "Usage: npm run demo:public -- [PORT]" >&2; exit 2; fi
if [ "$#" -eq 1 ]; then DEMO_PORT="$1"; fi
if ! [[ "$DEMO_PORT" =~ ^[0-9]{4,5}$ ]] || ((10#$DEMO_PORT < 1024 || 10#$DEMO_PORT > 65535)); then
  echo "Invalid demo port: use 1024–65535" >&2; exit 2
fi
# A previous run can already own the port in the same Replit workspace. Distinguish
# a verified existing pilot from a foreign service; do not kill/restart either.
if node scripts/recognize-running-pilot.mjs "$DEMO_PORT"; then
 echo "PILOT_ALREADY_RUNNING: The registered historical model already serves port $DEMO_PORT."
 echo "Open the existing Replit development Preview or run npm run preview:check."
 echo "Do not start a second demo process on this port."
 exit 0
fi
echo "Starting anonymous historical research demo. No token, provider, DB or customer records."
exec node server/demo-server.mjs --model "$OUT/model.json" --host 0.0.0.0 --port "$DEMO_PORT" --public-demo
