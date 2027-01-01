#!/usr/bin/env python3
"""Experiment bank X18-X21 on the shared matrix. Reference in every group: CatBoost on JOINT (schedule+FAA+METAR),
fit Jan-Apr, Platt-style monotone map on May-Jun; test Jul-Aug and Sep-Dec.

PREREGISTERED: a candidate "beats the reference" only if the paired day-block 95% Brier interval (candidate minus
reference) is wholly below zero in BOTH test periods for BOTH targets. Many comparisons: everything else is
exploratory. Exposed historical research; no promotion.
  families (X18): LightGBM, HistGradientBoosting, ExtraTrees, logistic, small neural net, CatBoost+LightGBM mean
  tuning   (X19): CatBoost/LightGBM settings and class weights; chosen on April after a Jan-Mar fit
  features (X20): +airport traffic, +past disruption rates (7-day and 75-day availability lag), +all
  calib    (X21): Platt vs isotonic vs beta calibration, and reference error slices"""
import argparse,json,time
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from lightgbm import LGBMClassifier
from sklearn.ensemble import ExtraTreesClassifier,HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.isotonic import IsotonicRegression
from sklearn.preprocessing import OneHotEncoder,OrdinalEncoder,StandardScaler
from scipy import sparse
from pilot_e04_full_year_rich import FIELDS,TARGETS
from pilot_bts_scale_learning_curve import PARAMS,write
from pilot_e06_forward_catboost_faa import CAT_PARAMS
from compare_family_catboost import binary_labels,metrics,paired_day_ci
from download_bts import sha_file
from pilot_x6_daily_ranking import fit_monotone,apply_map,require
from pilot_x11_capture_uncertainty import day_index,daily_caught,block_interval
FIT=("2025-01","2025-02","2025-03","2025-04");CAL=("2025-05","2025-06");TEST=("2025-07","2025-08");LATER=("2025-09","2025-10","2025-11","2025-12")
GROUPS=("families","tuning","features","calibration")
def logit_p(p):
    q=np.clip(np.asarray(p,dtype=float),1e-7,1-1e-7);return np.log(q/(1-q))
class Ctx:
    def __init__(self,m,groups,target):
        self.m=m;self.groups=groups;self.target=target;mo=m.date.str[:7];self.month=mo;known=m[target].notna().to_numpy()
        self.fit=mo.isin(FIT).to_numpy()&known;self.cal=mo.isin(CAL).to_numpy()&known
        self.periods={"TEST":mo.isin(TEST).to_numpy(),"LATER":mo.isin(LATER).to_numpy()}
        self.joint=groups["STATIC"]+groups["FAA"]+groups["WEATHER"]
        for rows in (self.fit,self.cal):
            y=m.loc[rows,target];require(min(int((y==1).sum()),int((y==0).sum()))>=100,"class support")
    def y(self,rows):return binary_labels(self.m.loc[rows,self.target].to_numpy())
def frame(m,cols,cats=None):
    q=m[cols].copy()
    for k in FIELDS:
        if k in q:q[k]=pd.Categorical(q[k].astype(str),categories=cats[k]) if cats is not None else q[k].astype(str)
    return q
def fit_cat(c,cols,rows,weight=1.,**over):
    m=CatBoostClassifier(**dict(CAT_PARAMS,**over),scale_pos_weight=weight);m.fit(frame(c.m.loc[rows],cols),c.y(rows),cat_features=[k for k in FIELDS if k in cols])
    return lambda r:m.predict_proba(frame(c.m.loc[r],cols),thread_count=2)[:,1]
def fit_lgb(c,cols,rows,weight=1.,**over):
    cats={k:sorted(c.m.loc[rows,k].astype(str).unique()) for k in FIELDS}
    m=LGBMClassifier(**dict(PARAMS,**over),scale_pos_weight=weight);m.fit(frame(c.m.loc[rows],cols,cats),c.y(rows),categorical_feature=list(FIELDS))
    return lambda r:m.predict_proba(frame(c.m.loc[r],cols,cats))[:,1]
