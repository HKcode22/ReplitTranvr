#!/usr/bin/env python3
"""V3.1 versus X71, Jul-Sep 2025, six-hub departures, serious delay (cancelled or 60+ min late).

WHY THIS IS A LOWER BOUND FOR V3.1: the official model was fitted with live weather, forecasts, counts so far today and
inbound-plane inputs. We can rebuild only history, registry, FAA notices and NWS (T2b, T2d) plus timetable inputs.
Everything else is left blank (missing), which the model tolerates but which costs accuracy. X71 gets its own full inputs.
Other differences: V3.1 predicts 2 h ahead, X71 2.5 h; V3.1's aircraft registry is today's FAA release.
Jul-Sep 2025 lies before V3.1's training (Oct 2025 onward), so this is out of sample for both.
Nothing is promoted. Rows are matched on date, origin, destination, airline and scheduled minute; ambiguous matches are dropped.

Usage: python scripts/pilot_v31_comparison.py OUT_DIR"""
import gzip,json,subprocess,sys,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_t2b_history_inputs as t2b
import pilot_t2d_faa_inputs as t2d
import pilot_t2f_official_features as t2f
import pilot_candidate_scorer as scorer
import pilot_x100_serving_variants as x100
import pilot_x94_forecast_replay as x94
from compare_family_catboost import paired_day_ci
ROOT=Path(__file__).resolve().parent.parent
KEY=["date","origin","dest","carrier","minute"]
MONTHS=("2025-07","2025-08","2025-09")

