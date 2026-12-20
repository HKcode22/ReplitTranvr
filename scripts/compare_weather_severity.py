#!/usr/bin/env python3
"""Matched mean/quantile departure-delay regression, conditional on known operation.
Archived observation proxy only; no live claims. No protected outcomes.
"""
import argparse,hashlib,json,os,time,math
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from compare_family_catboost import FIELDS
from metar_history_study import SEASONAL_MONTHS,NETWORKS,WX,fetch,select_observation,local_schedule_utc

TAUS=(.1,.5,.9)
def require(ok,msg):
    if not ok:raise ValueError(msg)
def vector(x):
    a=np.asarray(x,dtype=float)
    require(a.ndim==1 and len(a)>0 and np.isfinite(a).all(),'Invalid numerical vector')
    return a
def point_metrics(y,p):
    y,p=vector(y),vector(p)
    require(y.shape==p.shape,'Unmatched point predictions')
    e=p-y
    return {'rows':len(y),'maeMinutes':float(np.mean(np.abs(e))),'rmseMinutes':float(np.sqrt(np.mean(e**2))),'meanSignedErrorMinutes':float(np.mean(e))}
def ordered_quantiles(raw,n):
    q=np.asarray(raw,dtype=float)
    require(q.shape==(n,3) and np.isfinite(q).all(),'Invalid quantile matrix')
    crossings=int(np.any(np.diff(q,axis=1)<0,axis=1).sum())
    return np.sort(q,axis=1),crossings
def interval_offset(cal_y,cal_q,alpha=.2):
    # Conservative nonnegative split-conformal score; only calibration outcomes.
    y=vector(cal_y);q,_=ordered_quantiles(cal_q,len(y))
    require(0<alpha<1 and len(y)>=100,'Insufficient interval calibration')
    scores=np.maximum.reduce([q[:,0]-y,y-q[:,2],np.zeros(len(y))])
    k=math.ceil((len(y)+1)*(1-alpha))
    require(k<=len(y),'Calibration order statistic unsupported')
    return float(np.partition(scores,k-1)[k-1])
def interval_metrics(y,lo,hi):
    y,lo,hi=vector(y),vector(lo),vector(hi)
    require(y.shape==lo.shape==hi.shape and np.all(lo<=hi),'Invalid interval')
    return {'coverage':float(np.mean((lo<=y)&(y<=hi))),'meanWidthMinutes':float(np.mean(hi-lo)),'rows':len(y)}
def quantile_metrics(y,raw,offset):
    y=vector(y);q,crossings=ordered_quantiles(raw,len(y))
    require(np.isfinite(offset) and offset>=0,'Invalid interval offset')
    return {'medianPoint':point_metrics(y,q[:,1]),'rawCrossingRows':crossings,
        'pinball':{str(t):float(np.mean(np.maximum(t*(y-q[:,i]),(t-1)*(y-q[:,i])))) for i,t in enumerate(TAUS)},
        'cumulativeCoverage':{str(t):float(np.mean(y<=q[:,i])) for i,t in enumerate(TAUS)},
        'uncalibratedInterval':interval_metrics(y,q[:,0],q[:,2]),
        'calibrationOnlyOffsetMinutes':offset,'calibratedInterval':interval_metrics(y,q[:,0]-offset,q[:,2]+offset)}
