#!/usr/bin/env python3
"""Frozen fold2 cancellation specialists: reproduce Sep-Oct then transfer Nov-Dec.
No model fitting, tuning, calibration, protected outcome or production release.
"""
import argparse,hashlib,json,tempfile,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from lightgbm import Booster
from pilot_e09_origin_missing_cancel_bank import (bank_features,encode,replay,require,TARGET,STATES,NEW,BASE,
    FIELDS,FAA,NET_FAA,source_month,source_vectors,verify,original_faa_index,mask,MONTHS,
    chronological_folds,support,original_match,audit_target_nesting,binary_labels,metrics,
    paired_day_ci,evaluate_all_scheduled_review_budget,write,probability_vector)
from pilot_e05_novdec_frozen_transfer import TRANSFER_MONTHS,preflight_transfer,frozen_fold2_receipt,source_native
from audit_pilot_e05_2025_forward_archive import inspect_archive,SCHEMA
from audit_pilot_e05_novdec_frozen_archive import verify as verify_later
from audit_pilot_e06_forward_catboost_archive import root
from audit_pilot_e09_origin_missing_cancel_bank import audit as verify_specialists,check_features
from pilot_e06_forward_catboost_faa import mean_probability

def month_roles(d):
    m=d.date.str[:7]
    require(d.index.is_unique and d.identity.is_unique and d.split.eq("train").all() and
      set(m)==set(MONTHS+TRANSFER_MONTHS),"exact twelve distinct historical source months")
    a=m.le("2025-08").to_numpy();b=m.isin(("2025-09","2025-10")).to_numpy();c=m.isin(TRANSFER_MONTHS).to_numpy()
    require(np.all(a.astype(int)+b.astype(int)+c.astype(int)==1)
      and d.loc[a,"date"].max()<d.loc[b,"date"].min() and d.loc[b,"date"].max()<d.loc[c,"date"].min(),"ordered nonoverlap")
    return a,b,c

def predict_native(raw,rec,cat,frame,cats,td,name):
    require(hashlib.sha256(raw).hexdigest()==rec["modelSha256"] and rec["lastFitDate"]<="2025-08-31","original frozen native bytes and cutoff")
    if cat:
        p=Path(td)/(name+".cbm");p.write_bytes(raw);m=CatBoostClassifier();m.load_model(str(p))
    else:m=Booster(model_str=raw.decode("utf8"))
    q=encode(frame[rec["features"]],cat,cats)
    return probability_vector(m.predict_proba(q,thread_count=2)[:,1] if cat else m.predict(q,num_threads=2))

def score(d,pred):
    good=d[TARGET].notna().to_numpy();y=binary_labels(d.loc[good,TARGET].to_numpy())
    labels=[None if pd.isna(v) else int(v) for v in d[TARGET]]
    dates=d.date.to_numpy();ids=d.identity.to_numpy()
    return {"metrics":{k:metrics(y,p[good]) for k,p in pred.items()},
       "pairedMinusDropout":{k:paired_day_ci(dates[good],y,pred[BASE][good],p[good]) for k,p in pred.items() if k!=BASE},
       "capacity":evaluate_all_scheduled_review_budget(dates,ids,labels,pred)}

def match(actual,old,names,capkey="capacity"):
    for k,j in names.items():replay(old["metrics"][j],actual["metrics"][k])
    for b,c in actual["capacity"]["capacities"].items():
        prior=old[capkey]["capacities"][b]
        require(all(c[k]==prior[k] for k in ("scheduledFlights","reviewSlots","knownPositiveEvents","unknownOutcomes","dailyDates")),"original workload")
        for k,j in names.items():require(c["models"][k]==prior["models"][j],"original capture replay")

