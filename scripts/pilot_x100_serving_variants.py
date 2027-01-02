#!/usr/bin/env python3
"""X100: two more serious-delay models the service can run, saved and replayed.

EARLY   the X71 forecast model 6.5 hours before departure (T390).
NO_FAA  the X71 model at 2.5 hours without FAA notices, for when no live FAA source is switched on.
Also reports, for the saved X71 model, what alert lines chosen on May-June do later (precision, recall, share flagged).

PREREGISTERED: EARLY is a research candidate if its paired day-block Brier interval against schedule, FAA and observed
weather at 6.5 hours lies below zero in BOTH periods. NO_FAA is one against observed weather alone, same rule. Each
must also pass the X75 replay rule through the scoring service. Nothing is promoted. Historical data, no receipt times."""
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
TARGET="material_60";SHARES=(.05,.10,.20)
def build(out,horizons):
    """The 2025 six-hub table with forecast, live-status and observed inputs for each horizon, plus replay sources."""
    source=verify();index,_=original_faa_index(pd.read_parquet(source["events"]["path"]),pd.read_parquet(source["plans"]["path"]))
    texts={a:[] for a in HUBS};real=x30.parse
    def keep(raw,airport):
        texts[airport].append(raw.decode("utf-8-sig"));return real(raw,airport)
    x30.parse=keep;sources={a:x30.acquire(a,out) for a in HUBS};x30.parse=real
    joined={a:"\n".join([t[0].splitlines()[0],*dict.fromkeys(l for x in t for l in x.splitlines()[1:])])+"\n" for a,t in texts.items()}
    ds=[];obs={h:([],[]) for h in horizons};census=[];raws={}
    def months():
        for number,month in enumerate(x14.MONTHS,1):
            d,_=source_month(month);weather={a:station_month(month,a)[0] for a in HUBS}
            for h in horizons:
                f,w=x17.shifted_vectors(d[["date","origin","dest","localMinute"]],index,weather,x17.HORIZONS[h]);obs[h][0].append(f);obs[h][1].append(w)
            ds.append(d)
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,number,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            if number>=8:raws[number]=raw
            census.append(x56.census_rows(raw));print("BUILD_SOURCE_MONTH",month,flush=True);yield raw
    usual=x59.usual_tables(months())
    d=pd.concat(ds,ignore_index=True);counts=pd.concat(census,ignore_index=True);frames=x59.live_frames(d,counts,usual)
    tables={}
    for h in horizons:
        joint=x14.feature_sets(d,pd.concat(obs[h][0],ignore_index=True),pd.concat(obs[h][1],ignore_index=True))["JOINT"].reset_index(drop=True)
        forecast=x30.forecast_frame(d[["date","origin","dest","localMinute"]],sources,x59.CUTOFFS[h]).reset_index(drop=True)
        base=d[["date","identity",*FIELDS,*x98.TARGETS,"localMinute"]].reset_index(drop=True)
        extra=[c for c in joint.columns if c not in base.columns]
        tables[h]=pd.concat([base,joint[extra],forecast,frames[h].reset_index(drop=True)],axis=1)
    return tables,joined,pd.concat(raws.values(),ignore_index=True)
def families(columns,name):return [c for c in columns if x98.FAMILIES[name](c)]
def save_and_compare(m,horizon,feature_set,reference_columns,candidate_columns,status,folder):
    """Fit, save and reload one model; compare it with its own no-status reference on both later periods."""
    folder.mkdir(parents=True);faa=families(reference_columns,"FAA_NOTICES")
    c=be.Ctx(m,{"STATIC":list(FIELDS),"FAA":[k for k in reference_columns if k not in FIELDS],"WEATHER":[]},TARGET)
    cats,maps=x47.fit_models(c,c.joint,candidate_columns,folder)
    write(folder/"model.json",{"schema":"travnr-x47-candidate-v1","target":TARGET,"horizon":horizon,"featureSet":feature_set,"categoricalFields":list(FIELDS),
        "referenceColumns":c.joint,"candidateColumns":candidate_columns,"liveStatusColumns":status,"categories":cats,"maps":maps,"faaColumns":len(faa),
        "files":{n:sha_file(folder/n) for n in ("reference.cbm","candidate.cbm","candidate.lgb.txt")},"researchCandidateOnly":True,"customerReady":False})
    model=scorer.Candidate(folder);ref={};cand={}
    for p,rows in c.periods.items():
        sub=m.loc[rows];off=sub.copy();off[status]=np.nan
        ref[p]=model.score(off).probability.to_numpy();cand[p]=model.score(sub).probability.to_numpy()
    res=be.evaluate(c,{"CANDIDATE":cand},ref)
    passed=bool(all(res[p]["candidates"]["CANDIDATE"]["brierMinusReference"]["interval95"][1]<0 for p in res))
    for p,v in res.items():print("COMPARE",feature_set,horizon,p,v["reference"]["caught10"],v["candidates"]["CANDIDATE"]["caught10"],v["candidates"]["CANDIDATE"]["brierMinusReference"]["interval95"],flush=True)
    return model,res,passed