def v31_matrix(hist,live,meta):
    """Rows in the model's input order; what we cannot rebuild stays missing."""
    z=hist.merge(live,on=["flight_date","carrier","flight_num","origin","dest","dep_min"],how="inner",suffixes=("","_live"))
    z=z.drop_duplicates(["flight_date","carrier","flight_num","origin","dest","dep_min"],keep=False)
    hour=(z.dep_min//60).astype(int);date=z.flight_date
    prior=meta["prior"];enc=meta["encodings"]
    def encoded(field,values):
        p=np.clip(values.map(enc[field]).astype(float).fillna(prior),1e-4,1-1e-4);return np.log(p/(1-p))
    X=pd.DataFrame(index=z.index)
    X["enc_carrier"]=encoded("carrier",z.carrier);X["enc_origin"]=encoded("origin",z.origin);X["enc_dest"]=encoded("dest",z.dest)
    X["enc_route"]=encoded("route",z.origin+"-"+z.dest);X["enc_flight"]=encoded("flight",z.carrier+z.flight_num.astype(str))
    X["hour"]=hour;X["dow"]=date.dt.dayofweek;X["month"]=date.dt.month;X["dep_min"]=z.dep_min
    X["h_origin_hour_deps"]=np.log1p(z.groupby(["flight_date","origin",hour]).dep_min.transform("size"))
    X["h_carrier_origin_hour_deps"]=np.log1p(z.groupby(["flight_date","origin","carrier",hour]).dep_min.transform("size"))
    X["h_route_day_deps"]=np.log1p(z.groupby(["flight_date","origin","dest"]).dep_min.transform("size"))
    for c in z.columns:
        if c.startswith("z_") and c in meta["features"]:X[c]=z[c]
    full=X.reindex(columns=meta["features"])
    keys=pd.DataFrame({"date":date.dt.strftime("%Y-%m-%d"),"origin":z.origin,"dest":z.dest,"carrier":z.carrier,"minute":z.dep_min})
    return keys,full

def official_v31(out,meta,hist,live):
    """Official feature code (T2f) for everything it can build, plus the z_ inputs from T2b/T2d."""
    t2f.main(out/"t2f");m=pd.read_parquet(out/"t2f/official_matrix.parquet")
    keys=m[["date","origin","dest","carrier","minute","flight_num"]].copy()
    full=m[[c for c in m.columns if c.startswith("f_")]].rename(columns=lambda c:c[2:])
    z=hist.merge(live,on=["flight_date","carrier","flight_num","origin","dest","dep_min"],how="inner",suffixes=("","_live"))
    z=z.drop_duplicates(["flight_date","carrier","flight_num","origin","dest","dep_min"],keep=False)
    z=z.assign(date=z.flight_date.dt.strftime("%Y-%m-%d"),minute=z.dep_min.astype(int))
    zc=[c for c in z.columns if c.startswith("z_") and c in meta["features"]]
    k=["date","carrier","flight_num","origin","dest","minute"]
    joined=keys.assign(_i=np.arange(len(keys))).merge(z[k+zc],on=k,how="left").sort_values("_i")
    for c in zc:full[c]=joined[c].to_numpy()
    return keys.drop(columns="flight_num"),full.reindex(columns=meta["features"])

def brier(p,y):return float(np.mean((p-y)**2))
def capture(p,y,dates,share=.10):
    """Mean over days of the share of that day's serious delays inside the day's top `share` of scores."""
    out=[]
    for d in np.unique(dates):
        i=np.flatnonzero(dates==d)
        if y[i].sum()==0:continue
        k=max(1,int(round(share*len(i))));top=i[np.argsort(-p[i],kind="stable")[:k]];out.append(y[top].sum()/y[i].sum())
    return float(np.mean(out))

def run(out,official=False):
    out.mkdir(parents=True,exist_ok=True)
    meta=json.load(gzip.open(ROOT/"models/combined/v3/h2_material_c2v3.meta.json.gz","rt"))
    t2b.main(out/"t2b");t2d.main(out/"t2d")
    hist=pd.read_parquet(out/"t2b/zx_hist_2h.parquet");live=pd.read_parquet(out/"t2d/zx_live_2h.parquet")
    keys,full=official_v31(out,meta,hist,live) if official else v31_matrix(hist,live,meta)
    with (out/"matrix.jsonl").open("w") as f:
        f.write(json.dumps({"features":meta["features"]})+"\n")
        for r in full.to_numpy():f.write(json.dumps([None if v!=v else float(v) for v in r])+"\n")
    subprocess.run(["node",str(ROOT/"scripts/pilot-v31-score.mjs"),str(out/"matrix.jsonl"),str(out/"v31.json")],check=True)
    keys["v31"]=json.loads((out/"v31.json").read_text())
    tables,_,_=x100.build(out,("T150",));m=tables["T150"]
    old=scorer.Candidate(x94.MODELS/"pilot-x71-forecast-material60")
    m=m.assign(x71=old.score(m).probability.to_numpy(),minute=m.localMinute.astype(int))
    m=m[m.date.str[:7].isin(MONTHS)]
    left=m[["date","origin","dest","carrier","minute","x71","material_60"]].drop_duplicates(KEY,keep=False)
    joined=left.merge(keys.drop_duplicates(KEY,keep=False),on=KEY,how="inner").dropna(subset=["material_60"])
    report={"schema":"travnr-v31-comparison-v1","lowerBoundForV31":True,"officialFeatureCode":official,"promotionAllowed":False,"matchedFlights":int(len(joined)),
            "x71Flights":int(len(m)),"v31Rows":int(len(keys)),"inputsRebuilt":int(full.notna().any().sum()),"inputsInModel":len(meta["features"]),"periods":{}}
    y_all=joined.material_60.to_numpy();dates=joined.date.to_numpy()
    for name,months in (("Jul-Aug",MONTHS[:2]),("Sep",MONTHS[2:]),("Jul-Sep",MONTHS)):
        use=joined.date.str[:7].isin(months).to_numpy()
        if not use.any():continue
        y=y_all[use];x71=joined.x71.to_numpy()[use];v31=joined.v31.to_numpy()[use];d=dates[use]
        ci=paired_day_ci(d,y.astype(int),v31,x71)   # x71 minus v31: below zero means X71 is better
        report["periods"][name]={"flights":int(use.sum()),"seriousRate":float(y.mean()),"brierX71":brier(x71,y),"brierV31":brier(v31,y),
            "x71MinusV31":ci,"capture10X71":capture(x71,y,d),"capture10V31":capture(v31,y,d)}
        print("V31_PERIOD",name,json.dumps({k:v for k,v in report["periods"][name].items() if k!="x71MinusV31"}),ci["interval95"],flush=True)
    (out/"report.json").write_text(json.dumps(report,indent=2))
    print("V31_RESULT",json.dumps({k:report[k] for k in ("matchedFlights","inputsRebuilt","inputsInModel")}),flush=True)
if __name__=="__main__":run(Path(sys.argv[1]),official="--official" in sys.argv)
