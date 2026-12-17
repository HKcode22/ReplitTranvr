#!/usr/bin/env python3
"""Download official monthly BTS Reporting Carrier performance ZIPs.
No paid API, no credentials, and no external Python packages.
Data stays outside the git repo; verify rights and redistribution before sharing.
"""
import argparse
import io
import pathlib
import shutil
import urllib.request
import zipfile

BASE = "https://transtats.bts.gov/PREZIP/"
PREFIX = "On_Time_Reporting_Carrier_On_Time_Performance_1987_present_"
MAX_ZIP = 120 * 1024 * 1024
MAX_CSV = 800 * 1024 * 1024

def fetch(year: int, month: int, out: pathlib.Path) -> pathlib.Path:
    if not (1987 <= year <= 2100 and 1 <= month <= 12):
        raise ValueError("Invalid year/month")
    name = f"{PREFIX}{year}_{month}.zip"
    request = urllib.request.Request(BASE + name, headers={"User-Agent": "TravnrPilot/0.1 public-data research"})
    with urllib.request.urlopen(request, timeout=80) as response:
        blob = response.read(MAX_ZIP + 1)
    if len(blob) > MAX_ZIP:
        raise ValueError("ZIP larger than allowed safety limit")
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        candidates = [i for i in archive.infolist() if i.filename.lower().endswith(".csv") and not i.is_dir()]
        if len(candidates) != 1 or candidates[0].file_size > MAX_CSV:
            raise ValueError("Unexpected CSV layout or uncompressed size")
        out.mkdir(parents=True, exist_ok=True)
        target = out / f"bts_{year}_{month:02d}.csv"
        with archive.open(candidates[0]) as source, target.open("wb") as dest:
            shutil.copyfileobj(source, dest)
    print(target)
    return target

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--year",type=int,default=2026)
    p.add_argument("--months",type=int,nargs="+",default=[7,8,9,10])
    p.add_argument("--out",type=pathlib.Path,default=pathlib.Path("pilot-data"))
    a = p.parse_args()
    for m in a.months: fetch(a.year,m,a.out)
