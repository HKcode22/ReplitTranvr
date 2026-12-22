#!/bin/bash
# Downloads official BTS monthly zips (On-Time Reporting Carrier) into $1.
set -u
out=$1; shift
for ym in "$@"; do y=${ym%-*}; m=$((10#${ym#*-})); f="$out/bts_${y}_$(printf %02d $m).zip"
  [ -s "$f" ] && unzip -tq "$f" >/dev/null 2>&1 && { echo "have $f"; continue; }
  for t in 1 2 3 4; do
    curl -sS --fail -m 900 -o "$f.part" "https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_${y}_${m}.zip" && mv "$f.part" "$f" && break
    sleep $((t*15)); done
  ls -l "$f" 2>/dev/null || echo "FAILED $ym"
done
