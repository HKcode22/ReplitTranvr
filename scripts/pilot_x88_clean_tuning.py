#!/usr/bin/env python3
"""X88: X19 repeated with a clean April-only choice (audit item A5).

X19 mapped April scores with May-June labels before choosing. Here each setting is fitted January-March, its map is
fitted on 1-15 April and it is chosen on 16-30 April. The chosen setting is refitted January-April and mapped May-June.
PREREGISTERED: it beats the reference only if the Brier interval is below zero in BOTH periods."""
import argparse,json
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
from pilot_x89_rolling_retrain import mapped
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import sha_file
def grid():
    spec={"CAT_BASE":(be.fit_cat,{})}
    for n,o in {"CAT_D4":dict(depth=4),"CAT_D8":dict(depth=8),"CAT_LR070":dict(learning_rate=.07),"CAT_I900":dict(iterations=900),"CAT_L2_30":dict(l2_leaf_reg=30),"CAT_RSM06":dict(rsm=.6)}.items():spec[n]=(be.fit_cat,o)
    for n,o in {"LGB_BASE":{},"LGB_L15":dict(num_leaves=15),"LGB_L63":dict(num_leaves=63),"LGB_MIN300":dict(min_child_samples=300),"LGB_I900":dict(n_estimators=900,learning_rate=.015),"LGB_FF06":dict(colsample_bytree=.6)}.items():spec[n]=(be.fit_lgb,o)
    return spec
def april_halves(c):
    day=c.m.date.str[8:10].astype(int).to_numpy();april=c.month.eq(be.FIT[3]).to_numpy()&c.fit
    return april&(day<=15),april&(day>15)
def study(m,groups,target,out,spec=None):
    c=be.Ctx(m,groups,target);log={};spec=spec or grid();early=c.month.isin(be.FIT[:3]).to_numpy()&c.fit;fit_map,choose=april_halves(c);score={}
    for n,(fn,o) in spec.items():
        s=be.timed(log,"SELECT_"+n,lambda:fn(c,c.joint,early,**o))
        score[n]=float(np.mean((mapped(s,c,fit_map)(choose)-c.y(choose))**2))
    best=min(sorted(score),key=score.get);fn,o=spec[best]
    ref=be.platt(c,be.timed(log,"REFERENCE",lambda:be.fit_cat(c,c.joint,c.fit)))
    res=be.evaluate(c,{"APRIL_ONLY_CHOSEN":be.platt(c,be.timed(log,"REFIT",lambda:fn(c,c.joint,c.fit,**o)))},ref)
    report={"schema":"travnr-x88-v1","target":target,"chosen":best,"aprilBrier":score,"usesLaterLabelsToChoose":False,"periods":res,
        "beats":bool(all(res[p]["candidates"]["APRIL_ONLY_CHOSEN"]["brierMinusReference"]["interval95"][1]<0 for p in res)),"promotionAllowed":False}
    write(out/f"report-{target}.json",report);print("X88_RESULT",target,best,report["beats"],flush=True)
    return report
def run(matrix,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X88_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir()
    for t in TARGETS:study(m,man["groups"],t,out)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.out)
