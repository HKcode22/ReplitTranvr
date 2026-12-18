#!/usr/bin/env bash
# Opt-in Replit/local multi-season training. Never uses DATABASE_URL.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
echo "PILOT_ROOT=$PWD"
printf 'NODE='; node --version
printf 'PYTHON='; python3 --version
echo 'BTS_MONTHS=2024-01 through 2026-10 (34 official archives)'
FREE_MB="$(df -Pm . | awk 'NR==2 {print $4}')"
if ! [[ "$FREE_MB" =~ ^[0-9]+$ ]]; then
  echo "Cannot determine free disk space. Use GitHub Actions instead." >&2; exit 1
fi
if [ "$FREE_MB" -lt 11000 ]; then
  echo "Only $FREE_MB MiB free. The observed raw CSV total is 8.43 GiB; require at least 11,000 MiB free for a full acquisition and temporary files." >&2
  echo "Use the GitHub Actions multi-season workflow or a large enough data volume." >&2
  exit 1
fi
echo "FREE_DISK_MB=$FREE_MB (not a guarantee of sufficient space)"
python3 scripts/download_bts.py --start 2024-01 --end 2026-10 --out pilot-data
OUT="pilot-artifacts/multiseason-local"
mkdir -p "$OUT"
# Exact 34-file manifest, not a wildcard that might include an unpublished extra month.
mapfile -t CSV_FILES < <(python3 scripts/download_bts.py --start 2024-01 --end 2026-10 --list-months | \
  awk -F- '{printf "pilot-data/bts_%s_%02d.csv\n",$1,$2}')
if [ "${#CSV_FILES[@]}" != "34" ]; then echo "Expected exactly 34 planned months" >&2; exit 1; fi
for f in "${CSV_FILES[@]}"; do test -s "$f" || { echo "Missing source $f" >&2; exit 1; }; done
node scripts/train.mjs --out "$OUT" \
  --sample 0.12 --max-rows 300000 \
  --train-through 2025-12-31 --validation-through 2026-06-30 \
  "${CSV_FILES[@]}"
node scripts/report.mjs "$OUT/manifest.json" > "$OUT/report.md"
echo "SAVED_MODEL=$PWD/$OUT/model.json"
echo "SAVED_MANIFEST=$PWD/$OUT/manifest.json"
echo "SAVED_REPORT=$PWD/$OUT/report.md"
echo "EXISTING_DATABASE_URL_UNTOUCHED"
