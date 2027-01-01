#!/usr/bin/env python3
"""X13: later-period (Nov-Dec 2025) test of the Material60 queue-ordering hypotheses from X9/X11/X12.

Fits are the unchanged X9 fits (Jan-Mar 2025). Nov-Dec was previously used by E05/X4 frozen transfer but by
no X9-X12 choice. PREREGISTERED before first run (10% all-scheduled capture, 7-day circular block bootstrap,
seed 20261231; "supported" = 95% lower bound of capture difference > 0):
  H1a material_60 NOMINAL:             BLEND - BINARY > 0
  H1b material_60 ORIGIN_UNAVAILABLE:  BLEND - BINARY > 0
  H2  material_60 ORIGIN_UNAVAILABLE:  RANK_MEAN - BINARY > 0
Every other cell is secondary and descriptive. Ordering only: no probabilities, no calibration, no promotion."""
import argparse,json,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier,CatBoostRanker
import pilot_x9_routed_ranker as x9
from pilot_x11_capture_uncertainty import day_index,percentile_rank,daily_caught,block_interval
from pilot_x6_daily_ranking import encoded,scores,require
from pilot_e05_novdec_frozen_transfer import TRANSFER_MONTHS,preflight_transfer,source_month,source_vectors,verify,original_faa_index,mask,FIELDS,FAA,NET_FAA,TARGETS,SCENARIOS,write
from audit_pilot_e05_novdec_frozen_archive import verify as verify_later
HYPOTHESES={"H1a":("NOMINAL","BLEND"),"H1b":("ORIGIN_UNAVAILABLE","BLEND"),"H2":("ORIGIN_UNAVAILABLE","RANK_MEAN")}
def order_candidates(binary,rank1,rank2,days,ids):
    b=np.asarray(binary,dtype=float);rm=(percentile_rank(rank1,days,ids)+percentile_rank(rank2,days,ids))/2
    return {"BINARY":b,"RANK_MEAN":rm,"BLEND":(percentile_rank(b,days,ids)+percentile_rank(rm,days,ids))/2}
def score_later(models,d,x,target,rate=.1):
    """models: name -> native model. Returns per-source-regime capture with paired intervals."""
    cols=list(x.columns);ids=d.identity.to_numpy(dtype=str);dates=d.date.to_numpy(dtype=str);days=day_index(dates)
    labels=[None if pd.isna(z) else int(z) for z in d[target]];out={}
    for st in SCENARIOS:
        frame=encoded(mask(x,st)[cols],True,{})
        raw={n:scores(m,frame,True,n!="CAT_BINARY") for n,m in models.items()}
        cand=order_candidates(raw["CAT_BINARY"],raw["CAT_RANK_S1"],raw["CAT_RANK_S2"],days,ids)
        out[st]={}
        for r in (.05,rate,.2):
            daily={k:daily_caught(v,days,ids,labels,r) for k,v in cand.items()}
            out[st][str(r)]={"caught":{k:int(v.sum()) for k,v in daily.items()},
                "minusBinary":{k:block_interval(daily[k]-daily["BINARY"]) for k in ("RANK_MEAN","BLEND")},
                "daily":{k:v.tolist() for k,v in daily.items()}}
    return {"scheduledRows":len(d),"knownRows":int(d[target].notna().sum()),"events":int((d[target]==1).sum()),"days":len(days),"scenarios":out}
def verdicts(result):
    return {h:{"scenario":s,"candidate":c,"difference":result["scenarios"][s]["0.1"]["minusBinary"][c]["difference"],
               "interval95":result["scenarios"][s]["0.1"]["minusBinary"][c]["interval95"],
               "supported":result["scenarios"][s]["0.1"]["minusBinary"][c]["interval95"][0]>0} for h,(s,c) in HYPOTHESES.items()}
def load_later(later_zip):
    audit=verify_later(later_zip);require(audit["scheduledRows"]==52472 and audit["promotionAllowed"] is False,"later archive admission")
    with zipfile.ZipFile(later_zip) as z:later=json.loads(z.read("report.json"))
    src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    ds=[];xs=[];states={}
    for month,prior in zip(TRANSFER_MONTHS,later["originalBtsReceipts"]):
        d,rec=source_month(month);v,states[month]=source_vectors(d[["date","origin","localMinute"]],idx,month)
        require(rec["sourceSha256"]==prior["sourceSha256"] and rec["privateCohortSha256"]==prior["privateCohortSha256"],"exact previously audited later source")
        ds.append(d);xs.append(v)
    d=pd.concat(ds,ignore_index=True);known=preflight_transfer(TRANSFER_MONTHS,d)
    require(states==later["originalSourceStatusByMonth"] and known==later["knownTargetSupport"] and len(d)==52472,"exact later roster")
    x=pd.concat([d[list(FIELDS)],pd.concat(xs,ignore_index=True)],axis=1)
    require(list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA) and x.index.equals(d.index),"later schema")
    return d,x
def run(original,later_zip,target,out):
    d,x=x9.load_all(original,target,out)
    r=x9.train(d,x,target,out)
    models={}
    for n in x9.KINDS:
        m=CatBoostClassifier() if n=="CAT_BINARY" else CatBoostRanker();m.load_model(str(out/(n+".cbm")));models[n]=m
    later_d,later_x=load_later(later_zip)
    result=score_later(models,later_d,later_x,target)
    report={"schema":"travnr-x13-later-period-v1","status":"LATER_PERIOD_HISTORICAL_ORDERING_TEST","target":target,"fitMonths":list(x9.FIT_MONTHS),"testMonths":list(TRANSFER_MONTHS),
        "nativeSha256":{f["candidate"]:f["sha256"] for f in r["fits"]},"hypothesesPreregistered":{k:list(v) for k,v in HYPOTHESES.items()},
        "primaryTarget":"material_60","verdicts":verdicts(result) if target=="material_60" else None,"previouslyUsedByOtherExperiments":True,
        "originalSourceClocksVerified":False,"customerReady":False,"promotionAllowed":False,**result}
    write(out/"report.json",report);print("X13_LATER",target,json.dumps(report["verdicts"]),flush=True)
    for s,v in result["scenarios"].items():print("X13_CAPTURE",target,s,v["0.1"]["caught"],{k:m["interval95"] for k,m in v["0.1"]["minusBinary"].items()},flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("original",type=Path);p.add_argument("later",type=Path);p.add_argument("target",choices=TARGETS);p.add_argument("out",type=Path);a=p.parse_args();run(a.original,a.later,a.target,a.out)