def paired_rmse(dates,y,control,candidate):
    # Descriptive grouped day bootstrap; no independent future claim.
    d=np.asarray(dates);y,p,q=vector(y),vector(control),vector(candidate)
    require(d.shape==y.shape==p.shape==q.shape,'Unmatched paired rows')
    blocks=np.array([[int((d==k).sum()),float(((p[d==k]-y[d==k])**2).sum()),float(((q[d==k]-y[d==k])**2).sum())] for k in np.unique(d)])
    require(len(blocks)>=7,'Too few days')
    rng=np.random.default_rng(20261219);draw=[]
    for _ in range(320):
        n,a,b=blocks[rng.integers(len(blocks),size=len(blocks))].sum(axis=0)
        draw.append(np.sqrt(b/n)-np.sqrt(a/n))
    return {'candidateMinusControlMinutes':point_metrics(y,q)['rmseMinutes']-point_metrics(y,p)['rmseMinutes'],'interval95':[float(x) for x in np.percentile(draw,[2.5,97.5])],'dateBlocks':len(blocks),'descriptiveOnly':True}
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser();p.add_argument('cohort',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir();start=time.perf_counter()
    m=json.loads((a.cohort/'manifest.json').read_text());csv=a.cohort/'flights.csv'
    require(m['status']=='RETROSPECTIVE_SEVERITY_RESEARCH_ONLY' and m['months']==SEASONAL_MONTHS and m['codeSha']==os.environ.get('GITHUB_SHA') and m['holdoutExported'] is False and m['receiptVerified'] is False and sha(csv)==m['exportSha256'],'Invalid cohort manifest')
    df=pd.read_csv(csv,dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
    require(list(df.columns)==['split','date','identity',*FIELDS,'cancellation','material_60','localMinute','delayMinutes'],'Unexpected cohort schema')
    require(not df.identity.duplicated().any() and df.identity.str.fullmatch('[0-9a-f]{64}').all(),'Invalid identities')
    roles={mo:('train' if mo.startswith('2025') else 'calibration' if mo<='2026-03' else 'comparison') for mo in SEASONAL_MONTHS}
    require(df.date.str.slice(0,7).map(roles).eq(df.split).all() and df.origin.isin(NETWORKS).all() and df.groupby('split').size().to_dict()==m['parts'],'Incorrect partition')
    require(df.localMinute.between(0,1439).all() and df.cancellation.astype(str).isin(['','0','1']).all(),'Invalid clock or cancellation')
    raw=df.delayMinutes.astype(str)
    y=pd.to_numeric(raw,errors='coerce')
    require((raw.eq('')|y.notna()).all() and y.dropna().between(-1440,2880).all(),'Invalid minutes')
    require((~y.notna()|df.cancellation.astype(str).eq('0')).all(),'Delay on canceled or unknown operation')
    masks={s:df.split.eq(s)&y.notna() for s in ('train','calibration','comparison')}
    yy={s:y[v].to_numpy(dtype=float) for s,v in masks.items()}
    require(all(len(v)>=100 for v in yy.values()),'Insufficient known operated rows')
    indexes={};sources=[]
    for mo in SEASONAL_MONTHS:
        for airport in NETWORKS:
            indexes[mo,airport],receipt=fetch(airport,mo);sources.append(receipt)
    values=[];coverage={}
    for r in df.itertuples(index=False):
        t=local_schedule_utc(r.date,f'{r.localMinute//60:02d}{r.localMinute%60:02d}',r.origin)
        v,status=select_observation(indexes[r.date[:7],r.origin],t) if t else (None,'INVALID_LOCAL_CLOCK')
        k=r.split+':'+status;coverage[k]=coverage.get(k,0)+1
        values.append([v.get(k) if v else None for k in [*WX,'age_minutes']])
    static=df[list(FIELDS)].copy();static['scheduled_local_minute']=df.localMinute
    weather=pd.DataFrame(values,columns=['wx_'+k for k in [*WX,'age_minutes']],dtype=float)
    x=pd.concat([static,weather],axis=1)
    ev=masks['comparison'];cal=masks['calibration'];ye=yy['comparison']
    dates=df.loc[ev,'date'].to_numpy()
    # Separate train-only mean for squared error, median/quantiles for pinball.
    mean=float(yy['train'].mean());qs=np.quantile(yy['train'],TAUS)
    qcal=np.tile(qs,(len(yy['calibration']),1));qdev=np.tile(qs,(len(ye),1))
    baseline_offset=interval_offset(yy['calibration'],qcal)
    pred={'constant':np.full(len(ye),mean)}
    report={'status':'RETROSPECTIVE_CONDITIONAL_DELAY_RESEARCH_ONLY','codeSha':os.environ.get('GITHUB_SHA'),'cohort':m,'weatherSources':sources,'weatherCoverage':coverage,
        'knownOperatedRows':{s:len(v) for s,v in yy.items()},'excludedRows':{s:int(df.split.eq(s).sum()-masks[s].sum()) for s in masks},
        'trainOnlyBaseline':{'meanPoint':point_metrics(ye,pred['constant']),'quantile':quantile_metrics(ye,qdev,baseline_offset)},
        'variants':{},'holdoutEvaluated':False,'customerReady':False,'promotionAllowed':False,'asOfQualified':False,
        'limitations':['Conditional on known operation; not cancellation or arrival risk','Weather archive proxy with assumed lag, not original receipt','Three origin airports, exposed development','Conformal interval assumes exchangeability; temporal drift means no future coverage guarantee']}
    for name,cols in [('static',list(static.columns)),('weather',list(x.columns))]:
        qdev=[];qcal=[];artifacts={}
        for role,loss in [('mean','RMSE'),('q10','Quantile:alpha=0.1'),('q50','Quantile:alpha=0.5'),('q90','Quantile:alpha=0.9')]:
            model=CatBoostRegressor(iterations=240,depth=6,learning_rate=.06,l2_leaf_reg=8,loss_function=loss,thread_count=2,random_seed=20261219,verbose=False,allow_writing_files=False)
            ts=time.perf_counter()
            model.fit(x.loc[masks['train'],cols],yy['train'],cat_features=list(FIELDS))
            elapsed=time.perf_counter()-ts
            path=a.out/(name+'-'+role+'.cbm');model.save_model(str(path))
            reload=CatBoostRegressor();reload.load_model(str(path))
            dev=vector(model.predict(x.loc[ev,cols]))
            require(np.allclose(dev,reload.predict(x.loc[ev,cols]),rtol=0,atol=1e-9),'Model reload parity failure')
            artifacts[role]={'file':path.name,'sha256':sha(path),'fitSeconds':elapsed,'loss':loss,'readbackVerified':True}
            if role=='mean':pred[name]=dev
            else:
                qdev.append(dev);qcal.append(vector(model.predict(x.loc[cal,cols])))
        calq=np.column_stack(qcal);devq=np.column_stack(qdev)
        offset=interval_offset(yy['calibration'],calq)
        report['variants'][name]={'columns':cols,'artifacts':artifacts,'meanPoint':point_metrics(ye,pred[name]),'quantile':quantile_metrics(ye,devq,offset)}
    report['pairedWeatherMinusStaticMeanRMSE']=paired_rmse(dates,ye,pred['static'],pred['weather'])
    report['pairedWeatherMinusConstantMeanRMSE']=paired_rmse(dates,ye,pred['constant'],pred['weather'])
    report['byMonth']={mo:{k:point_metrics(ye[mask],v[mask]) for k,v in pred.items()} for mo in sorted(set(d[:7] for d in dates)) if (mask:=np.asarray([d[:7]==mo for d in dates])).any()}
    report['elapsedSeconds']=time.perf_counter()-start
    (a.out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('WEATHER_SEVERITY_RESEARCH_COMPLETE_NO_PROMOTION',json.dumps(report),flush=True)
if __name__=='__main__':main()
