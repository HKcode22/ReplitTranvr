#!/usr/bin/env python3
"""Pre-cutoff observed airport weather proxy, NOT a forecast/receipt-qualified model.
Compare identical material-disruption members, using original schedule-like clocks.
"""
import argparse, bisect, csv, hashlib, io, json, math, os, time
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request
from weather_archive_probe import local_schedule_utc,parse_utc,retrieve

MONTHS=['2025-01','2025-07','2026-01','2026-04']
SEASONAL_MONTHS=['2025-01','2025-04','2025-07','2025-10','2026-01','2026-02','2026-03','2026-04','2026-05','2026-06']
TREND_COLUMNS=['obs_count','min_visibility','max_wind','max_gust','temp_change','visibility_change','wind_change','span_minutes']
NETWORKS={'STL':'MO_ASOS','ORD':'IL_ASOS','ATL':'GA_ASOS'}
WX={'tmpf':(-100,150),'dwpf':(-100,100),'sknt':(0,200),'vsby':(0,100),'gust':(0,250)}
BUFFER=timedelta(minutes=30)
MAX_AGE=timedelta(hours=3)
HORIZONS=(1440,360,120,90)
def proxy_cutoff(scheduled,horizon_minutes):
    if type(horizon_minutes) is not int or horizon_minutes not in HORIZONS:
        raise ValueError('Unsupported historical proxy horizon')
    if scheduled.tzinfo is None or scheduled.utcoffset() is None:
        raise ValueError('Timezone-aware schedule required')
    return scheduled-timedelta(minutes=horizon_minutes)-BUFFER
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
def select_observation(index,scheduled,horizon_minutes=360):
    times,obs=index
    limit=proxy_cutoff(scheduled,horizon_minutes)
    i=bisect.bisect_right(times,limit)-1
    if i<0:return None,'NO_PRE_CUTOFF_OBSERVATION'
    t=times[i]
    if limit-t>MAX_AGE:return None,'STALE_OBSERVATION'
    values=obs[t]
    if values is None:return None,'AMBIGUOUS_LATEST_OBSERVATION'
    if all(v is None for v in values):return None,'MISSING_LATEST_VALUES'
    return dict(zip(WX,values))|{'age_minutes':(limit-t).total_seconds()/60},'MATCHED_ARCHIVE_OBSERVATION_PROXY'
