#!/usr/bin/env python3
"""X99: the X71 serious-delay model without observed weather reports (X98 found no measurable loss), saved and replayed.

PREREGISTERED: it may stand in for X71 only if (1) the paired day-block Brier interval (X99 minus X71) does not lie
entirely above zero in either period and (2) its replay through the scoring service meets the X75 rule. It is not
promoted either way. Historical data, no receipt times."""
import argparse,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_live_features as live
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
import pilot_x30_full_forecast as x30
import pilot_x46_usual_inbound as x46
import pilot_x47_candidate_model as x47
import pilot_x56_census_candidate as x56
import pilot_x59_early_warning as x59
import pilot_x75_rehearsal as x75
import pilot_x94_forecast_replay as x94
import pilot_x98_source_requirements as x98
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,FIELDS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
TARGET="material_60"
def run(out):
    out.mkdir();source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    texts={a:[] for a in HUBS};real=x30.parse
    def keep(raw,airport):
        texts[airport].append(raw.decode("utf-8-sig"));return real(raw,airport)
    x30.parse=keep;sources={a:x30.acquire(a,out) for a in HUBS};x30.parse=real
    joined={a:"\n".join([t[0].splitlines()[0],*dict.fromkeys(l for x in t for l in x.splitlines()[1:])])+"\n" for a,t in texts.items()}
    ds=[];obs=([],[]);census=[];raws={}
    def months():
        for number,month in enumerate(x14.MONTHS,1):
            d,_=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
            f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,x17.HORIZONS["T150"]);obs[0].append(f);obs[1].append(w);ds.append(d)
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,number,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            if number>=8:raws[number]=raw
            census.append(x56.census_rows(raw));print("X99_SOURCE_MONTH",month,flush=True);yield raw
    usual=x59.usual_tables(months())
    d=pd.concat(ds,ignore_index=True);observed=(pd.concat(obs[0],ignore_index=True),pd.concat(obs[1],ignore_index=True))
    forecast=x30.forecast_frame(d[["date","origin","dest","localMinute"]],sources,x59.CUTOFFS["T150"]).reset_index(drop=True)
    now=x59.live_frames(d,pd.concat(census,ignore_index=True),usual)["T150"].reset_index(drop=True)
    joint=x14.feature_sets(d,*observed)["JOINT"].reset_index(drop=True);base=d[["date","identity",*FIELDS,TARGET,"localMinute"]].reset_index(drop=True)
    extra=[c for c in joint.columns if c not in base.columns];m=pd.concat([base,joint[extra],forecast,now],axis=1)
    old=scorer.Candidate(x94.MODELS/"pilot-x71-forecast-material60");cols=x98.variants(old.m["candidateColumns"])["NO_OBSERVED_WEATHER"]
    faa=[c for c in cols if x98.FAMILIES["FAA_NOTICES"](c)];c=be.Ctx(m,{"STATIC":list(FIELDS),"FAA":faa,"WEATHER":[]},TARGET)
    folder=out/"model";folder.mkdir();cats,maps=x47.fit_models(c,c.joint,cols,folder)
    write(folder/"model.json",{"schema":"travnr-x47-candidate-v1","target":TARGET,"horizon":"T150","featureSet":"SIX_HUB_FORECAST","categoricalFields":list(FIELDS),"referenceColumns":c.joint,"candidateColumns":cols,
        "liveStatusColumns":old.m["liveStatusColumns"],"categories":cats,"maps":maps,"files":{n:sha_file(folder/n) for n in ("reference.cbm","candidate.cbm","candidate.lgb.txt")},"researchCandidateOnly":True,"customerReady":False})
    new=scorer.Candidate(folder)
    a={p:new.score(m.loc[r]).probability.to_numpy() for p,r in c.periods.items()};b={p:old.score(m.loc[r]).probability.to_numpy() for p,r in c.periods.items()}
    versus=be.evaluate(c,{"X99":a},b);no_worse=bool(all(versus[p]["candidates"]["X99"]["brierMinusReference"]["interval95"][0]<=0 for p in versus))
    for p,v in versus.items():print("X99_VERSUS",p,v["reference"]["caught10"],v["candidates"]["X99"]["caught10"],v["candidates"]["X99"]["brierMinusReference"]["interval95"],flush=True)
    recent=pd.concat(raws.values(),ignore_index=True);results={};research=pd.Series(new.score(m).probability.to_numpy(),index=m.index)
    for day in x75.DAYS:
        rows=m[m.date==day].iloc[:x75.PER_DAY];before=[(pd.Timestamp(day)-pd.Timedelta(days=k)).strftime("%Y-%m-%d") for k in range(1,15)]
        legs=x75.records(recent,[day,*before]);table=live.usual_table(legs,before[0]);taf={a:x94.recent_rows(joined[a],day) for a in HUBS};wrong={}
        diffs,skipped=x75.replay_day(day,rows,legs,table,{TARGET:new},{TARGET:research},out/f"shadow-{day}.jsonl",m,wrong,taf)
        results[day]={"flights":len(rows),"skipped":skipped,"inputMismatches":wrong,"parity":{t:{"scored":len(v),"within001":float(np.mean(np.asarray(v)<=.01)),"max":float(max(v))} for t,v in diffs.items() if v}}
        print("X99_DAY",day,results[day]["parity"],skipped,flush=True)
    holds=bool(results) and all(x75.accept(r,[TARGET]) for r in results.values())
    write(out/"report.json",{"schema":"travnr-x99-v1","x99VersusX71":versus,"noMeasurableLoss":no_worse,"replay":results,"parityHolds":holds,"mayStandIn":no_worse and holds,"liveFeed":False,"customerReady":False,"promotionAllowed":False})
    print("X99_RESULT noWorse",no_worse,"parity",holds,flush=True)
    if not holds:raise SystemExit("X99_FAILED: serving parity or coverage did not meet the fixed rule")
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
