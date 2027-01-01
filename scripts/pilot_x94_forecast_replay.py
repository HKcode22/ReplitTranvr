#!/usr/bin/env python3
"""X94: compare the saved X71 and X56 models on identical flights, then replay X71 through the scoring service.

Data are built exactly as X71 built them. PREREGISTERED: X71 is better than X56 only if the paired day-block Brier
interval (X71 minus X56) is below zero in BOTH periods. The replay must meet the X75 rule (95% scored, 99% of scores
within 0.01). Historical BTS and archived forecasts: no receipt times, no live feed."""
import argparse,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_x95_candidate_audit as x95
import pilot_candidate_scorer as scorer
import pilot_live_features as live
import pilot_x14_weather_ablation_audit as x14
import pilot_x17_notice_horizon as x17
import pilot_x30_full_forecast as x30
import pilot_x46_usual_inbound as x46
import pilot_x56_census_candidate as x56
import pilot_x59_early_warning as x59
import pilot_x75_rehearsal as x75
from pilot_e04_full_year_rich import source_month,station_month,original_faa_index,verify,HUBS,FIELDS,TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch
MODELS=Path(__file__).resolve().parent.parent/"models/candidates"
def recent_rows(text,day):
    """The header plus forecast rows issued from two days before `day` to one day after it (evening departures have
    their UTC cutoff on the next date). The service itself ignores anything issued after its cutoff."""
    lines=text.splitlines();at=lines[0].split(",").index("valid")
    wanted={(pd.Timestamp(day)-pd.Timedelta(days=k)).strftime("%Y-%m-%d") for k in range(-1,3)}
    import csv
    return "\n".join([lines[0],*[l for l in lines[1:] if next(csv.reader([l]))[at][:10] in wanted]])+"\n"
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
            census.append(x56.census_rows(raw));print("X94_SOURCE_MONTH",month,flush=True);yield raw
    usual=x59.usual_tables(months())
    d=pd.concat(ds,ignore_index=True);observed=(pd.concat(obs[0],ignore_index=True),pd.concat(obs[1],ignore_index=True))
    forecast=x30.forecast_frame(d[["date","origin","dest","localMinute"]],sources,x59.CUTOFFS["T150"]).reset_index(drop=True)
    now=x59.live_frames(d,pd.concat(census,ignore_index=True),usual)["T150"].reset_index(drop=True)
    joint=x14.feature_sets(d,*observed)["JOINT"].reset_index(drop=True);base=d[["date","identity",*FIELDS,*TARGETS,"localMinute"]].reset_index(drop=True)
    extra=[c for c in joint.columns if c not in base.columns];m=pd.concat([base,joint[extra],forecast,now],axis=1)
    new=scorer.Candidate(MODELS/"pilot-x71-forecast-material60");old=scorer.Candidate(MODELS/"pilot-x56-material60")
    c=be.Ctx(m,{"STATIC":list(FIELDS),"FAA":extra,"WEATHER":[]},"material_60")
    a={p:new.score(m.loc[r]).probability.to_numpy() for p,r in c.periods.items()};b={p:old.score(m.loc[r]).probability.to_numpy() for p,r in c.periods.items()}
    versus=be.evaluate(c,{"X71":a},b)
    better=bool(all(versus[p]["candidates"]["X71"]["brierMinusReference"]["interval95"][1]<0 for p in versus))
    for p,v in versus.items():print("X94_VERSUS",p,v["reference"]["caught10"],v["candidates"]["X71"]["caught10"],v["candidates"]["X71"]["brierMinusReference"]["interval95"],flush=True)
    recent=pd.concat(raws.values(),ignore_index=True);results={};research=pd.Series(new.score(m).probability.to_numpy(),index=m.index)
    for day in x75.DAYS:
        rows=m[m.date==day].iloc[:x75.PER_DAY];before=[(pd.Timestamp(day)-pd.Timedelta(days=k)).strftime("%Y-%m-%d") for k in range(1,15)]
        legs=x75.records(recent,[day,*before]);table=live.usual_table(legs,before[0]);taf={a:recent_rows(joined[a],day) for a in HUBS};wrong={}
        diffs,skipped=x75.replay_day(day,rows,legs,table,{"material_60":new},{"material_60":research},out/f"shadow-{day}.jsonl",m,wrong,taf)
        results[day]={"flights":len(rows),"skipped":skipped,"inputMismatches":wrong,"parity":{t:{"scored":len(v),"within001":float(np.mean(np.asarray(v)<=.01)),"max":float(max(v))} for t,v in diffs.items() if v}}
        print("X94_DAY",day,results[day]["parity"],skipped,wrong,flush=True)
    holds=bool(results) and all(x75.accept(r,["material_60"]) for r in results.values())
    cards={"X71":x95.card(c,new,a),"X56":x95.card(c,old,b)}
    write(out/"report.json",{"schema":"travnr-x94-v1","cards":cards,"x71VersusX56":versus,"x71BetterThanX56":better,"replay":results,"parityHolds":holds,"liveFeed":False,"customerReady":False})
    print("X94_RESULT better",better,"parity",holds,flush=True)
    if not holds:raise SystemExit("X94_FAILED: serving parity or coverage did not meet the fixed rule")
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
