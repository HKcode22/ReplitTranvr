#!/usr/bin/env python3
"""X10: small CatBoost depth/learning-rate grid selected on an EARLIER fold (April), E06 plan item.

Fit Jan-Mar; select by mean April Brier over the four FAA source regimes (raw probabilities, no calibration
labels involved); calibrate May-Jun; Jul-Aug exposed diagnostic. Default config is the incumbent comparator.
Preregistered: a grid config replaces the default only if April mean Brier is lower by >= 1% relative; otherwise default is kept.
Exposed research only; no promotion."""
import argparse,time
from pathlib import Path
import numpy as np,pandas as pd
from scipy.special import expit
from catboost import CatBoostClassifier
from pilot_e07_early_ensemble_calibration import MONTHS,CAL_MONTHS,MIN_CLASS
from pilot_e05_full_year_faa_robustness import (training_view,mask,FIELDS,TARGETS,SCENARIOS,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,write,sha_file)
from pilot_e06_forward_catboost_faa import CAT_PARAMS
from compare_family_catboost import probability_vector
from pilot_x6_daily_ranking import fit_monotone,apply_map,encoded,require
from pilot_x9_routed_ranker import roles9,load_all,FIT_MONTHS,SELECT_MONTH
def logit_p(p):
    q=np.clip(np.asarray(p,dtype=float),1e-9,1-1e-9);return np.log(q/(1-q))
GRID={"DEFAULT_D6_LR035":(6,.035,300),"D4_LR035":(4,.035,300),"D8_LR035":(8,.035,300),"D6_LR070":(6,.07,300),"D4_LR070":(4,.07,300),"D6_LR035_I600":(6,.035,600)}
MIN_REL_GAIN=.01
def choose(april_brier):
    """Pure preregistered rule. april_brier: name -> mean April Brier; default kept unless >=1% relative better."""
    require(set(april_brier)==set(GRID) and all(np.isfinite(v) and 0<v<1 for v in april_brier.values()),"complete finite April Brier")
    best=min(sorted(april_brier),key=lambda k:(april_brier[k],k));base=april_brier["DEFAULT_D6_LR035"]
    return best if best!="DEFAULT_D6_LR035" and april_brier[best]<=base*(1-MIN_REL_GAIN) else "DEFAULT_D6_LR035"
def train(d,x,target,out):
    tr,sel,ca,ev=roles9(d);known=d[target].notna().to_numpy();f=tr&known;s=sel&known;c=ca&known;e=ev&known
    yf=binary_labels(d.loc[f,target].to_numpy());ys=binary_labels(d.loc[s,target].to_numpy());yc=binary_labels(d.loc[c,target].to_numpy());ye=binary_labels(d.loc[e,target].to_numpy())
    require(all(min(int(v.sum()),len(v)-int(v.sum()))>=MIN_CLASS for v in (yf,ys,yc,ye)),"class support")
    cats={k:sorted(d.loc[f,k].unique().tolist()) for k in FIELDS}
    raw,census=training_view(x,d[["date","origin"]],f,"DROPOUT_FULL");cols=list(raw.columns)
    fit_frame=encoded(raw,True,cats).loc[f];models={};receipts=[]
    for name,(depth,lr,it) in GRID.items():
        p=dict(CAT_PARAMS,depth=depth,learning_rate=lr,iterations=it);m=CatBoostClassifier(**p);t=time.perf_counter()
        m.fit(fit_frame,yf,cat_features=list(FIELDS));sec=time.perf_counter()-t
        path=out/(name+".cbm");m.save_model(str(path));nat=CatBoostClassifier();nat.load_model(str(path));models[name]=nat
        receipts.append({"candidate":name,"depth":depth,"learningRate":lr,"iterations":it,"artifact":path.name,"sha256":sha_file(path),"fitRows":len(yf),"fitEvents":int(yf.sum()),"fitSeconds":sec,"lastFitDate":d.loc[f,"date"].max(),"trainOutageCensus":census,"maps":{}})
        print("ACTUAL_X10_NATIVE_FIT",target,name,len(yf),sec,flush=True)
    april={n:[] for n in GRID};preds={st:{} for st in SCENARIOS};maps={n:{} for n in GRID}
    for st in SCENARIOS:
        xs=mask(x,st)[cols];vs=encoded(xs.loc[sel],True,cats).loc[s[sel]];vc=encoded(xs.loc[ca],True,cats);ve=encoded(xs.loc[ev],True,cats)
        for n,m in models.items():
            ps=probability_vector(m.predict_proba(vs,thread_count=2)[:,1]);april[n].append(float(np.mean((ps-ys)**2)))
            rc=logit_p(m.predict_proba(vc,thread_count=2)[:,1]);re=logit_p(m.predict_proba(ve,thread_count=2)[:,1])
            mp=fit_monotone(rc[known[ca]],yc,d.loc[c,"date"].to_numpy());maps[n][st]=mp;preds[st][n]=apply_map(re,mp)
    mean_april={n:float(np.mean(v)) for n,v in april.items()};chosen=choose(mean_april)
    for r in receipts:r["maps"]=maps[r["candidate"]];r["meanAprilBrier"]=mean_april[r["candidate"]]
    good=known[ev];dates=d.loc[ev,"date"].to_numpy();ids=d.loc[ev,"identity"].to_numpy();labels=[None if pd.isna(z) else int(z) for z in d.loc[ev,target]]
    res={}
    for st,v in preds.items():
        res[st]={"metrics":{k:metrics(ye,p[good]) for k,p in v.items()},
          "pairedChosenMinusDefaultBrier":paired_day_ci(dates[good],ye,v["DEFAULT_D6_LR035"][good],v[chosen][good]),
          "allScheduledCapacity":evaluate_all_scheduled_review_budget(dates,ids,labels,v)}
    return {"target":target,"fits":receipts,"meanAprilBrier":mean_april,"chosen":chosen,"scenarios":res,"evaluationKnownRows":len(ye),"evaluationEvents":int(ye.sum())}
def run(original,target,out):
    d,x=load_all(original,target,out)
    result=train(d,x,target,out)
    report={"schema":"travnr-x10-catboost-grid-v1","status":"EXPOSED_HISTORICAL_HYPERPARAMETER_RESEARCH","actualNativeFits":len(result["fits"]),"actualCalibrationMaps":sum(len(v["maps"]) for v in result["fits"]),"baseFitMonths":list(FIT_MONTHS),"selectionMonth":SELECT_MONTH,"calibrationMonths":list(CAL_MONTHS),"evaluationMonths":list(MONTHS[6:]),"selectionRule":{"metric":"mean April Brier across four source regimes","minRelativeGain":MIN_REL_GAIN},"sourceMasksAreHypothetical":True,"originalSourceClocksVerified":False,"protectedMonthsOpened":False,"evaluationLabelsUsedForSelection":False,"customerReady":False,"promotionAllowed":False,**result}
    write(out/"report.json",report);print("X10_GRID_COMPLETE",result["chosen"],result["meanAprilBrier"],flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("target",choices=TARGETS);p.add_argument("out",type=Path);a=p.parse_args();run(a.archive,a.target,a.out)
