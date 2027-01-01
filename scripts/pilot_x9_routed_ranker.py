#!/usr/bin/env python3
"""X9: source-regime-routed CatBoost ranker with routing chosen on an EARLIER fold (April) only.

Fit Jan-Mar; routing selection fold April (labels used for the routing choice only, never for calibration
or evaluation); calibrate May-Jun; Jul-Aug exposed diagnostic. Preregistered rule, fixed before any run:
route a source regime to the ranker iff April 10%-capture(ranker) >= 1.10 * April 10%-capture(binary) and
April known events >= 100; otherwise binary. Two ranker seeds test routing stability. Exposed research only."""
import argparse,json,time,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from scipy.special import expit
from catboost import CatBoostClassifier,CatBoostRanker,Pool
from pilot_e07_early_ensemble_calibration import roles,MONTHS,CAL_MONTHS,MIN_CLASS
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,training_view,mask,FIELDS,FAA,NET_FAA,TARGETS,SCENARIOS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file)
from pilot_e06_forward_catboost_faa import CAT_PARAMS
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA
from audit_pilot_e06_forward_catboost_archive import root
from pilot_e04_full_year_rich import audit_target_nesting
from compare_family_catboost import probability_vector
from pilot_x6_daily_ranking import fit_monotone,apply_map,encoded,scores,DIGEST,require
FIT_MONTHS=("2025-01","2025-02","2025-03");SELECT_MONTH="2025-04";RATIO_NUM,RATIO_DEN=11,10;RATIO=RATIO_NUM/RATIO_DEN;MIN_SELECT_EVENTS=100;SEEDS=(20261227,20261228)
KINDS=("CAT_BINARY","CAT_RANK_S1","CAT_RANK_S2")
def route_decision(binary_capture,rank_capture,events):
    """Preregistered routing rule. Pure function of April counts."""
    for v in (binary_capture,rank_capture,events):require(isinstance(v,(int,np.integer)) and v>=0,"integer counts")
    return "RANK" if events>=MIN_SELECT_EVENTS and rank_capture>binary_capture and RATIO_DEN*rank_capture>=RATIO_NUM*binary_capture else "BINARY"  # integer arithmetic: no float edge at exactly 1.10x
def capture(dates,ids,labels,p,rate=.1):
    r=evaluate_all_scheduled_review_budget(dates,ids,labels,{"m":p},rates=(rate,))
    return int(r["capacities"][str(rate)]["models"]["m"]["caughtKnownEvents"])
def grouped(d,fit):
    v=d.loc[fit,["date","identity"]].sort_values(["date","identity"],kind="stable")
    require(len(v)>0 and v.date.str[:7].isin(FIT_MONTHS).all(),"fit dates January to March 2025 only")
    g=v.groupby("date",sort=False).size().to_numpy(dtype=int);require(g.sum()==len(v),"contiguous groups")
    return v.index,g,v.date.to_numpy()
def roles9(d):
    m=d.date.str[:7].to_numpy();require(set(m)==set(MONTHS),"exact eight months")
    tr=np.isin(m,FIT_MONTHS);sel=m==SELECT_MONTH;ca=np.isin(m,CAL_MONTHS);ev=np.isin(m,MONTHS[6:])
    require(np.all(tr.astype(int)+sel+ca.astype(int)+ev==1) and d.date[tr].max()<d.date[sel].min()<=d.date[sel].max()<d.date[ca].min() and d.date[ca].max()<d.date[ev].min(),"disjoint chronological roles")
    return tr,sel,ca,ev
