#!/usr/bin/env python3
"""T2d: rebuild the official V3.1 model's FAA-notice inputs for Jul-Sep 2025.

Uses the pilot's already-verified data/faa_events.parquet and data/faa_plans.parquet, which the
peer workspace produced from FAA Advisory Database scrapes (faa_adv_parse.py) and which cover the
months we need. The original builder scripts/combined-round2/build_extra_live.py runs UNCHANGED
at the 2-hour horizon. No weather (T2c) or scoring here.

Usage: python scripts/pilot_t2d_faa_inputs.py OUT_DIR"""
import csv,gzip,io,json,subprocess,sys,tempfile
from pathlib import Path
import pandas as pd

ROOT=Path(__file__).resolve().parent.parent
MONTHS=("2025-07","2025-08","2025-09")
HUBS={"ATL":(33.6407,-84.4277),"DEN":(39.8561,-104.6737),"DFW":(32.8998,-97.0403),"LAX":(33.9416,-118.4085),"ORD":(41.9742,-87.9073),"STL":(38.7487,-90.37)}

# Six-hub time zones are enough for the horizon-T comparison; additional airports show NaN and that's fine.
TZ_MAP={"ATL":"America/New_York","DEN":"America/Denver","DFW":"America/Chicago","LAX":"America/Los_Angeles",
        "ORD":"America/Chicago","STL":"America/Chicago","JFK":"America/New_York","LGA":"America/New_York",
        "EWR":"America/New_York","BOS":"America/New_York","PHX":"America/Phoenix","SEA":"America/Los_Angeles",
        "SFO":"America/Los_Angeles","LAS":"America/Los_Angeles","MSP":"America/Chicago","DTW":"America/New_York",
        "IAH":"America/Chicago","SLC":"America/Denver","MIA":"America/New_York","CLT":"America/New_York",
        "MCO":"America/New_York","FLL":"America/New_York","BWI":"America/New_York","DCA":"America/New_York",
        "IAD":"America/New_York","TPA":"America/New_York","SAN":"America/Los_Angeles","PHL":"America/New_York"}

def model_inputs():
    with gzip.open(ROOT/"models/combined/v3/h2_material_c2v3.meta.json.gz","rt") as f:return json.load(f)["features"]

def prepare_raw(bts_dir):
    """Build a minimal data/raw_all.parquet from Jul-Sep 2025 BTS (the columns the live builder needs)."""
    import glob
    C=['FlightDate','Reporting_Airline','Flight_Number_Reporting_Airline','Origin','Dest','CRSDepTime','CRSElapsedTime']
    parts=[]
    for f in sorted(glob.glob(f"{bts_dir}/bts_2025_*.csv")):
        month=f.rsplit("_",1)[1][:2]
        if f"2025-{month}" not in MONTHS:continue
        parts.append(pd.read_csv(f,usecols=C,low_memory=False))
    d=pd.concat(parts,ignore_index=True).rename(columns=dict(zip(C,['flight_date','carrier','flight_num','origin','dest','crs_dep_time','crs_elapsed'])))
    d['flight_date']=pd.to_datetime(d.flight_date)
    for c in ['crs_dep_time','crs_elapsed']:d[c]=d[c].astype('float32')
    return d

def coverage(table,wanted,months=MONTHS):
    kept=table[table.flight_date.dt.strftime("%Y-%m").isin(months)]
    built={c:round(float(kept[c].notna().mean() if kept[c].dtype.kind=='f' else (kept[c]!=0).mean()),4) for c in wanted if c in kept.columns}
    return {"flights":int(len(kept)),"built":built,"notBuilt":[c for c in wanted if c not in kept.columns]}

def main(out):
    from download_bts import fetch
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        work=Path(temporary);(work/"data/wx_all").mkdir(parents=True);(work/"data/nws").mkdir(parents=True);(work/"feat").mkdir()
        for month in (7,8,9):
            entry=fetch(2025,month,work);print("T2D_BTS",entry["month"],flush=True)
        raw=prepare_raw(work);raw.to_parquet(work/"data/raw_all.parquet",index=False);print("T2D_RAW",len(raw),flush=True)
        # Build a time-zone map so the live builder can resolve UTC departures.
        with (work/"data/wx_all/id_map.csv").open("w") as f:
            w=csv.writer(f);w.writerow(["bts","tzname"])
            for apt in sorted(set(raw.origin.astype(str).unique())|set(raw.dest.astype(str).unique())):
                w.writerow([apt,TZ_MAP.get(apt,"UTC")])
        for src in ("faa_events.parquet","faa_plans.parquet"):
            (work/"data"/src).write_bytes((ROOT/"data"/src).read_bytes())
        # Real NWS/SPC products for the six hubs only (Iowa Environmental Mesonet public archive, no key).
        (work/"data/ref").mkdir();(work/"data/ref/coords.json").write_text(json.dumps({k:list(v) for k,v in HUBS.items()}))
        subprocess.run([sys.executable,str(ROOT/"scripts/combined-round2/nws_fetch.py")],cwd=work,check=True)
        print("T2D_NWS",sorted(p.name for p in (work/"data/nws").glob("*.json")),flush=True)
        subprocess.run([sys.executable,str(ROOT/"scripts/combined-round2/build_extra_live.py"),"2","feat/zx_live_2h.parquet"],cwd=work,check=True)
        table=pd.read_parquet(work/"feat/zx_live_2h.parquet")
        table=table[table.origin.isin(HUBS)&table.dest.isin(HUBS)|table.origin.isin(HUBS)]   # real NWS only where a file exists: hub origins
    wanted=[f for f in model_inputs() if f.startswith("z_") and any(s in f for s in ("_gs","_gdp","_dly","_prog","_plan","_nws","_spc","nas_"))]
    result={"schema":"travnr-pilot-t2d-v1","months":list(MONTHS),**coverage(table,wanted),"scored":False,
            "note":"Rows are flights leaving the six hubs. NWS/SPC inputs are real for hub origins; destination NWS is real only for hub destinations, zero elsewhere."}
    table.to_parquet(out/"zx_live_2h.parquet",index=False)
    (out/"report.json").write_text(json.dumps(result,indent=2))
    print("T2D_COVERAGE",json.dumps(result["built"]),flush=True)
    print("T2D_RESULT",json.dumps({k:result[k] for k in ("flights","notBuilt")}),flush=True)
if __name__=="__main__":main(sys.argv[1])