def fit_numeric(c,cols,rows,kind):
    """Sklearn families. Imputation, scaling and encoders are learned on fit rows only."""
    num=[k for k in cols if k not in FIELDS];X=c.m.loc[rows,num].astype(float);med=X.median().fillna(0.);miss=X.isna().mean()>0
    flags=[k for k in num if miss[k]]
    scaler=StandardScaler().fit(X.fillna(med));cats=c.m.loc[rows,list(FIELDS)].astype(str)
    onehot=kind in("LOGISTIC","MLP")
    enc=(OneHotEncoder(handle_unknown="ignore",min_frequency=20) if onehot else OrdinalEncoder(handle_unknown="use_encoded_value",unknown_value=-1)).fit(cats)
    def transform(r):
        x=c.m.loc[r,num].astype(float);k=enc.transform(c.m.loc[r,list(FIELDS)].astype(str))
        if onehot:return sparse.hstack([sparse.csr_matrix(scaler.transform(x.fillna(med))),sparse.csr_matrix(x[flags].isna().to_numpy(dtype=float)),k]).tocsr()
        return np.column_stack([x.to_numpy() if kind=="HISTGB" else x.fillna(-9999.).to_numpy(),k])
    model={"LOGISTIC":lambda:LogisticRegression(C=.3,max_iter=400),
           "MLP":lambda:MLPClassifier(hidden_layer_sizes=(48,24),alpha=1e-2,batch_size=512,max_iter=25,early_stopping=False,random_state=20261231),
           "EXTRATREES":lambda:ExtraTreesClassifier(n_estimators=200,min_samples_leaf=40,max_features=.5,n_jobs=2,random_state=20261231),
           "HISTGB":lambda:HistGradientBoostingClassifier(learning_rate=.035,max_iter=300,max_leaf_nodes=31,min_samples_leaf=60,l2_regularization=6,early_stopping=False,random_state=20261231)}[kind]()
    model.fit(transform(rows),c.y(rows))
    return lambda r:model.predict_proba(transform(r))[:,1]
def platt(c,score):
    mp=fit_monotone(logit_p(score(c.cal)),c.y(c.cal),c.m.loc[c.cal,"date"].to_numpy())
    return {p:apply_map(logit_p(score(r)),mp) for p,r in c.periods.items()}
def beta_map(pc,y,pv):
    """Beta calibration: logistic regression on log p and -log(1-p) with non-negative slopes (refit if one is negative)."""
    z=lambda p:np.column_stack([np.log(np.clip(p,1e-7,1-1e-7)),-np.log(np.clip(1-p,1e-7,1))])
    X=z(pc);keep=[0,1]
    for _ in range(2):
        lr=LogisticRegression(C=1e6,max_iter=1000).fit(X[:,keep],y)
        if (lr.coef_[0]>=0).all():return lr.predict_proba(z(pv)[:,keep])[:,1]
        keep=[k for k,v in zip(keep,lr.coef_[0]) if v>=0]
        if not keep:break
    return np.full(len(pv),float(np.mean(y)))
def timed(log,name,fn):
    t=time.perf_counter();out=fn();log[name]=round(time.perf_counter()-t,1);print("BANK_FIT",name,log[name],flush=True);return out
def families(c,log):
    cands={}
    scores={"LGBM":timed(log,"LGBM",lambda:fit_lgb(c,c.joint,c.fit))}
    for kind in ("HISTGB","EXTRATREES","LOGISTIC","MLP"):scores[kind]=timed(log,kind,lambda k=kind:fit_numeric(c,c.joint,c.fit,k))
    for n,s in scores.items():cands[n]=platt(c,s)
    return cands,{}
def tuning(c,log):
    m3=c.month.isin(FIT[:3]).to_numpy()&c.fit;apr=c.month.eq(FIT[3]).to_numpy()&c.fit
    cat_grid={"CAT_D4":dict(depth=4),"CAT_D8":dict(depth=8),"CAT_LR070":dict(learning_rate=.07),"CAT_I900":dict(iterations=900),"CAT_L2_30":dict(l2_leaf_reg=30),"CAT_RSM06":dict(rsm=.6)}
    lgb_grid={"LGB_BASE":{},"LGB_L15":dict(num_leaves=15),"LGB_L63":dict(num_leaves=63),"LGB_MIN300":dict(min_child_samples=300),"LGB_I900":dict(n_estimators=900,learning_rate=.015),"LGB_FF06":dict(colsample_bytree=.6)}
    april={};spec={}
    for n,o in list(cat_grid.items())+[("CAT_BASE",{})]:spec[n]=(fit_cat,1.,o)
    for n,o in lgb_grid.items():spec[n]=(fit_lgb,1.,o)
    for w in (3.,10.):spec[f"CAT_W{int(w)}"]=(fit_cat,w,{});spec[f"LGB_W{int(w)}"]=(fit_lgb,w,{})
    for n,(fn,w,o) in spec.items():
        s=timed(log,"SELECT_"+n,lambda:fn(c,c.joint,m3,w,**o))
        # April ranking by log loss after a May-Jun map, so class-weighted variants are compared as probabilities.
        mp=fit_monotone(logit_p(s(c.cal)),c.y(c.cal),c.m.loc[c.cal,"date"].to_numpy());p=apply_map(logit_p(s(apr)),mp)
        april[n]=float(np.mean((p-c.y(apr))**2))
    best=min(sorted(april),key=april.get);fn,w,o=spec[best]
    s=timed(log,"REFIT_"+best,lambda:fn(c,c.joint,c.fit,w,**o))
    return {"APRIL_CHOSEN":platt(c,s)},{"aprilBrier":april,"chosen":best,"aprilMapUsesMayJune":True}