def train(d,x,target,out):
    tr,sel,ca,ev=roles9(d);known=d[target].notna().to_numpy()
    f=tr&known;s=sel&known;c=ca&known;e=ev&known
    y=binary_labels(d.loc[f,target].to_numpy());ys_=binary_labels(d.loc[s,target].to_numpy());yc=binary_labels(d.loc[c,target].to_numpy());ye=binary_labels(d.loc[e,target].to_numpy())
    require(all(min(int(v.sum()),len(v)-int(v.sum()))>=MIN_CLASS for v in (y,ys_,yc,ye)),"class support")
    ix,groups,gid=grouped(d,f);yf=binary_labels(d.loc[ix,target].to_numpy())
    cats={k:sorted(d.loc[f,k].unique().tolist()) for k in FIELDS}
    raw,census=training_view(x,d[["date","origin"]],f,"DROPOUT_FULL");cols=list(raw.columns)
    frame=encoded(raw,True,cats).loc[ix];models={};receipts=[]
    for kind in KINDS:
        p=dict(CAT_PARAMS)
        if kind=="CAT_BINARY":m=CatBoostClassifier(**p)
        else:p.update(loss_function="YetiRank",random_seed=SEEDS[int(kind[-1])-1]);m=CatBoostRanker(**p)
        t=time.perf_counter()
        if kind=="CAT_BINARY":m.fit(frame,yf,cat_features=list(FIELDS))
        else:m.fit(Pool(frame,yf,group_id=gid,cat_features=list(FIELDS)))
        sec=time.perf_counter()-t;path=out/(kind+".cbm");m.save_model(str(path))
        nat=CatBoostClassifier() if kind=="CAT_BINARY" else CatBoostRanker();nat.load_model(str(path));models[kind]=(m,nat)
        receipts.append({"candidate":kind,"artifact":path.name,"sha256":sha_file(path),"fitRows":len(yf),"fitEvents":int(yf.sum()),"fitSeconds":sec,"firstFitDate":d.loc[ix,"date"].min(),"lastFitDate":d.loc[ix,"date"].max(),"features":cols,"trainOutageCensus":census,"nativeReloadParity":None,"maps":{}})
        print("ACTUAL_X9_NATIVE_FIT",target,kind,len(yf),sec,flush=True)
    slab=[None if pd.isna(z) else int(z) for z in d.loc[sel,target]]
    sdates=d.loc[sel,"date"].to_numpy();sids=d.loc[sel,"identity"].to_numpy()
    routing={};cal={};preds={st:{} for st in SCENARIOS}
    for st in SCENARIOS:
        xs=mask(x,st)[cols];cap={}
        views={"sel":encoded(xs.loc[sel],True,cats),"cal":encoded(xs.loc[ca],True,cats),"ev":encoded(xs.loc[ev],True,cats)}
        raws={}
        for kind,(m,nat) in models.items():
            ranker=kind!="CAT_BINARY"
            r={k:scores(nat,v,True,ranker) for k,v in views.items()}
            chk=scores(m,views["cal"],True,ranker);require(np.allclose(chk,r["cal"],rtol=0,atol=1e-9),"native raw score parity")
            raws[kind]=r
            # April selection capture uses a monotone logistic squash of raw scores: ordering identical to raw; labels never fit a map.
            z=r["sel"];cap[kind]=capture(sdates,sids,slab,probability_vector(expit((z-z.mean())/max(z.std(),1e-9))))
            mp=fit_monotone(r["cal"][known[ca]],yc,d.loc[c,"date"].to_numpy());cal.setdefault(kind,{})[st]=mp
            preds[st][kind]=apply_map(r["ev"],mp)
        ev_events=int(ys_.sum())
        routing[st]={"aprilBinaryCapture10":cap["CAT_BINARY"],"aprilRankCaptureS1":cap["CAT_RANK_S1"],"aprilRankCaptureS2":cap["CAT_RANK_S2"],"aprilKnownEvents":ev_events,
            "routeS1":route_decision(cap["CAT_BINARY"],cap["CAT_RANK_S1"],ev_events),"routeS2":route_decision(cap["CAT_BINARY"],cap["CAT_RANK_S2"],ev_events)}
        routing[st]["seedsAgree"]=routing[st]["routeS1"]==routing[st]["routeS2"]
        preds[st]["ROUTED_S1"]=preds[st]["CAT_RANK_S1"] if routing[st]["routeS1"]=="RANK" else preds[st]["CAT_BINARY"]
    for r in receipts:r["maps"]=cal[r["candidate"]];r["nativeReloadParity"]=True
    labels=[None if pd.isna(z) else int(z) for z in d.loc[ev,target]];dates=d.loc[ev,"date"].to_numpy();ids=d.loc[ev,"identity"].to_numpy();good=known[ev]
    res={}
    for st,v in preds.items():
        res[st]={"metrics":{k:metrics(ye,p[good]) for k,p in v.items()},
          "pairedRoutedMinusBinaryBrier":paired_day_ci(dates[good],ye,v["CAT_BINARY"][good],v["ROUTED_S1"][good]),
          "pairedRankMinusBinaryBrier":paired_day_ci(dates[good],ye,v["CAT_BINARY"][good],v["CAT_RANK_S1"][good]),
          "allScheduledCapacity":evaluate_all_scheduled_review_budget(dates,ids,labels,v)}
    return {"target":target,"fits":receipts,"routing":routing,"fitScheduledRows":int(tr.sum()),"selectionScheduledRows":int(sel.sum()),"calibrationScheduledRows":int(ca.sum()),"evaluationScheduledRows":int(ev.sum()),"evaluationKnownRows":len(ye),"evaluationEvents":int(ye.sum()),"scenarios":res}
