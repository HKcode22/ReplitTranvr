#!/usr/bin/env python3
"""
Downloads past hourly airport weather reports (METAR, the same reports travnr
reads live from aviationweather.gov) from the Iowa Environmental Mesonet ASOS
archive, for every airport in the BTS files, and the airports' time zones.

Usage: python3 -I weather_fetch.py --bts BTS_DIR --out WX_DIR --start 2025-10-01 --end 2026-10-01
Writes WX_DIR/metar_<STATION>.csv and WX_DIR/stations.csv. Skips files already there.
"""
from __future__ import annotations

import argparse
import glob
import json
import io
import os
import subprocess
import time
import zipfile

import pandas as pd

BASE = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py"
FIELDS = ["sknt", "gust", "vsby", "skyc1", "skyc2", "skyc3", "skyc4", "skyl1", "skyl2", "skyl3", "skyl4", "wxcodes"]


def airports(bts_dir: str) -> list[str]:
    seen: set[str] = set()
    for p in sorted(glob.glob(os.path.join(bts_dir, "*.zip"))):
        with zipfile.ZipFile(p) as zf:
            name = next(n for n in zf.namelist() if n.lower().endswith(".csv"))
            with zf.open(name) as fh:
                d = pd.read_csv(fh, usecols=lambda c: c in ("Origin", "Dest"))
        seen |= set(d["Origin"].astype(str)) | set(d["Dest"].astype(str))
    return sorted(seen)


def curl(url: str, dest: str) -> bool:
    r = subprocess.run(["curl", "-sS", "--http1.1", "--tlsv1.2", "-m", "300", "-o", dest, "-w", "%{http_code}", url],
                       capture_output=True, text=True)
    return r.stdout.strip() == "200"


US_NETWORKS = ("AK AL AR AZ CA CO CT DE FL GA GU HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH "
               "NJ NM NV NY OH OK OR PA PR RI SC SD TN TX UT VA VI VT WA WI WV WY").split()


# Archive ids that aren't the BTS code: Alaska, Hawaii and Guam use the ICAO id
# (P + code); Puerto Rico and the Virgin Islands differ.
SPECIAL = {"SJU": "TJSJ", "BQN": "TJBQ", "PSE": "TJPS", "STT": "TIST", "STX": "TISX",
           # Alaska and Hawaii ICAO ids that aren't P + code
           "FAI": "PAFA", "JNU": "PAJN", "BET": "PABE", "KTN": "PAKT", "OME": "PAOM", "OTZ": "PAOT",
           "SIT": "PASI", "SCC": "PASC", "PSG": "PAPG", "WRG": "PAWG", "YAK": "PAYA", "DLG": "PADL",
           "CDV": "PACV", "BRW": "PABR", "GST": "PAGS", "KOA": "PHKO", "LIH": "PHLI", "OGG": "PHOG",
           "ITO": "PHTO",
           # airports whose weather station id differs from the airline code
           "MQT": "SAW", "FCA": "GPI", "SCE": "UNV", "CLD": "CRQ", "AZA": "IWA", "USA": "JQF",
           "HHH": "HXD", "GUF": "JKA", "YUM": "NYL"}
TZ_OVERRIDE = {"PBI": "America/New_York"}


def archive_id(code: str, sids: set[str]) -> str:
    if code in SPECIAL:
        return SPECIAL[code]
    if code in sids:
        return code
    if "P" + code in sids:
        return "P" + code
    return code


def stations(out_dir: str, pause: float) -> pd.DataFrame:
    """Station id -> time zone, from the archive's US airport station lists."""
    path = os.path.join(out_dir, "stations.csv")
    if os.path.exists(path):
        return pd.read_csv(path)
    rows = []
    for net in US_NETWORKS:
        tmp = os.path.join(out_dir, f"_net_{net}.json")
        if curl(f"https://mesonet.agron.iastate.edu/geojson/network/{net}_ASOS.geojson", tmp):
            with open(tmp) as fh:
                for f in json.load(fh).get("features", []):
                    pr = f.get("properties", {})
                    rows.append({"sid": pr.get("sid") or f.get("id"), "tzname": pr.get("tzname"), "network": net})
        os.path.exists(tmp) and os.remove(tmp)
        time.sleep(pause)
    df = pd.DataFrame(rows).dropna().drop_duplicates("sid")
    df.to_csv(path, index=False)
    return df


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bts", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--start", required=True)
    ap.add_argument("--end", required=True)
    ap.add_argument("--pause", type=float, default=2.0)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    s, e = pd.Timestamp(a.start), pd.Timestamp(a.end)
    codes = airports(a.bts)
    st = stations(a.out, a.pause)
    print(f"{len(codes)} airports, {len(set(codes) & set(st['sid']))} with a station time zone")
    sids = set(st["sid"])
    with open(os.path.join(a.out, "id_map.csv"), "w") as fh:
        fh.write("bts,archive,tzname\n")
        tz = dict(zip(st["sid"], st["tzname"]))
        for c in codes:
            aid = archive_id(c, sids)
            fh.write(f"{c},{aid},{tz.get(aid, TZ_OVERRIDE.get(c, ''))}\n")
    failed = []
    for i, code in enumerate(codes):
        dest = os.path.join(a.out, f"metar_{code}.csv")
        if os.path.exists(dest) and os.path.getsize(dest) > 200:
            continue
        q = "&".join([f"station={archive_id(code, sids)}"] + [f"data={f}" for f in FIELDS] + [
            f"year1={s.year}", f"month1={s.month}", f"day1={s.day}",
            f"year2={e.year}", f"month2={e.month}", f"day2={e.day}",
            "tz=Etc/UTC", "format=onlycomma", "latlon=no", "elev=no", "missing=M", "trace=T",
            "direct=no", "report_type=3", "report_type=4"])
        ok = curl(f"{BASE}?{q}", dest)
        if not ok or os.path.getsize(dest) < 200:
            failed.append(code)
        if i % 25 == 0:
            print(i, code, "ok" if ok else "FAILED", flush=True)
        time.sleep(a.pause)
    print("failed or empty:", failed)


if __name__ == "__main__":
    main()