def features(c,log):
    g=c.groups;sets={"NET":c.joint+g["NET"],"HIST7":c.joint+g["HIST7"],"HIST75":c.joint+g["HIST75"],"NET_HIST7":c.joint+g["NET"]+g["HIST7"],"NET_HIST75":c.joint+g["NET"]+g["HIST75"]}
    cands={}
    for n,cols in sets.items():
        cands["CAT_"+n]=platt(c,timed(log,"CAT_"+n,lambda:fit_cat(c,cols,c.fit)))
        cands["LGB_"+n]=platt(c,timed(log,"LGB_"+n,lambda:fit_lgb(c,cols,c.fit)))
    return cands,{"historyNote":"fit months have little history, especially at the 75-day lag"}
def slices(c,p,period):
    sub=c.m.loc[c.periods[period]];good=sub[c.target].notna().to_numpy();y=sub.loc[good,c.target].to_numpy(dtype=float);q=p[good];s=sub.loc[good]
    keys={"origin":s.origin.astype(str),"carrier":s.carrier.astype(str),"month":s.date.str[:7],"hour":s.hour.astype(str),
          "lowVisibility":(s.wx_vsby<3).astype(str).where(s.wx_vsby.notna(),"unknown"),"strongWind":(s.wx_sknt>=20).astype(str).where(s.wx_sknt.notna(),"unknown"),
          "faaNotice":s.retained_origin_notices24.notna().astype(str)}
    out={}
    for name,k in keys.items():
        k=np.asarray(k,dtype=str);out[name]={}
        for v in sorted(set(k.tolist())):
            m=k==v;n=int(m.sum());e=int(y[m].sum())
            out[name][v]={"rows":n,"events":e,"eventRate":e/n,"meanPrediction":float(q[m].mean()),"brier":float(np.mean((q[m]-y[m])**2)),"supported":bool(min(e,n-e)>=20)}
    return out
def calibration(c,log,ref_score,ref):
    y=c.y(c.cal);pc=ref_score(c.cal);cands={"ISOTONIC":{},"BETA":{},"RAW":{}}
    iso=IsotonicRegression(out_of_bounds="clip",y_min=0,y_max=1).fit(pc,y)
    for p,r in c.periods.items():
        pv=ref_score(r);cands["ISOTONIC"][p]=iso.predict(pv);cands["BETA"][p]=beta_map(pc,y,pv);cands["RAW"][p]=pv
    return cands,{"referenceSlices":{p:slices(c,ref[p],p) for p in c.periods}}
def evaluate(c,cands,ref):
    out={}
    for p,rows in c.periods.items():
        sub=c.m.loc[rows];good=sub[c.target].notna().to_numpy();ye=binary_labels(sub.loc[good,c.target].to_numpy())
        labels=[None if pd.isna(v) else int(v) for v in sub[c.target]];dates=sub.date.to_numpy(dtype=str);ids=sub.identity.to_numpy(dtype=str);days=day_index(dates)
        base=daily_caught(ref[p],days,ids,labels,.1);res={"events":int(ye.sum()),"knownRows":int(good.sum()),"scheduledRows":int(rows.sum()),
            "reference":{**metrics(ye,ref[p][good]),"caught10":int(base.sum())},"candidates":{}}
        for n,v in cands.items():
            q=np.clip(v[p],0.,1.);k=daily_caught(q,days,ids,labels,.1)
            res["candidates"][n]={**metrics(ye,q[good]),"caught10":int(k.sum()),"brierMinusReference":paired_day_ci(dates[good],ye,ref[p][good],q[good]),"caught10MinusReference":block_interval(k-base)}
        out[p]=res
    return out
def run_group(m,groups,target,group,out):
    require(group in GROUPS and target in TARGETS,"group/target")
    c=Ctx(m,groups,target);log={}
    ref_score=timed(log,"REFERENCE",lambda:fit_cat(c,c.joint,c.fit));ref=platt(c,ref_score)
    if group=="calibration":cands,extra=calibration(c,log,ref_score,ref)
    else:cands,extra={"families":families,"tuning":tuning,"features":features}[group](c,log)
    if group=="families":
        cands["MEAN_CAT_LGBM"]={p:(ref[p]+cands["LGBM"][p])/2 for p in c.periods}
    res=evaluate(c,cands,ref)
    beats={n:bool(all(res[p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in res)) for n in cands}
    report={"schema":"travnr-bank-v1","group":group,"target":target,"fitMonths":list(FIT),"calibrationMonths":list(CAL),"testMonths":list(TEST),"laterMonths":list(LATER),
        "periods":res,"beatsReferenceBothPeriods":beats,"fitSeconds":log,"customerReady":False,"promotionAllowed":False,**extra}
    write(out/"report.json",report);print("BANK_RESULT",group,target,json.dumps(beats),flush=True)
    return report
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("group",choices=GROUPS);a.add_argument("target",choices=TARGETS);a.add_argument("out",type=Path);x=a.parse_args()
    man=json.loads((x.matrix/"manifest.json").read_text());require(sha_file(x.matrix/"matrix.parquet")==man["sha256"],"matrix bytes")
    x.out.mkdir();run_group(pd.read_parquet(x.matrix/"matrix.parquet"),man["groups"],x.target,x.group,x.out)
