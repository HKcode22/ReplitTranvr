#!/usr/bin/env python3
"""Matched historical-reference x observed-weather factorial, never a live forecast."""
import argparse,hashlib,json,os,time
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from compare_family_catboost import FIELDS,metrics,calibrate,paired_day_ci
from metar_history_study import SEASONAL_MONTHS,NETWORKS,WX,fetch,select_observation,local_schedule_utc
from priority_calibration import fit_slope,apply_slope
from review_budget import evaluate_review_budget

REF_MONTHS=['2024-01','2024-02','2024-03']
HEAD='material_60'
GROUPS=[('carrier',),('route',),('origin',),('dest',),('carrier','route'),('origin','hour'),('carrier','month')]
def require(ok,msg):
    if not ok:raise ValueError(msg)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def read_reference(root):
    m=json.loads((root/'manifest.json').read_text())
    require(m['months']==REF_MONTHS and m['holdoutExported'] is False and m['referenceOnly'] is True and m['codeSha']==os.environ.get('GITHUB_SHA') and m['capPerMonth']==95238,'Invalid frozen reference manifest')
    require([s['month'] for s in m['sources']]==REF_MONTHS,'Unexpected reference sources')
    parts=[]
    for s in m['sources']:
        month=s['month'];path=root/('bts_'+month.replace('-','_')+'.csv')
        require(s['file']==path.name and sha(path)==s['exportSha256'],'Reference export SHA mismatch')
        f=pd.read_csv(path,dtype=str,keep_default_na=False)
        require(list(f.columns)==['split','date','identity',*FIELDS,'cancellation',HEAD],'Reference schema mismatch')
        require(len(f)==s['rows'] and len(f)<=95238 and f['split'].eq('history').all() and f.date.str.startswith(month+'-').all(),'Reference membership mismatch')
        require(f[HEAD].isin(['','0','1']).all() and f.identity.str.fullmatch('[0-9a-f]{64}').all(),'Invalid reference label/identity')
        f[HEAD]=pd.to_numeric(f[HEAD],errors='coerce')
        parts.append(f)
    ref=pd.concat(parts,ignore_index=True)
    require(not ref.identity.duplicated().any(),'Duplicate reference identity')
    return ref,m
def historical_features(ref,frame):
    require(ref.date.str.slice(0,7).isin(REF_MONTHS).all() and ref.split.eq('history').all(),'Reference date leakage')
    require(frame.date.str.slice(0,7).isin(SEASONAL_MONTHS).all() and not frame.split.eq('history').any(),'Target date leakage')
    require(ref[HEAD].dropna().isin([0,1]).all(),'Invalid reference labels')
    labeled=ref.loc[ref[HEAD].notna()]
    prior=float(labeled[HEAD].mean())
    require(0<prior<1,'Reference classes missing')
    # Only frozen reference labels; never access target outcomes.
    result=pd.DataFrame(index=frame.index)
    for group in GROUPS:
        cols=list(group);tag='_'.join(cols)
        stats=labeled.groupby(cols,sort=False)[HEAD].agg(['size','sum']).reset_index()
        joined=frame[cols].merge(stats,on=cols,how='left',sort=False,validate='many_to_one')
        n=joined['size'].fillna(0).to_numpy();pos=joined['sum'].fillna(0).to_numpy()
        result['hist_'+tag+'_log_n']=np.log1p(n).astype('float32')
        result['hist_'+tag+'_risk']=((pos+50*prior)/(n+50)).astype('float32')
    return result,prior
