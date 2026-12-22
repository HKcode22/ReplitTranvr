"""Download airport forecast (TAF) history from the Iowa State Mesonet archive.

Uses id_map.csv written by weather_fetch.py. Writes taf_<BTS>.csv into the
same folder. Many small airports issue no forecast; those files stay empty.

    python3 taf_fetch.py --wx /path/to/wx --start 2025-09-30 --end 2026-10-02 --pause 6
"""
from __future__ import annotations

import argparse
import os
import subprocess
import time

import pandas as pd


def icao(archive: str) -> str:
    return archive if len(archive) == 4 else "K" + archive


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--wx", required=True)
    ap.add_argument("--start", required=True)
    ap.add_argument("--end", required=True)
    ap.add_argument("--pause", type=float, default=6.0)
    a = ap.parse_args()
    idmap = pd.read_csv(os.path.join(a.wx, "id_map.csv")).fillna("")
    empty = []
    for i, (bts, arch) in enumerate(zip(idmap["bts"], idmap["archive"])):
        path = os.path.join(a.wx, f"taf_{bts}.csv")
        if os.path.exists(path) and os.path.getsize(path) > 400:
            continue
        url = (f"https://mesonet.agron.iastate.edu/cgi-bin/request/taf.py?station={icao(arch)}"
               f"&sts={a.start}T00:00Z&ets={a.end}T00:00Z&fmt=csv")
        subprocess.run(["curl", "-s", "--max-time", "120", "-o", path, url])
        if not os.path.exists(path) or os.path.getsize(path) <= 400:
            empty.append(bts)
        if i % 25 == 0:
            print(i, bts, flush=True)
        time.sleep(a.pause)
    print("no forecasts:", len(empty), empty)


if __name__ == "__main__":
    main()
