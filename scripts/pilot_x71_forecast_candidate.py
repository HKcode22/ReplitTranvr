#!/usr/bin/env python3
"""X71: save the best version as loadable models, 2.5 and 6.5 hours ahead: forecasts AND live inputs.

Same data build as X59, same CatBoost+LightGBM mean, calibration and saved-model checks as X47.
Reference at each horizon: schedule, FAA, observed weather. PREREGISTERED: a horizon's candidate is a research
candidate for a target only if its Brier interval versus that reference is below zero in BOTH periods."""
import argparse,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
import pilot_x30_full_forecast as x30
import pilot_x46_usual_inbound as x46
import pilot_x47_candidate_model as x47
import pilot_x56_census_candidate as x56
import pilot_x59_early_warning as x59
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,FIELDS,TARGETS,audit_target_nesting
from pilot_bts_scale_learning_curve import write
from pilot_x6_daily_ranking import require
from download_bts import fetch,sha_file
def build_candidate(d,observed,forecast,live,horizon,target,out):
    out.mkdir(parents=True);obs=x14.feature_sets(d,*observed)["JOINT"].reset_index(drop=True)
    base=d[["date","identity",*FIELDS,*TARGETS,"localMinute"]].reset_index(drop=True)
    extra=[c for c in obs.columns if c not in base.columns];forecast=forecast.reset_index(drop=True);live=live.reset_index(drop=True)
    m=pd.concat([base,obs[extra],forecast,live],axis=1);require(m.columns.is_unique,"column collision")
    groups={"STATIC":list(FIELDS),"FAA":extra,"WEATHER":[]};c=be.Ctx(m,groups,target)
    cols=c.joint+list(forecast.columns)+list(live.columns)
    status=[k for k in live.columns if k.startswith("today_")]+list(x47.STATUS)
    cats,maps=x47.fit_models(c,c.joint,cols,out)
    write(out/"model.json",{"schema":"travnr-x47-candidate-v1","target":target,"horizon":horizon,"categoricalFields":list(FIELDS),"referenceColumns":c.joint,"candidateColumns":cols,
        "liveStatusColumns":status,"categories":cats,"maps":maps,"files":{n:sha_file(out/n) for n in ("reference.cbm","candidate.cbm","candidate.lgb.txt")},"researchCandidateOnly":True,"customerReady":False})
    model=scorer.Candidate(out);ref={};cand={}
    for p,rows in c.periods.items():
        sub=m.loc[rows];off=sub.copy();off[status]=np.nan
        ref[p]=model.score(off).probability.to_numpy();cand[p]=model.score(sub).probability.to_numpy()
    res=be.evaluate(c,{"CANDIDATE":cand},ref)
    passed=bool(all(res[p]["candidates"]["CANDIDATE"]["brierMinusReference"]["interval95"][1]<0 for p in res))
    report={"schema":"travnr-x71-v1","target":target,"horizon":horizon,"periods":res,"researchCandidate":passed,"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X71_RESULT",horizon,target,passed,flush=True)
    return report
def run(out):
    out.mkdir();source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    sources={a:x30.acquire(a,out) for a in HUBS};ds=[];obs={h:([],[]) for h in x59.CUTOFFS};census=[]
    def months():
        for number,month in enumerate(x14.MONTHS,1):
            d,_rec=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
            for h in x59.CUTOFFS:
                f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,x17.HORIZONS[h]);obs[h][0].append(f);obs[h][1].append(w)
            ds.append(d)
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,number,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            census.append(x56.census_rows(raw));print("X71_SOURCE_MONTH",month,flush=True);yield raw
    usual=x59.usual_tables(months())
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);require(not d.identity.duplicated().any(),"duplicate identity")
    observed={h:(pd.concat(a,ignore_index=True),pd.concat(b,ignore_index=True)) for h,(a,b) in obs.items()}
    forecast={h:x30.forecast_frame(d[["date","origin","dest","localMinute"]],sources,cut) for h,cut in x59.CUTOFFS.items()}
    live=x59.live_frames(d,pd.concat(census,ignore_index=True),usual)
    for h in x59.CUTOFFS:
        for t in TARGETS:build_candidate(d,observed[h],forecast[h],live[h],h,t,out/h/t)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