def load_all(original,target,out):
    require(target in TARGETS and sha_file(original)==DIGEST and inspect_archive(original)["actualNativeFits"]==20,"pinned source admission")
    with zipfile.ZipFile(original) as z:
        p,r=root(z,SCHEMA);old=json.loads(z.read(p+"bts-receipts.json"))["records"]
    out.mkdir();src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
    ds=[];xs=[];rec_=[]
    for month,prior in zip(MONTHS,old):
        d,rec=source_month(month);v,st=source_vectors(d[["date","origin","localMinute"]],idx,month)
        require(all(rec[k]==prior[k] for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels")) and st==r["sourceStatusByMonth"][month],"exact original monthly source")
        ds.append(d);xs.append(v);rec_.append(rec);write(out/"bts-receipts.json",rec_)
    d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);x=pd.concat([d[list(FIELDS)],pd.concat(xs,ignore_index=True)],axis=1)
    require(x.index.equals(d.index) and list(x.columns)==list(FIELDS)+list(FAA)+list(NET_FAA),"exact feature alignment")
    return d,x
def run(original,target,out):
    d,x=load_all(original,target,out)
    result=train(d,x,target,out)
    report={"schema":"travnr-x9-routed-ranker-v1","status":"EXPOSED_HISTORICAL_ROUTED_RANKER_RESEARCH","actualNativeFits":len(result["fits"]),"actualCalibrationMaps":sum(len(v["maps"]) for v in result["fits"]),"baseFitMonths":list(FIT_MONTHS),"selectionMonth":SELECT_MONTH,"calibrationMonths":list(CAL_MONTHS),"evaluationMonths":list(MONTHS[6:]),"routingRule":{"ratio":RATIO,"minSelectionEvents":MIN_SELECT_EVENTS,"metric":"April all-scheduled capture at 10% review"},"sourceMasksAreHypothetical":True,"originalSourceClocksVerified":False,"protectedMonthsOpened":False,"evaluationLabelsUsedForRouting":False,"customerReady":False,"promotionAllowed":False,**result}
    write(out/"report.json",report)
    print("X9_ROUTED_RANK_COMPLETE",json.dumps({s:{"route":result["routing"][s]["routeS1"],"agree":result["routing"][s]["seedsAgree"],"capture10":{k:m["caughtKnownEvents"] for k,m in q["allScheduledCapacity"]["capacities"]["0.1"]["models"].items()}} for s,q in report["scenarios"].items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("target",choices=TARGETS);p.add_argument("out",type=Path);a=p.parse_args();run(a.archive,a.target,a.out)
