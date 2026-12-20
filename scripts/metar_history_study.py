#!/usr/bin/env python3
"""Pre-cutoff observed airport weather proxy, NOT a forecast/receipt-qualified model.
Compare identical material-disruption members, using original schedule-like clocks.
"""
import argparse, bisect, csv, hashlib, io, json, math, os
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request
from weather_archive_probe import local_schedule_utc,parse_utc,retrieve

MONTHS=['2025-01','2025-07','2026-01','2026-04']
NETWORKS={'STL':'MO_ASOS','ORD':'IL_ASOS','ATL':'GA_ASOS'}
WX={'tmpf':(-100,150),'dwpf':(-100,100),'sknt':(0,200),'vsby':(0,100),'gust':(0,250)}
BUFFER=timedelta(minutes=30)
MAX_AGE=timedelta(hours=3)
def numeric(x,bounds):
    try:
        v=float(x)
        return v if math.isfinite(v) and bounds[0]<=v<=bounds[1] else None
    except (ValueError,TypeError):return None
def parse_observations(data,station):
    reader=csv.DictReader(io.StringIO(data.decode('utf-8-sig')))
    if not {'station','valid',*WX}.issubset(reader.fieldnames or []):
        raise ValueError('Unexpected ASOS observation schema')
    obs={};invalid=0;conflict=set()
    for r in reader:
        t=parse_utc(r['valid'])
        if r['station'] not in (station,'K'+station) or t is None:
            invalid+=1;continue
        vals=tuple(numeric(r[k],b) for k,b in WX.items())
        if t in obs and obs[t]!=vals:
            conflict.add(t)
        elif t not in obs:obs[t]=vals
    for t in conflict:obs[t]=None
    if not obs:raise ValueError('No usable source timestamps for '+station)
    return (sorted(obs),obs),{'invalidStationOrTime':invalid,'ambiguousTimestamps':len(conflict),'timestamps':len(obs)}
def select_observation(index,scheduled):
    times,obs=index
    limit=scheduled-timedelta(hours=6)-BUFFER
    i=bisect.bisect_right(times,limit)-1
    if i<0:return None,'NO_PRE_CUTOFF_OBSERVATION'
    t=times[i]
    if limit-t>MAX_AGE:return None,'STALE_OBSERVATION'
    values=obs[t]
    if values is None:return None,'AMBIGUOUS_LATEST_OBSERVATION'
    if all(v is None for v in values):return None,'MISSING_LATEST_VALUES'
    return dict(zip(WX,values))|{'age_minutes':(limit-t).total_seconds()/60},'MATCHED_ARCHIVE_OBSERVATION_PROXY'
def fetch(station,month):
    first=date.fromisoformat(month+'-01');start=first-timedelta(days=1)
    end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=1)
    params=[('network',NETWORKS[station]),('station',station),*[('data',k) for k in WX],
        ('year1',start.year),('month1',start.month),('day1',start.day),
        ('year2',end.year),('month2',end.month),('day2',end.day),
        ('tz','Etc/UTC'),('format','onlycomma'),('latlon','no'),('elev','no'),
        ('missing','M'),('trace','T'),('direct','no'),('report_type','3'),('report_type','4')]
    url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+urlencode(params)
    data=retrieve(Request(url,headers={'User-Agent':'Travnr bounded historical research'}))
    index,stats=parse_observations(data,station)
    return index,dict(station=station,month=month,url=url,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),**stats)