def replay(m,model,horizon,raws,joined,out,name):
    minutes=live.HORIZONS[horizon];research=pd.Series(model.score(m).probability.to_numpy(),index=m.index);results={}
    for day in x75.DAYS:
        rows=m[m.date==day].iloc[:x75.PER_DAY];before=[(pd.Timestamp(day)-pd.Timedelta(days=k)).strftime("%Y-%m-%d") for k in range(1,15)]
        legs=x75.records(raws,[day,*before]);table=live.usual_table(legs,before[0]);taf={a:x94.recent_rows(joined[a],day) for a in HUBS};wrong={}
        diffs,skipped=x75.replay_day(day,rows,legs,table,{TARGET:model},{TARGET:research},out/f"shadow-{name}-{day}.jsonl",m,wrong,taf,minutes)
        results[day]={"flights":len(rows),"skipped":skipped,"inputMismatches":wrong,"parity":{t:{"scored":len(v),"within001":float(np.mean(np.asarray(v)<=.01)),"max":float(max(v))} for t,v in diffs.items() if v}}
        print("REPLAY",name,day,results[day]["parity"],skipped,{k:v for k,v in wrong.items() if v},flush=True)
    return results,bool(results) and all(x75.accept(r,[TARGET]) for r in results.values())
def alert_lines(m,model):
    """Lines set on May-June scores so that a given share is flagged there; what they do on later months."""
    months=m.date.str[:7];p=model.score(m).probability.to_numpy();y=m[TARGET].to_numpy().astype(bool)
    calibration=months.isin(be.CAL).to_numpy();out={}
    for share in SHARES:
        line=float(np.quantile(p[calibration],1-share));row={"line":line}
        for period,months_ in (("TEST",be.TEST),("LATER",x14.LATER)):
            use=months.isin(months_).to_numpy();flag=use&(p>=line)
            row[period]={"flaggedShare":float(flag.sum()/use.sum()),"precision":float(y[flag].mean()) if flag.any() else None,"recall":float(y[flag].sum()/y[use].sum())}
        out[str(share)]=row;print("ALERT_LINE",share,row,flush=True)
    return out
def run(out):
    out.mkdir();tables,joined,raws=build(out,("T150","T390"))
    old=scorer.Candidate(x94.MODELS/"pilot-x71-forecast-material60");cols=old.m["candidateColumns"];reference=old.m["referenceColumns"];status=old.m["liveStatusColumns"]
    report={"schema":"travnr-x100-v1","liveFeed":False,"customerReady":False,"promotionAllowed":False,"alertLines":alert_lines(tables["T150"],old),"variants":{}}
    no_faa=set(families(cols,"FAA_NOTICES"))
    plans=(("EARLY","T390","SIX_HUB_FORECAST",reference,cols,status),
           ("NO_FAA","T150","SIX_HUB_NO_FAA",[c for c in reference if c not in no_faa],[c for c in cols if c not in no_faa],status))
    failed=[]
    for name,horizon,feature_set,ref_cols,cand_cols,live_cols in plans:
        m=tables[horizon];model,res,passed=save_and_compare(m,horizon,feature_set,ref_cols,cand_cols,live_cols,out/name)
        days,holds=replay(m,model,horizon,raws,joined,out,name)
        report["variants"][name]={"horizon":horizon,"comparison":res,"researchCandidate":passed,"replay":days,"parityHolds":holds}
        print("X100_RESULT",name,"candidate",passed,"parity",holds,flush=True)
        if not holds:failed.append(name)
    write(out/"report.json",report)
    if failed:raise SystemExit("X100_FAILED: replay rule not met for "+", ".join(failed))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("out",type=Path);run(a.parse_args().out)