def recent_trends(index,scheduled,horizon_minutes=360):
    # Entire window ends at the SAME buffered cutoff as the latest snapshot.
    # No backward rescue when latest observation is ambiguous/stale.
    latest,status=select_observation(index,scheduled,horizon_minutes)
    if latest is None:return None
    times,obs=index
    limit=proxy_cutoff(scheduled,horizon_minutes)
    lo=bisect.bisect_left(times,limit-MAX_AGE)
    hi=bisect.bisect_right(times,limit)
    window=[(t,obs[t]) for t in times[lo:hi] if obs[t] is not None and any(v is not None for v in obs[t])]
    if not window:return None
    def field(k):
        i=list(WX).index(k)
        return [(t,v[i]) for t,v in window if v[i] is not None]
    def extremum(k,fn):
        v=field(k)
        return fn(x for _,x in v) if v else None
    def change(k):
        v=field(k)
        return v[-1][1]-v[0][1] if len(v)>=2 else None
    return dict(obs_count=len(window),min_visibility=extremum('vsby',min),
        max_wind=extremum('sknt',max),max_gust=extremum('gust',max),
        temp_change=change('tmpf'),visibility_change=change('vsby'),wind_change=change('sknt'),
        span_minutes=(window[-1][0]-window[0][0]).total_seconds()/60)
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
    from priority_calibration import fit_slope,apply_slope,rare_positive_weight
    from collections import Counter
    p=argparse.ArgumentParser();p.add_argument('cohort',type=Path);p.add_argument('out',type=Path);p.add_argument('--variant',choices=['initial','seasonal_trends'],default='initial');p.add_argument('--density-data',type=Path);p.add_argument('--multi-horizon',action='store_true');a=p.parse_args()
    if a.multi_horizon and a.variant!='seasonal_trends':raise ValueError('Multi-horizon proxy uses fixed seasonal cohort')
    a.out.mkdir()
    started=time.perf_counter()
    months=MONTHS if a.variant=='initial' else SEASONAL_MONTHS
    manifest=json.loads((a.cohort/'manifest.json').read_text())
    if manifest['months']!=months or manifest.get('variant','initial')!=a.variant or manifest['holdoutExported'] is not False or manifest['receiptVerified'] is not False or manifest['codeSha']!=os.environ.get('GITHUB_SHA'):
        raise ValueError('Wrong cohort manifest')
    expected=['split','date','identity',*FIELDS,'cancellation','material_60','localMinute']
    df=pd.read_csv(a.cohort/'flights.csv',dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
    if list(df.columns)!=expected or df.identity.duplicated().any() or not df.identity.str.fullmatch('[0-9a-f]{64}').all():
        raise ValueError('Invalid export or duplicate identity')
    if df.groupby('split').size().to_dict()!=manifest['parts']:raise ValueError('Partition mismatch')
    roles={m:('train' if m.startswith('2025') else 'calibration' if m<='2026-03' else 'comparison') for m in months}
    if not df.date.str.slice(0,7).map(roles).eq(df.split).all() or not df.origin.isin(NETWORKS).all():
        raise ValueError('Protected or wrong source member')
    if not df.material_60.astype(str).isin(['','0','1']).all():raise ValueError('Invalid material label')
    df['material_60']=pd.to_numeric(df.material_60,errors='coerce')
    if not df.cancellation.astype(str).isin(['','0','1']).all():raise ValueError('Invalid cancellation label')
    df['cancellation']=pd.to_numeric(df.cancellation,errors='coerce')
    if not df.localMinute.between(0,1439).all():raise ValueError('Invalid schedule minute')
    indexes={};source=[]
    for month in months:
        for airport in NETWORKS:
            indexes[month,airport],receipt=fetch(airport,month);source.append(receipt)
    counts={s:Counter() for s in roles.values()}
    values=[];complete=[];trends=[]
    columns=[*WX,'age_minutes']
    for r in df.itertuples(index=False):
        hhmm=f'{r.localMinute//60:02d}{r.localMinute%60:02d}'
        scheduled=local_schedule_utc(r.date,hhmm,r.origin)
        result,status=(select_observation(indexes[r.date[:7],r.origin],scheduled) if scheduled else (None,'INVALID_LOCAL_CLOCK'))
        counts[r.split][status]+=1
        complete.append(bool(result and all(result.get(k) is not None for k in ('tmpf','sknt','vsby'))))
        values.append([result.get(k) if result else None for k in columns])
        if a.variant=='seasonal_trends':
            trend=recent_trends(indexes[r.date[:7],r.origin],scheduled) if scheduled else None
            trends.append([trend.get(k) if trend else None for k in TREND_COLUMNS])
    wx=pd.DataFrame(values,columns=['wx_'+k for k in columns],dtype=float)
    static=df[list(FIELDS)].copy();static['scheduled_local_minute']=df.localMinute
    features=pd.concat([static,wx],axis=1)
    latest_columns=list(features.columns)
    if a.variant=='seasonal_trends':
        features=pd.concat([features,pd.DataFrame(trends,columns=['trend_'+k for k in TREND_COLUMNS],dtype=float)],axis=1)
    pressure_columns=[]
    if a.density_data:
        if a.variant!='seasonal_trends':raise ValueError('Pressure ablation uses the fixed seasonal cohort')
        from schedule_pressure import source_census,features as pressure_features,FEATURES
        pressure=pd.DataFrame(index=df.index,columns=['pressure_'+k for k in FEATURES],dtype=float)
        census_counts={}
        for source_month in manifest['sources']:
            month=source_month['month']
            census=source_census(a.density_data/('bts_'+month.replace('-','_')+'.csv'),month,source_month['sha256'])
            census_counts[month]=len(census[-1])
            selected=df.loc[df.date.str.startswith(month+'-')]
            values=[list(pressure_features(census,r.date,r.carrier,r.origin,r.dest,int(r.hour)).values()) for r in selected.itertuples(index=False)]
            pressure.loc[selected.index,:]=np.asarray(values,dtype=float)
            del census
        if pressure.isna().any().any():raise ValueError('Incomplete pressure census join')
        pressure_columns=list(pressure.columns)
        features=pd.concat([features,pressure],axis=1)
    labels=df.material_60
    masks={s:df.split.eq(s)&labels.notna() for s in ('train','calibration','comparison')}
    ys={s:labels[m].to_numpy(dtype=np.int8) for s,m in masks.items()}
    if any(len(y)<100 or len(np.unique(y))!=2 for y in ys.values()):raise ValueError('Insufficient known outcomes or classes')
    report={'status':'HISTORICAL_PRE_CUTOFF_OBSERVATION_PROXY_ONLY','source':source,'cohort':manifest,'coverage':{s:dict(c) for s,c in counts.items()},'knownRows':{s:len(y) for s,y in ys.items()},'receiptVerified':False,'holdoutEvaluated':False,'customerReady':False,'promotionAllowed':False,'comparison':{},'limits':['Observed weather before proxy cutoff, not actual weather at departure, not TAF','No independently verified original receipt or schedule version','Assume 30-minute publication lag, max age 3h before buffered cutoff','Three origin airports only; not global','No retrospective output approved for live decisions']}
    preds={};ev=masks['comparison'];ye=ys['comparison'];dates=df.loc[ev,'date'].to_numpy();ids=df.loc[ev,'identity'].to_numpy()
    preds['constant']=np.full(len(ye),ys['train'].mean())
    report['variant']=a.variant
    report['featureMissingness']={s:{k:int(features.loc[df.split.eq(s),k].isna().sum()) for k in features.columns} for s in roles.values()}
    candidates=[('static',list(static.columns)),('weather_proxy',latest_columns)]
    if a.variant=='seasonal_trends':candidates.append(('weather_trends',[k for k in features.columns if k not in pressure_columns]))
    if pressure_columns:
        candidates.append(('weather_trends_pressure',list(features.columns)))
        report['schedulePressure']={'sourceUniqueSchedulesByMonth':census_counts,'features':pressure_columns,'finalScheduleOnly':True,'asOfQualified':False,'note':'Unique BTS reporting-carrier final published scheduled departures, including canceled services; not actual airport traffic or capacity. Same-day final schedules may be revised after issue time.'}
    report['calibrationComparison']={}
    for name,cols in candidates:
        model=CatBoostClassifier(iterations=240,depth=6,learning_rate=.06,l2_leaf_reg=8,thread_count=2,random_seed=20261219,verbose=False,allow_writing_files=False)
        fit_start=time.perf_counter()
        model.fit(features.loc[masks['train'],cols],ys['train'],cat_features=list(FIELDS))
        fit_seconds=time.perf_counter()-fit_start
        pcal=model.predict_proba(features.loc[masks['calibration'],cols])[:,1]
        pdev=model.predict_proba(features.loc[ev,cols])[:,1]
        pred,shift=calibrate(pcal,ys['calibration'],pdev);preds[name]=pred
        slope=fit_slope(pcal,ys['calibration'])
        slope_pred=apply_slope(pdev,slope)
        report['calibrationComparison'][name]={'raw':metrics(ye,pdev),'interceptOnly':metrics(ye,pred),'slopeAndIntercept':metrics(ye,slope_pred),'parameters':slope,'pairedSlopeMinusIntercept':paired_day_ci(dates,ye,pred,slope_pred)}
        path=a.out/(name+'.cbm');model.save_model(str(path))
        report['comparison'][name]={'metrics':metrics(ye,pred),'calibrationIntercept':shift,'modelSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'columns':cols,'fitSeconds':fit_seconds}
    report['comparison']['constant']={'metrics':metrics(ye,preds['constant'])}
    report['pairedWeatherMinusStatic']=paired_day_ci(dates,ye,preds['static'],preds['weather_proxy'])
    if 'weather_trends' in preds:
        report['pairedTrendsMinusLatest']=paired_day_ci(dates,ye,preds['weather_proxy'],preds['weather_trends'])
    if 'weather_trends_pressure' in preds:
        report['pairedPressureMinusTrends']=paired_day_ci(dates,ye,preds['weather_trends'],preds['weather_trends_pressure'])
    report['byComparisonMonth']={m:{k:metrics(ye[mask],v[mask]) for k,v in preds.items()} for m in sorted(set(d[:7] for d in dates)) if (mask:=np.array([d[:7]==m for d in dates])).any()}
    subset=np.asarray(complete,dtype=bool)[ev.to_numpy()]
    report['completeWeatherSubset']={'rows':int(subset.sum()),'metrics':{k:metrics(ye[subset],v[subset]) for k,v in preds.items()} if subset.any() else None}
    order=np.lexsort((ids,dates))
    report['dailyReview']=evaluate_review_budget(dates[order],ye[order],{k:v[order] for k,v in preds.items()})
    # A separate cancellation task, not an imputation from material risk.
    if pressure_columns:
        labels=df.cancellation
        cm={s:df.split.eq(s)&labels.notna() for s in ('train','calibration','comparison')}
        cy={s:labels[m].to_numpy(dtype=np.int8) for s,m in cm.items()}
        if any(len(y)<100 or len(np.unique(y))!=2 for y in cy.values()):
            raise ValueError('Insufficient known cancellation outcomes')
        ce=cm['comparison'];y=cy['comparison']
        cd=df.loc[ce,'date'].to_numpy();ci=df.loc[ce,'identity'].to_numpy()
        cp={'train_constant':np.full(len(y),cy['train'].mean())}
        cancellation={'knownRows':{s:len(v) for s,v in cy.items()},
            'positives':{s:int(v.sum()) for s,v in cy.items()},
            'unknownRows':{s:int(df.split.eq(s).sum()-cm[s].sum()) for s in cm},
            'trainConstant':metrics(y,cp['train_constant']),
            'variants':{},'customerReady':False}
        weight=rare_positive_weight(cy['train'])
        for name,cols,w in [('static',list(static.columns),1.),
                            ('combined',list(features.columns),1.),
                            ('combined_weighted',list(features.columns),weight)]:
            model=CatBoostClassifier(iterations=240,depth=6,learning_rate=.06,l2_leaf_reg=8,
                class_weights=[1.,w],thread_count=2,random_seed=20261219,
                verbose=False,allow_writing_files=False)
            start=time.perf_counter()
            model.fit(features.loc[cm['train'],cols],cy['train'],cat_features=list(FIELDS))
            fit_seconds=time.perf_counter()-start
            pc=model.predict_proba(features.loc[cm['calibration'],cols])[:,1]
            raw=model.predict_proba(features.loc[ce,cols])[:,1]
            offset,shift=calibrate(pc,cy['calibration'],raw)
            params=fit_slope(pc,cy['calibration'])
            slope=apply_slope(raw,params)
            cp[name]=slope
            path=a.out/('cancellation-'+name+'.cbm');model.save_model(str(path))
            cancellation['variants'][name]={'raw':metrics(y,raw),'interceptOnly':metrics(y,offset),
                'slopeAndIntercept':metrics(y,slope),'calibrationIntercept':shift,
                'calibrationParameters':params,'fitPositiveWeight':w,'fitSeconds':fit_seconds,
                'columns':cols,'modelSha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                'pairedSlopeMinusIntercept':paired_day_ci(cd,y,offset,slope)}
        cancellation['pairedCombinedMinusStatic']=paired_day_ci(cd,y,cp['static'],cp['combined'])
        cancellation['pairedWeightedMinusCombined']=paired_day_ci(cd,y,cp['combined'],cp['combined_weighted'])
        co=np.lexsort((ci,cd))
        cancellation['dailyReview']=evaluate_review_budget(cd[co],y[co],{k:v[co] for k,v in cp.items()})
        cancellation['dailyReview']['status']='RETROSPECTIVE_CANCELLATION_RANKING_NOT_ADVISOR_UTILITY'
        cancellation['dailyReview']['outcomeFieldMeaning']='material_outcomes key represents cancellation events in this separate task'
        report['cancellationStudy']=cancellation
    if a.multi_horizon:
        # Same exact BTS identities/labels/splits and source observation indexes.
        # The T6 trend control already fitted above; no post-cutoff observations.
        # A month-final schedule is only an anchor, NOT an archived issue-time schedule.
        hp={'360':preds['weather_trends']}
        horizon_result={'360':{'metrics':metrics(ye,hp['360']),
            'coverage':{s:dict(c) for s,c in counts.items()},
            'modelSha256':report['comparison']['weather_trends']['modelSha256'],
            'featureMissingness':{s:{k:v for k,v in d.items() if k.startswith(('wx_','trend_'))}
                for s,d in report['featureMissingness'].items()}}}
        for horizon in (1440,120,90):
            hc={s:Counter() for s in ('train','calibration','comparison')}
            hv=[]
            for r in df.itertuples(index=False):
                scheduled=local_schedule_utc(r.date,f'{r.localMinute//60:02d}{r.localMinute%60:02d}',r.origin)
                ix=indexes[r.date[:7],r.origin]
                wxrow,status=select_observation(ix,scheduled,horizon) if scheduled else (None,'INVALID_LOCAL_CLOCK')
                trend=recent_trends(ix,scheduled,horizon) if scheduled else None
                hc[r.split][status]+=1
                hv.append([wxrow.get(k) if wxrow else None for k in columns]+
                          [trend.get(k) if trend else None for k in TREND_COLUMNS])
            dynamic=pd.DataFrame(hv,columns=['wx_'+k for k in columns]+['trend_'+k for k in TREND_COLUMNS],dtype=float)
            X=pd.concat([static,dynamic],axis=1)
            fit=CatBoostClassifier(iterations=240,depth=6,learning_rate=.06,l2_leaf_reg=8,thread_count=2,random_seed=20261219,verbose=False,allow_writing_files=False)
            fit.fit(X.loc[masks['train']],ys['train'],cat_features=list(FIELDS))
            pc=fit.predict_proba(X.loc[masks['calibration']])[:,1]
            raw=fit.predict_proba(X.loc[ev])[:,1]
            pred,shift=calibrate(pc,ys['calibration'],raw)
            key=str(horizon);hp[key]=pred
            path=a.out/('weather-proxy-t'+key+'.cbm');fit.save_model(str(path))
            horizon_result[key]={'metrics':metrics(ye,pred),'rawMetrics':metrics(ye,raw),
                'calibrationIntercept':shift,'coverage':{s:dict(c) for s,c in hc.items()},
                'modelSha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                'columns':list(X.columns),
                'featureMissingness':{s:{k:int(dynamic.loc[df.split.eq(s),k].isna().sum()) for k in dynamic} for s in hc}}
        report['matchedHorizonProxyStudy']={
            'status':'MATCHED_HISTORICAL_WEATHER_TIME_PROXY_NO_LIVE_QUALIFICATION',
            'horizonsMinutes':list(HORIZONS),'assumedAvailabilityLagMinutes':30,
            'comparisonRows':len(ye),'sameFlightIdentitiesAndLabels':True,
            'sameIdentitySha256':hashlib.sha256(('\n'.join(ids)).encode()).hexdigest(),
            'horizons':horizon_result,
            'pairedVsT6':{k:paired_day_ci(dates,ye,hp['360'],v) for k,v in hp.items() if k!='360'},
            'pairedVsStatic':{k:paired_day_ci(dates,ye,preds['static'],v) for k,v in hp.items()},
            'dailyReview':evaluate_review_budget(dates[order],ye[order],{'t'+k:v[order] for k,v in hp.items()}),
            'sourceIssuedScheduleProven':False,'sourceReceiptProven':False,'holdoutEvaluated':False,
            'customerReady':False,'promotionAllowed':False,
            'interpretation':'Separate same-cohort historical METAR observation-time proxies, not original forecast receipts. T24 weather is an earlier observation, not a forecast of departure weather. No model selection on exposed comparison outcomes.'}
        print('MATCHED_FOUR_HORIZON_WEATHER_PROXY',json.dumps({
            k:{'metrics':v['metrics'],'coverage':v['coverage']} for k,v in horizon_result.items()}),flush=True)
    report['studyElapsedSeconds']=time.perf_counter()-started
    (a.out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('WEATHER_PROXY_STUDY_COMPLETE_NO_PROMOTION',json.dumps(report),flush=True)
if __name__=='__main__':main()
