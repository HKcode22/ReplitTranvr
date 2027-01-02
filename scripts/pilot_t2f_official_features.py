#!/usr/bin/env python3
"""T2f: rebuild the official V3.1 inputs with the OFFICIAL feature code (scripts/combined-history/build_features.py and
train_combined.matrix, unchanged), for April-September 2025 BTS flights at 2 hours ahead.

Rebuilt this way: recent record, counts so far today/this hour (origin, destination, carrier, arrivals), inbound-plane
bucket and slack, chain delay, schedule-bank counts, timetable counts, holiday distance, encodings from the saved model file.
NOT rebuilt (no feed for 2025): observed and forecast weather. TAF/landed switches stay off. Historical data only.

Usage: python scripts/pilot_t2f_official_features.py OUT_DIR   (writes OUT_DIR/official_matrix.parquet, report.json)"""
import gzip,importlib.util,json,os,subprocess,sys,tempfile
from pathlib import Path
import numpy as np,pandas as pd
ROOT=Path(__file__).resolve().parent.parent
HISTORY=ROOT/"scripts/combined-history"
MONTHS=range(4,10);SCORED=("2025-07","2025-08","2025-09")
HUBS=("ATL","DEN","DFW","LAX","ORD","STL")
FEATURE_ENV={"TRAVNR_CHAIN":"1","TRAVNR_ARRIVALS":"1"}   # weather, TAF and landed switches deliberately absent

def load_module(name,path):
    sys.path.insert(0,str(path.parent))
    spec=importlib.util.spec_from_file_location(name,path);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod

def apply_encodings(df,meta,tc):
    enc={k:pd.Series(v) for k,v in meta["encodings"].items()}
    return {k:df[k].astype(str).map(enc[k]).astype(float).fillna(meta["prior"]).to_numpy() for k in tc.ENC}

def official_matrix(features,meta):
    """features: the parquet from build_features. Returns (keys, matrix in model order)."""
    tc=load_module("train_combined_official",HISTORY/"train_combined.py")
    df=features.copy();tc.add_schedule_features(df)
    X=tc.matrix(df,apply_encodings(df,meta,tc),meta["prior"],meta["prior_bad"],"combined",True)
    X=X.reindex(columns=meta["features"])
    date=df.flight_date.dt.strftime("%Y-%m-%d")
    keys=pd.DataFrame({"date":date.to_numpy(),"origin":df.origin.astype(str).to_numpy(),"dest":df.dest.astype(str).to_numpy(),
                       "carrier":df.carrier.astype(str).to_numpy(),"minute":df.dep_min.astype(int).to_numpy(),
                       "flight_num":pd.to_numeric(df.get("flight_num",df.get("flight")),errors="coerce").to_numpy()})
    return keys,X

def main(out):
    from download_bts import fetch
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    meta=json.load(gzip.open(ROOT/"models/combined/v3/h2_material_c2v3.meta.json.gz","rt"))
    with tempfile.TemporaryDirectory() as temporary:
        work=Path(temporary);(work/"csv").mkdir()
        for month in MONTHS:
            fetch(2025,month,work/"csv");print("T2F_BTS",month,flush=True)
        target=work/"features.parquet"
        subprocess.run([sys.executable,"-I",str(HISTORY/"build_features.py"),str(ROOT/"scripts/official-base"),"2",str(target),str(work/"csv")],
                       check=True,env={**os.environ,**FEATURE_ENV})
        features=pd.read_parquet(target)
    print("T2F_COLUMNS",list(features.columns),flush=True)
    keys,X=official_matrix(features,meta)
    keep=(keys.date.str[:7].isin(SCORED)&keys.origin.isin(HUBS)).to_numpy()
    keys,X=keys[keep].reset_index(drop=True),X[keep].reset_index(drop=True)
    built=[c for c in X.columns if X[c].notna().any()]
    report={"schema":"travnr-pilot-t2f-v1","months":list(SCORED),"flights":int(len(X)),"inputsInModel":len(meta["features"]),
            "builtByOfficialCode":built,"notBuilt":[c for c in X.columns if c not in built],"weatherBuilt":False,"scored":False}
    pd.concat([keys,X.add_prefix("f_")],axis=1).to_parquet(out/"official_matrix.parquet",index=False)
    (out/"report.json").write_text(json.dumps(report,indent=2))
    print("T2F_RESULT",json.dumps({"flights":report["flights"],"built":len(built),"notBuilt":report["notBuilt"]}),flush=True)
if __name__=="__main__":main(sys.argv[1])