def main():
    import numpy as np
    import pandas as pd
    from catboost import CatBoostClassifier
    from compare_family_catboost import FIELDS,metrics,calibrate,paired_day_ci
    from review_budget import evaluate_review_budget
    from collections import Counter
    p=argparse.ArgumentParser();p.add_argument('cohort',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir()
    manifest=json.loads((a.cohort/'manifest.json').read_text())
    if manifest['months']!=MONTHS or manifest['holdoutExported'] is not False or manifest['receiptVerified'] is not False or manifest['codeSha']!=os.environ.get('GITHUB_SHA'):
        raise ValueError('Wrong cohort manifest')
    expected=['split','date','identity',*FIELDS,'cancellation','material_60','localMinute']
    df=pd.read_csv(a.cohort/'flights.csv',dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
    if list(df.columns)!=expected or df.identity.duplicated().any() or not df.identity.str.fullmatch('[0-9a-f]{64}').all():
        raise ValueError('Invalid export or duplicate identity')
    if df.groupby('split').size().to_dict()!=manifest['parts']:raise ValueError('Partition mismatch')
    roles={'2025-01':'train','2025-07':'train','2026-01':'calibration','2026-04':'comparison'}
    if not df.date.str.slice(0,7).map(roles).eq(df.split).all() or not df.origin.isin(NETWORKS).all():
        raise ValueError('Protected or wrong source member')
    if not df.material_60.astype(str).isin(['','0','1']).all():raise ValueError('Invalid material label')
    df['material_60']=pd.to_numeric(df.material_60,errors='coerce')
    if not df.localMinute.between(0,1439).all():raise ValueError('Invalid schedule minute')
    indexes={};source=[]
    for month in MONTHS:
        for airport in NETWORKS:
            indexes[month,airport],receipt=fetch(airport,month);source.append(receipt)
    counts={s:Counter() for s in roles.values()}
    values=[];complete=[]
    columns=[*WX,'age_minutes']
    for r in df.itertuples(index=False):
        hhmm=f'{r.localMinute//60:02d}{r.localMinute%60:02d}'
        scheduled=local_schedule_utc(r.date,hhmm,r.origin)
        result,status=(select_observation(indexes[r.date[:7],r.origin],scheduled) if scheduled else (None,'INVALID_LOCAL_CLOCK'))
        counts[r.split][status]+=1
        complete.append(bool(result and all(result.get(k) is not None for k in ('tmpf','sknt','vsby'))))
        values.append([result.get(k) if result else None for k in columns])
    wx=pd.DataFrame(values,columns=['wx_'+k for k in columns],dtype=float)
    static=df[list(FIELDS)].copy();static['scheduled_local_minute']=df.localMinute
    features=pd.concat([static,wx],axis=1)
    labels=df.material_60
    masks={s:df.split.eq(s)&labels.notna() for s in ('train','calibration','comparison')}
    ys={s:labels[m].to_numpy(dtype=np.int8) for s,m in masks.items()}
    if any(len(y)<100 or len(np.unique(y))!=2 for y in ys.values()):raise ValueError('Insufficient known outcomes or classes')
    report={'status':'HISTORICAL_PRE_CUTOFF_OBSERVATION_PROXY_ONLY','source':source,'cohort':manifest,'coverage':{s:dict(c) for s,c in counts.items()},'knownRows':{s:len(y) for s,y in ys.items()},'receiptVerified':False,'holdoutEvaluated':False,'customerReady':False,'promotionAllowed':False,'comparison':{},'limits':['Observed weather before proxy cutoff, not actual weather at departure, not TAF','No independently verified original receipt or schedule version','Assume 30-minute publication lag, max age 3h before buffered cutoff','Three origin airports only; not global','No retrospective output approved for live decisions']}
    preds={};ev=masks['comparison'];ye=ys['comparison'];dates=df.loc[ev,'date'].to_numpy();ids=df.loc[ev,'identity'].to_numpy()
    preds['constant']=np.full(len(ye),ys['train'].mean())
    for name,cols in [('static',list(static.columns)),('weather_proxy',list(features.columns))]:
        model=CatBoostClassifier(iterations=240,depth=6,learning_rate=.06,l2_leaf_reg=8,thread_count=2,random_seed=20261219,verbose=False,allow_writing_files=False)
        model.fit(features.loc[masks['train'],cols],ys['train'],cat_features=list(FIELDS))
        pcal=model.predict_proba(features.loc[masks['calibration'],cols])[:,1]
        pdev=model.predict_proba(features.loc[ev,cols])[:,1]
        pred,shift=calibrate(pcal,ys['calibration'],pdev);preds[name]=pred
        path=a.out/(name+'.cbm');model.save_model(str(path))
        report['comparison'][name]={'metrics':metrics(ye,pred),'calibrationIntercept':shift,'modelSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'columns':cols}
    report['comparison']['constant']={'metrics':metrics(ye,preds['constant'])}
    report['pairedWeatherMinusStatic']=paired_day_ci(dates,ye,preds['static'],preds['weather_proxy'])
    subset=np.asarray(complete,dtype=bool)[ev.to_numpy()]
    report['completeWeatherSubset']={'rows':int(subset.sum()),'metrics':{k:metrics(ye[subset],v[subset]) for k,v in preds.items()} if subset.any() else None}
    order=np.lexsort((ids,dates))
    report['dailyReview']=evaluate_review_budget(dates[order],ye[order],{k:v[order] for k,v in preds.items()})
    (a.out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('WEATHER_PROXY_STUDY_COMPLETE_NO_PROMOTION',json.dumps(report),flush=True)
if __name__=='__main__':main()
