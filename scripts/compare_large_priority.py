#!/usr/bin/env python3
"""Two business-critical targets, 21 historical months, matched static vs frozen-history CatBoost.
No April 2024, no reserved Jul-Oct 2026, no prospective claim. Fit reference rates on 2024 Jan-Mar only.
"""
import argparse, hashlib, json, os
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from compare_family_catboost import metrics,calibrate,paired_day_ci,FIELDS
from review_budget import evaluate_review_budget

HEADS=('cancellation','material_60')
MONTHS=[f'2024-{m:02d}' for m in range(1,4)]+[f'2025-{m:02d}' for m in range(1,13)]+[f'2026-{m:02d}' for m in range(1,7)]
GROUPS=[('carrier',),('route',),('origin',),('dest',),('carrier','route'),('origin','hour'),('carrier','month')]
def require(ok,msg):
    if not ok: raise ValueError(msg)
def expected_role(month):
    return 'history' if month.startswith('2024') else 'train' if month.startswith('2025') else 'calibration' if month<='2026-03' else 'comparison'
def load(root):
    manifest=json.loads((root/'manifest.json').read_text())
    require(manifest['holdoutExported'] is False and manifest['months']==MONTHS,'Invalid month contract')
    require(manifest['codeSha']==os.environ.get('GITHUB_SHA'),'Source code SHA mismatch')
    require(manifest['capPerMonth']==95238,'Wrong sample cap')
    require([s['month'] for s in manifest['sources']]==MONTHS,'Unexpected source months')
    frames=[]
    for s in manifest['sources']:
        month=s['month'];name='bts_'+month.replace('-','_')+'.csv'
        require(s['filename']==name and s['role']==expected_role(month),'Wrong source name/role')
        f=pd.read_csv(root/name,dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
        require(list(f.columns)==['split','date','identity',*FIELDS,*HEADS],'Export contains unexpected columns')
        require(len(f)==s['sampledRows'] and len(f)<=95238,'Wrong month count')
        require(f['date'].str.startswith(month+'-').all() and f['split'].eq(s['role']).all(),'Date/role mismatch')
        require(f['identity'].str.fullmatch('[0-9a-f]{64}').all() and not f['identity'].duplicated().any(),'Invalid identities')
        for h in HEADS:
            require(f[h].astype(str).isin(['','0','1']).all(),'Unknown binary encoding')
            f[h]=pd.to_numeric(f[h],errors='coerce').astype('float32')
        frames.append(f)
    df=pd.concat(frames,ignore_index=True);del frames
    require(not df['identity'].duplicated().any(),'Duplicate sampled identities')
    require(df.groupby('split').size().to_dict()==manifest['parts'],'Partition counts disagree')
    return df,manifest

def rate_features(ref,frame,head):
    labeled=ref.loc[ref[head].notna()]
    prior=float(labeled[head].mean())
    require(0<prior<1,'Reference classes missing')
    result=frame[list(FIELDS)].copy()
    for group in GROUPS:
        cols=list(group);tag='_'.join(cols)
        stats=labeled.groupby(cols,sort=False)[head].agg(['size','sum']).reset_index()
        joined=frame[cols].merge(stats,on=cols,how='left',sort=False,validate='many_to_one')
        n=joined['size'].fillna(0).to_numpy()
        pos=joined['sum'].fillna(0).to_numpy()
        result['hist_'+tag+'_log_n']=np.log1p(n).astype('float32')
        result['hist_'+tag+'_risk']=((pos+50*prior)/(n+50)).astype('float32')
    return result,prior

def main():
    p=argparse.ArgumentParser();p.add_argument('cohort',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir()
    df,manifest=load(a.cohort)
    ref=df[df.split=='history'];frame=df[df.split!='history'].reset_index(drop=True)
    del df
    report={'status':'HISTORICAL_DEVELOPMENT_ONLY','source':manifest,'holdoutEvaluated':False,'customerReady':False,'promotionAllowed':False,'asOfQualified':False,'heads':{},'limitations':['Equal monthly sample cap, not population-proportional','Sampled identity dedup, not full population dedup','2024 Jan-Mar outcome aggregates frozen for later 2025-26 rows; no proof of actual publication receipts','2026 Apr-Jun exposed development, not independent test','No authentic dynamic weather or assigned aircraft features']}
    for head in HEADS:
        h,ref_prior=rate_features(ref,frame,head)
        masks={s:(frame.split==s)&frame[head].notna() for s in ('train','calibration','comparison')}
        ys={s:frame.loc[m,head].to_numpy(dtype=np.int8) for s,m in masks.items()}
        for s,y in ys.items():require(len(y)>100 and len(np.unique(y))==2,'Missing classes '+s)
        prior=float(ys['train'].mean());ye=ys['comparison'];me=masks['comparison']
        rates=h.loc[me,'hist_carrier_route_risk'].to_numpy(dtype=float)
        preds={'train_constant':np.full(len(ye),prior),'frozen_reference_rate':rates}
        result={'knownRows':{s:int(m.sum()) for s,m in masks.items()},'events':{s:int(y.sum()) for s,y in ys.items()},'referenceRows':int(ref[head].notna().sum()),'referencePrior':ref_prior,'variants':{}}
        for name,columns in [('static',list(FIELDS)),('frozen_history',list(h.columns))]:
            clf=CatBoostClassifier(iterations=300,depth=6,learning_rate=.06,l2_leaf_reg=8,loss_function='Logloss',thread_count=2,random_seed=20261219,verbose=False,allow_writing_files=False)
            clf.fit(h.loc[masks['train'],columns],ys['train'],cat_features=list(FIELDS))
            cal=clf.predict_proba(h.loc[masks['calibration'],columns])[:,1]
            pred=clf.predict_proba(h.loc[me,columns])[:,1]
            calibrated,shift=calibrate(cal,ys['calibration'],pred)
            preds[name]=calibrated
            path=a.out/f'{head}-{name}.cbm';clf.save_model(str(path))
            result['variants'][name]={'raw':metrics(ye,pred),'calibrated':metrics(ye,calibrated),'calibrationIntercept':shift,'featureColumns':columns,'modelSha256':hashlib.sha256(path.read_bytes()).hexdigest()}
            del clf
        dates=frame.loc[me,'date'].to_numpy();ids=frame.loc[me,'identity'].to_numpy()
        order=np.lexsort((ids,dates))
        result['baselines']={k:metrics(ye,preds[k]) for k in ['train_constant','frozen_reference_rate']}
        result['dailyReview']=evaluate_review_budget(dates[order],ye[order],{k:v[order] for k,v in preds.items()})
        result['historyMinusStaticBrier']=paired_day_ci(dates,ye,preds['static'],preds['frozen_history'])
        result['historyMinusConstantBrier']=paired_day_ci(dates,ye,preds['train_constant'],preds['frozen_history'])
        report['heads'][head]=result
        print(head,json.dumps(result),flush=True)
        del h,preds
    (a.out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('LARGE_PRIORITY_RESEARCH_COMPLETE_NO_PROMOTION',flush=True)
if __name__=='__main__':main()
