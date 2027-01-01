#!/usr/bin/env python3
"""X56: the X47 candidate with same-day inputs computed from EVERY six-hub departure, as a live feed would.

X28/X47 counted earlier flights inside a ~20% sample, so today_*_n would be about five times larger in live use.
Everything else, including the fixed rule and saved-model checks, is X47's."""
import argparse,json,tempfile
from pathlib import Path
import pandas as pd
import pilot_x26_sameday_conditions as x26
import pilot_x28_observable_sameday as x28
import pilot_x46_usual_inbound as x46
import pilot_x47_candidate_model as x47
from pilot_x23_inbound_aircraft import HUBS,minutes
from pilot_x33_data_truth import labels,KEYS
from pilot_e04_full_year_rich import TARGETS
from download_bts import fetch,sha_file
def census_rows(raw):
    r=raw[raw.Origin.isin(HUBS)].copy();r["cancellation"],r["material_60"]=labels(r);r["localMinute"]=minutes(r.CRSDepTime)
    r=r.dropna(subset=["localMinute"]).astype({"localMinute":int})
    return r.rename(columns={"FlightDate":"date","Reporting_Airline":"carrier","Origin":"origin","Dest":"dest"})[[*KEYS,"cancellation","material_60"]]
def census_features(census,m,lead=x26.LEAD):
    """Same-day features over the whole census, returned for the rows of m (ambiguous schedule keys stay unknown)."""
    census=census.reset_index(drop=True)
    f=x28.observable_features(census,x26.departure_minutes(census),lead)
    both=pd.concat([census[KEYS],f],axis=1).drop_duplicates(KEYS,keep=False)
    j=m[KEYS].astype({"localMinute":int,"date":str,"carrier":str,"origin":str,"dest":str}).merge(both,on=KEYS,how="left",validate="many_to_one");j.index=m.index
    return j[list(f.columns)]
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X56_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();parts=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            parts.append(census_rows(raw));yield raw
            print("X56_MONTH",month,flush=True)
    now,late=x47.build_two(months());usual=x46.join(m,now);usual_late=x46.join(m,late)
    census=pd.concat(parts,ignore_index=True);print("X56_CENSUS",len(census),flush=True)
    today=census_features(census,m);late_today=census_features(census,m,330)
    for t in TARGETS:x47.run_target(m,man["groups"],today,usual,usual_late,late_today,t,out/t)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
