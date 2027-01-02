#!/usr/bin/env python3
"""T2b: rebuild the official V3.1 model's flight-history and plane-registry inputs for Jul-Sep 2025.

Jul-Sep 2025 is outside the official model's training (Oct 2025-Aug 2026) and calibration (Sep 2026).
The official builder scripts/combined-round2/build_extra_hist.py runs UNCHANGED at the 2-hour horizon.
Nothing is scored here and no model is changed; this reports how many inputs can be rebuilt.

Usage: python scripts/pilot_t2b_history_inputs.py OUT_DIR"""
import csv,gzip,io,json,subprocess,sys,tempfile,time,urllib.request,zipfile
from pathlib import Path
import pandas as pd

ROOT=Path(__file__).resolve().parent.parent
MONTHS=range(4,10)          # April-September 2025: history for the rolling windows plus the scored months
SCORED=("2025-07","2025-08","2025-09")
REGISTRY_URL="https://registry.faa.gov/database/ReleasableAircraft.zip"

def rows(text):
    reader=csv.reader(io.StringIO(text))
    head=[h.strip().lstrip("\ufeff").replace("-"," ").upper() for h in next(reader)]
    for r in reader:
        if r:yield {k:v.strip() for k,v in zip(head,r)}

def number(text):
    try:return int(text)
    except (TypeError,ValueError):return None

def registry_table(master,acftref,dereg=None):
    """tail, mfr, model, seats, year, eng (engine count). MASTER rows first; DEREG only for tails MASTER lacks,
    matching server/live/faa-registry.mjs."""
    types={r["CODE"]:(r.get("MFR"),r.get("MODEL"),number(r.get("NO SEATS")),number(r.get("NO ENG"))) for r in rows(acftref)}
    out={}
    for text in (master,dereg):
        if text is None:continue
        for r in rows(text):
            if not r.get("N NUMBER"):continue
            tail="N"+r["N NUMBER"]
            if tail in out:continue
            mfr,model,seats,eng=types.get(r.get("MFR MDL CODE"),(None,None,None,None))
            out[tail]=(tail,mfr,model,seats,number(r.get("YEAR MFR")) or None,eng)
    return pd.DataFrame(list(out.values()),columns=["tail","mfr","model","seats","year","eng"])

def coverage(table,wanted,months=SCORED):
    """Share of scored-month flights with a value, per official input this stage can produce."""
    kept=table[table.flight_date.dt.strftime("%Y-%m").isin(months)]
    built={c:round(float(kept[c].notna().mean()),4) for c in wanted if c in kept.columns}
    return {"flights":int(len(kept)),"built":built,"notBuilt":[c for c in wanted if c not in kept.columns]}

def model_inputs():
    with gzip.open(ROOT/"models/combined/v3/h2_material_c2v3.meta.json.gz","rt") as f:return json.load(f)["features"]

def download_registry():
    for attempt in range(1,5):
        try:
            request=urllib.request.Request(REGISTRY_URL,headers={"User-Agent":"Mozilla/5.0 (compatible; TravnrPilot research)"})
            with urllib.request.urlopen(request,timeout=600) as response:data=response.read()
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                names={n.upper():n for n in z.namelist()}
                read=lambda n:z.read(names[n]).decode("utf-8","replace")
                return registry_table(read("MASTER.TXT"),read("ACFTREF.TXT"),read("DEREG.TXT") if "DEREG.TXT" in names else None)
        except Exception as error:
            if attempt==4:raise
            print("T2B_RETRY",type(error).__name__,flush=True);time.sleep(attempt*30)

def main(out):
    from download_bts import fetch
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        work=Path(temporary);(work/"data/csv").mkdir(parents=True);(work/"data/faa").mkdir();(work/"feat").mkdir()
        for month in MONTHS:
            entry=fetch(2025,month,work/"data/csv");print("T2B_BTS",entry["month"],flush=True)
        tails=download_registry();tails.to_parquet(work/"data/faa/tails.parquet",index=False);print("T2B_REGISTRY",len(tails),flush=True)
        for script,args in (("raw_cache.py",[]),("build_extra_hist.py",["2","feat/zx_hist_2h.parquet"])):
            subprocess.run([sys.executable,str(ROOT/"scripts/combined-round2"/script),*args],cwd=work,check=True)
        table=pd.read_parquet(work/"feat/zx_hist_2h.parquet")
    wanted=[f for f in model_inputs() if f.startswith("z_")]
    result={"schema":"travnr-pilot-t2b-v1","months":list(SCORED),**coverage(table,wanted),
            "registry":"current FAA release, not the release used in training","scored":False}
    result["z_inputsInModel"]=len(wanted)
    table[table.flight_date.dt.strftime("%Y-%m").isin(SCORED)].to_parquet(out/"zx_hist_2h.parquet",index=False)
    (out/"report.json").write_text(json.dumps(result,indent=2))
    print("T2B_COVERAGE",json.dumps(result["built"]),flush=True)
    print("T2B_RESULT",json.dumps({k:result[k] for k in ("flights","z_inputsInModel","notBuilt")}),flush=True)
if __name__=="__main__":main(sys.argv[1])