def run(lgb,cat,special,later,ensemble,out):
    require(verify_specialists(special,lgb,cat)["actualNativeFits"]==6 and verify_later(later)["scheduledRows"]==52472,"independent archive admission")
    out.mkdir()
    with zipfile.ZipFile(lgb) as lz,zipfile.ZipFile(cat) as cz,zipfile.ZipFile(special) as sz,zipfile.ZipFile(later) as nz,zipfile.ZipFile(ensemble) as ez:
        lp,l=root(lz,SCHEMA);cp,c=root(cz,"travnr-e06-2025-forward-catboost-v1");sp,s=root(sz,"travnr-e09-origin-missing-cancel-bank-v1")
        old=json.loads(lz.read(lp+"bts-receipts.json"))["records"];late=json.loads(nz.read("report.json"));ens=json.loads(ez.read("report.json"))
        require(ens["status"]=="HISTORICAL_FROZEN_ALGORITHM_TRANSFER_NO_NEW_FITS" and ens["scheduledRows"]==52472 and ens["actualNewModelFitCount"]==0 and ens["promotionAllowed"] is False,"original equal mean report")
        frozen=frozen_fold2_receipt(inspect_archive(lgb),l)
        src=verify();idx,_=original_faa_index(pd.read_parquet(src["events"]["path"]),pd.read_parquet(src["plans"]["path"]))
        ds=[];xs=[];rr=[];states={};later_rr=[]
        for month in MONTHS+TRANSFER_MONTHS:
            d,r=source_month(month);x,states[month]=source_vectors(d[["date","origin","localMinute"]],idx,month)
            ds.append(d);xs.append(x);rr.append(r)
            if month in TRANSFER_MONTHS:
                later_rr.append({"month":month,"sourceSha256":r["sourceSha256"],"privateCohortSha256":r["privateCohortSha256"],
                    "selectedSixHubSchedules":r["selectedSixHubSchedules"],"sourcePopulationIsSampled":r["populationIntegrity"]["sixHubEligibleCensusEstablished"] is False,
                    "sourceSelectionUsesLabels":r["sourceSelectionUsesLabels"]})
            print("E09_FROZEN_SOURCE_MONTH",month,len(d),flush=True)
        d=pd.concat(ds,ignore_index=True);audit_target_nesting(d);x=pd.concat([d[list(FIELDS)],pd.concat(xs,ignore_index=True)],axis=1)
        fit,rep,ev=month_roles(d);earlier=fit|rep;ed=d.loc[earlier].copy();ex=x.loc[earlier].copy()
        original_match(ed,rr[:10],{k:states[k] for k in MONTHS},support(ed,ex,chronological_folds(ed)),l,old)
        known=preflight_transfer(TRANSFER_MONTHS,d.loc[ev])
        require(later_rr==late["originalBtsReceipts"]==ens["originalBtsReceipts"] and
           {k:states[k] for k in TRANSFER_MONTHS}==late["originalSourceStatusByMonth"]==ens["originalSourceStatusByMonth"] and
           known==late["knownTargetSupport"]==ens["knownTargetSupport"] and int(ev.sum())==52472,"original later roster")
        tr=fit&d[TARGET].notna().to_numpy();y=binary_labels(d.loc[tr,TARGET].to_numpy())
        cats={k:sorted(d.loc[tr,k].unique().tolist()) for k in FIELDS}
        prior=s["folds"]["2"];peer=next(v for v in frozen[TARGET]["fits"] if v["candidate"]=="PEER_SPECIALIST")
        require(cats==peer["trainCategories"] and all(v["fitRows"]==len(y) and v["fitEvents"]==int(y.sum()) and v["bankFitScheduleRows"]==int(fit.sum()) for v in prior["nativeFits"]),"original category and fit roster")
        bank=bank_features(d,fit,rep|ev)
        frames={k:pd.concat([mask(x,k),bank],axis=1).loc[rep|ev] for k in STATES}
        # Reconstruct exact earlier-only schedule counts. Replay both source masks
        # against saved Sep-Oct metrics before admitting the transfer result.
        weights={};pred={k:{} for k in STATES};hashes={}
        for name,mode in ((BASE,"DROPOUT_FULL"),("ORIGINAL_LGBM_PEER","PEER_SPECIALIST"),("ORIGINAL_LGBM_STATIC","STATIC")):
            raw,rec=source_native(lz,frozen,TARGET,mode,lp);weights[name]=(raw,rec,False,rec["trainCategories"])
        cr=next(v for v in c["targetsByFold"]["fold2"][TARGET]["fits"] if v["candidate"]=="DROPOUT_FULL")
        weights["ORIGINAL_CATBOOST_DROPOUT"]=(cz.read(cp+"fold2/"+TARGET+"/DROPOUT_FULL.cbm"),cr,True,cats)
        for rec in prior["nativeFits"]:
            name=rec["candidate"];check_features(rec["features"],peer["features"],name)
            weights[name]=(sz.read(sp+"fold2/"+rec["artifact"]),rec,name.startswith("CATBOOST"),cats)
        require(len(weights)==7,"seven frozen native weights")
        with tempfile.TemporaryDirectory() as td:
            for name,(raw,rec,catmodel,cc) in weights.items():
                hashes[name]=hashlib.sha256(raw).hexdigest()
                for state,frame in frames.items():
                    pred[state][name]=predict_native(raw,rec,catmodel,frame,cc,td,name)
        result={}
        for state,v in pred.items():
            v["FIXED_DROPOUT_MEAN"]=mean_probability(v[BASE],v["ORIGINAL_CATBOOST_DROPOUT"])
            v["ORIGINAL_SOURCE_COMPATIBLE"]=v["ORIGINAL_LGBM_PEER" if state=="ORIGIN_UNAVAILABLE" else "ORIGINAL_LGBM_STATIC"]
            oldscore=score(d.loc[rep],{k:p[:int(rep.sum())] for k,p in v.items()})
            match(oldscore,prior["scenarios"][state],{k:k for k in (BASE,"ORIGINAL_LGBM_PEER","ORIGINAL_CATBOOST_DROPOUT",*NEW)})
            newscore=score(d.loc[ev],{k:p[int(rep.sum()):] for k,p in v.items()})
            match(newscore,late["targets"][TARGET][state],{BASE:"STANDARD_DROPOUT","ORIGINAL_SOURCE_COMPATIBLE":"FIXED_SOURCE_COMPATIBLE"},"allScheduledCapacity")
            match(newscore,ens["targets"][TARGET][state],{BASE:BASE,"ORIGINAL_CATBOOST_DROPOUT":"CATBOOST_DROPOUT","FIXED_DROPOUT_MEAN":"FIXED_DROPOUT_MEAN"},"allScheduledCapacity")
            result[state]=newscore
        report={"schema":"travnr-e09-novdec-frozen-cancel-bank-v1","status":"FROZEN_CANCEL_BANK_TRANSFER_NO_NEW_FITS",
          "sourceMonths":list(TRANSFER_MONTHS),"replayMonths":["2025-09","2025-10"],"bankFitMonths":list(MONTHS[:8]),
          "originalBtsReceipts":later_rr,"originalSourceStatusByMonth":{k:states[k] for k in TRANSFER_MONTHS},"knownTargetSupport":known,
          "scheduledRows":int(ev.sum()),"replayRows":int(rep.sum()),"bankFitScheduledRows":int(fit.sum()),"nativeWeightsRead":7,
          "nativeSha256":hashes,"originalSpecialistReplayPassed":True,"actualNewModelFitCount":0,"bankUsesValidationSchedulesOrLabels":False,
          "globallySealedHoldout":False,"originalSourceClocksVerified":False,"sourceMasksAreHypothetical":True,"protectedMonthsOpened":False,
          "any2026Opened":False,"calibrationPerformed":False,"selectionPerformed":False,"promotionAllowed":False,"customerReady":False,"scenarios":result}
        write(out/"report.json",report)
        print("E09_FROZEN_CANCEL_BANK_RESULT",json.dumps({s:{"brier":{k:m["brier"] for k,m in q["metrics"].items()},
           "ece":{k:m["ece"] for k,m in q["metrics"].items()},"capture10":{k:v["caughtKnownEvents"] for k,v in q["capacity"]["capacities"]["0.1"]["models"].items()}} for s,q in result.items()},allow_nan=False),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("lgb","cat","special","later","ensemble","out"):p.add_argument(k,type=Path)
    a=p.parse_args();run(a.lgb,a.cat,a.special,a.later,a.ensemble,a.out)
