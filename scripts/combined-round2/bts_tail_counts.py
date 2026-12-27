#!/usr/bin/env python3
"""Dec 27: DOT flight counts per tail number, the public half of the training aircraft-model list.

Downloads nothing itself. Give it the official BTS monthly zips (scripts get_bts.sh pattern:
https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_{Y}_{M}.zip)
for Jan 2025 - Oct 2026 and it writes models/combined/aircraft-model/bts-tail-flights.json.gz:
{ months: ["2025_01", ...], tails: { "N123AA": [flights per month], "<NA>": [rows with no tail] } }.
Each count is every on-time row (cancelled and diverted included), as raw_all.parquet held them.

usage: python3 -I scripts/combined-round2/bts_tail_counts.py OUT.json.gz bts_2025_01.zip bts_2025_02.zip ...
"""
import sys, zipfile, gzip, json, re
import pandas as pd

out, zips = sys.argv[1], sorted(sys.argv[2:])
months, per = [], []
for z in zips:
    ym = re.search(r'(\d{4})_(\d{1,2})\.zip$', z)
    months.append(f'{ym.group(1)}_{int(ym.group(2)):02d}')
    with zipfile.ZipFile(z) as zf:
        n = [x for x in zf.namelist() if x.endswith('.csv')][0]
        d = pd.read_csv(zf.open(n), usecols=['Tail_Number'], dtype={'Tail_Number': str}, low_memory=False)
    per.append(d.Tail_Number.fillna('<NA>').value_counts())
    print(months[-1], len(d), int(d.Tail_Number.isna().sum()))
tails = {}
for i, c in enumerate(per):
    for t, k in c.items():
        tails.setdefault(t, [0] * len(per))[i] = int(k)
with gzip.open(out, 'wt') as f:
    json.dump({'months': months, 'tails': tails}, f, separators=(',', ':'))
