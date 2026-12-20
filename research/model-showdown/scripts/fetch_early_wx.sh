#!/bin/bash
# Past weather for Jan-Sep 2025 (earlier-period checks). Same scripts as data/wx.
cd /home/user/work
python3 -I scripts/weather_fetch_retry.py --bts data/bts --out data/wx_early --start 2024-12-30 --end 2025-10-01 --pause 1.5 > out/wxe1.log 2>&1 &
sleep 60
python3 -I scripts/metar_reverse.py scripts/weather_fetch_retry.py --bts data/bts --out data/wx_early --start 2024-12-30 --end 2025-10-01 --pause 1.5 > out/wxe2.log 2>&1 &
python3 -I scripts/taf_fetch.py --wx data/wx_early --start 2024-12-29 --end 2025-10-01 --pause 2 > out/tafe1.log 2>&1 &
wait
echo EARLYWXDONE