def main():
    p=argparse.ArgumentParser()
    p.add_argument('cohort',type=Path);p.add_argument('reference',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir();started=time.perf_counter()
    ref,reference=read_reference(a.reference)
    m=json.loads((a.cohort/'manifest.json').read_text())
    require(m['months']==SEASONAL_MONTHS and m['variant']=='seasonal_trends' and m['holdoutExported'] is False and m['receiptVerified'] is False and m['codeSha']==os.environ.get('GITHUB_SHA'),'Invalid seasonal manifest')
    df=pd.read_csv(a.cohort/'flights.csv',dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
    require(list(df.columns)==['split','date','identity',*FIELDS,'cancellation',HEAD,'localMinute'],'Wrong cohort schema')
    require(not df.identity.duplicated().any() and df.identity.str.fullmatch('[0-9a-f]{64}').all() and not set(df.identity)&set(ref.identity),'Identity overlap')
    roles={mo:('train' if mo.startswith('2025') else 'calibration' if mo<='2026-03' else 'comparison') for mo in SEASONAL_MONTHS}
    require(df.date.str.slice(0,7).map(roles).eq(df.split).all() and df.origin.isin(NETWORKS).all(),'Invalid cohort dates/airports')
    require(df.groupby('split').size().to_dict()==m['parts'] and df[HEAD].astype(str).isin(['','0','1']).all(),'Cohort counts/labels mismatch')
    require(df.localMinute.between(0,1439).all(),'Invalid schedule minute')
    df[HEAD]=pd.to_numeric(df[HEAD],errors='coerce')
    hist,prior=historical_features(ref,df);del ref
    indexes={};sources=[]
    for mo in SEASONAL_MONTHS:
        for airport in NETWORKS:
            indexes[mo,airport],receipt=fetch(airport,mo);sources.append(receipt)
    cols=[*WX,'age_minutes'];values=[];coverage={}
    for r in df.itertuples(index=False):
        t=local_schedule_utc(r.date,f'{r.localMinute//60:02d}{r.localMinute%60:02d}',r.origin)
        result,status=select_observation(indexes[r.date[:7],r.origin],t) if t else (None,'INVALID_LOCAL_CLOCK')
        key=r.split+':'+status;coverage[key]=coverage.get(key,0)+1
        values.append([result.get(k) if result else None for k in cols])
    wx=pd.DataFrame(values,columns=['wx_'+k for k in cols],dtype=float)
    static=df[list(FIELDS)].copy();static['scheduled_local_minute']=df.localMinute
    x=pd.concat([static,hist,wx],axis=1)
    masks={s:df.split.eq(s)&df[HEAD].notna() for s in ('train','calibration','comparison')}
    y={s:df.loc[v,HEAD].to_numpy(dtype=np.int8) for s,v in masks.items()}
    require(all(len(v)>=100 and len(np.unique(v))==2 for v in y.values()),'Insufficient known outcomes')
    ev=masks['comparison'];ye=y['comparison'];dates=df.loc[ev,'date'].to_numpy();ids=df.loc[ev,'identity'].to_numpy()
    predictions={'train_constant':np.full(len(ye),y['train'].mean()),'historical_rate':hist.loc[ev,'hist_carrier_route_risk'].to_numpy(dtype=float)}
    report={'status':'HISTORICAL_FACTORIAL_RESEARCH_ONLY','codeSha':os.environ.get('GITHUB_SHA'),'reference':reference,'cohort':m,'weatherSources':sources,'weatherCoverage':coverage,'referencePrior':prior,'knownRows':{s:len(v) for s,v in y.items()},'events':{s:int(v.sum()) for s,v in y.items()},'unknownRows':{s:int(df.split.eq(s).sum()-masks[s].sum()) for s in masks},'models':{},'holdoutEvaluated':False,'customerReady':False,'promotionAllowed':False,'asOfQualified':False,'limitations':['Earlier historical rates are retrospective, not independently receipt-qualified','IEM weather observation proxy, not forecast','Only three origins, exposed development','Fixed 2024 Jan-Mar reference; no April 2024 or July-Oct 2026']}
    groups={'static':list(static.columns),'history':list(static.columns)+list(hist.columns),'weather':list(static.columns)+list(wx.columns),'history_weather':list(x.columns)}
    for name,columns in groups.items():
        model=CatBoostClassifier(iterations=240,depth=6,learning_rate=.06,l2_leaf_reg=8,thread_count=2,random_seed=20261219,verbose=False,allow_writing_files=False)
        start=time.perf_counter()
        model.fit(x.loc[masks['train'],columns],y['train'],cat_features=list(FIELDS))
        fit=time.perf_counter()-start
        pc=model.predict_proba(x.loc[masks['calibration'],columns])[:,1]
        raw=model.predict_proba(x.loc[ev,columns])[:,1]
        pred,shift=calibrate(pc,y['calibration'],raw)
        slope=fit_slope(pc,y['calibration'])
        predictions[name]=pred
        path=a.out/(name+'.cbm');model.save_model(str(path))
        report['models'][name]={'raw':metrics(ye,raw),'interceptOnly':metrics(ye,pred),'slopeAndIntercept':metrics(ye,apply_slope(raw,slope)),'calibrationIntercept':shift,'slopeParameters':slope,'columns':columns,'modelSha256':sha(path),'fitSeconds':fit}
    report['baselines']={k:metrics(ye,predictions[k]) for k in ('train_constant','historical_rate')}
    report['paired']={f'{b}_minus_{a}':paired_day_ci(dates,ye,predictions[a],predictions[b]) for a,b in [('static','history'),('static','weather'),('weather','history_weather'),('history','history_weather'),('train_constant','history_weather')]}
    order=np.lexsort((ids,dates));report['dailyReview']=evaluate_review_budget(dates[order],ye[order],{k:v[order] for k,v in predictions.items()})
    report['byMonth']={mo:{k:metrics(ye[dates.astype(str).astype('U7')==mo],v[dates.astype(str).astype('U7')==mo]) for k,v in predictions.items()} for mo in sorted(set(d[:7] for d in dates))}
    report['elapsedSeconds']=time.perf_counter()-started
    (a.out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('HISTORY_WEATHER_FACTORIAL_COMPLETE_NO_PROMOTION',json.dumps(report),flush=True)
if __name__=='__main__':main()
