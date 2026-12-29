#!/usr/bin/env python3
"""E04: full eligible 2025 six-hub archive feature ablations, fixed exposed dev.
No genuine historical receipt or schedule-as-of claim. No paid source or promotion.
"""
import argparse,bisect,hashlib,json,math,subprocess,tempfile,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date,timedelta
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from pilot_2025_calibration_study import MONTHS,FIT_MONTHS,role,error_slices
from pilot_bts_scale_learning_curve import PARAMS,write
from download_bts import fetch,validate_cached_source,cached_csv_matches,sha_file
from pilot_six_hub_methistory import HUBS,COLUMNS,WX,source_local_to_utc,weather_features
from metar_history_study import parse_observations,select_observation
from pilot_peer_metar_models import summarize,NAMES as PEER_WX
from weather_archive_probe import retrieve
from pilot_six_hub_faa import original_faa_index,epoch
from pilot_faa_network_models import network_features,NAMES as NET_FAA
from pilot_faa_source_preflight import verify
from compare_family_catboost import FIELDS,binary_labels,metrics,calibrate,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget
TARGETS=('cancellation','material_60')
FAA=('retained_origin_notices24','retained_origin_gs24','retained_origin_gdp24','retained_origin_weather24','retained_origin_staff24','retained_origin_last_age_h')
DEST=tuple('dest_'+x for x in COLUMNS)
COLS=('split','date','identity',*FIELDS,*TARGETS,'localMinute')
VARIANTS=('STATIC','FAA','METAR','JOINT')

def audit_target_nesting(d):
    """Quality check after schedule-only sampling, before any E04 model fit.

    Material60 is cancellation OR noncancelled gate departure >=60 minutes.
    Missing outcome labels stay unknown; no imputation or row filtering here.
    """
    if not isinstance(d,pd.DataFrame) or not all(k in d.columns for k in TARGETS):
        raise ValueError('E04 composite targets missing')
    for target in TARGETS:
        if not d[target].dropna().isin((0,1)).all():
            raise ValueError('E04 composite target not binary')
    cancel=d['cancellation'];material=d['material_60']
    both=cancel.notna() & material.notna()
    violations=both & cancel.eq(1) & material.eq(0)
    if violations.any():
        raise ValueError('E04 cancellation not nested within Material60')
    return {'bothKnown':int(both.sum()),'unknownEither':int((~both).sum()),
            'cancelledWithKnownMaterial60':int((both & cancel.eq(1)).sum()),
            'cancelKnown':int(cancel.notna().sum()),
            'material60Known':int(material.notna().sum()),
            'nestedViolations':0}

def audit_month_sampling_receipt(r, observed_rows):
    """Bind E04 to the capped national population sampled before hub selection."""
    counts=r.get('hubCounts')
    national=r.get('sampledNationalSchedules')
    eligible=r.get('nationalEligibleScheduleRows')
    selected=r.get('selectedSixHubSchedules')
    if (r.get('samplingFrame')!='CAPPED_NATIONAL_RESERVOIR_BEFORE_SIX_HUB_FILTER'
        or r.get('sourcePopulationIsSampled') is not True
        or r.get('sixHubEligibleCensusEstablished') is not False
        or r.get('nationalMonthlySampleCap')!=120000
        or not isinstance(counts,dict) or set(counts)!=set(HUBS)
        or any(type(n) is not int or n<0 for n in counts.values())
        or any(type(n) is not int or n<0 for n in (national,eligible,selected,observed_rows))
        or not (selected==sum(counts.values())==observed_rows<=national<=min(eligible,120000))):
        raise ValueError('E04 national reservoir / six-hub population receipt mismatch')
    return {'samplingFrame':r['samplingFrame'],'nationalMonthlySampleCap':120000,
            'nationalEligibleScheduleRows':eligible,'sampledNationalSchedules':national,
            'selectedSixHubSchedules':selected,'sixHubEligibleCensusEstablished':False}

def source_month(month):
    split=role(month) # before access
    with tempfile.TemporaryDirectory(prefix='e04-bts-') as td:
        tmp=Path(td);y,m=map(int,month.split('-'));entry=fetch(y,m,tmp);validate_cached_source(entry,y,m)
        if not cached_csv_matches(entry,tmp):raise ValueError('Original BTS bytes mismatch')
        dest=tmp/'cohort.csv';report=tmp/'report.json'
        subprocess.run(['node','--max-old-space-size=4096','scripts/export-pilot-e04-month.mjs',month,
            str(tmp/entry['csv_file']),entry['csv_sha256'],str(dest),str(report)],check=True)
        r=json.loads(report.read_text())
        d=pd.read_csv(dest,dtype={k:str for k in ('split','date','identity',*FIELDS)},keep_default_na=False,na_values={k:[''] for k in TARGETS})
        if tuple(d.columns)!=COLS or r['month']!=month or r['split']!=split or r['sourceSha256']!=entry['csv_sha256'] or r['sourceSelectionUsesLabels'] is not False:
            raise ValueError('E04 source receipt mismatch')
        if len(d)!=sum(r['hubCounts'].values()) or not d.date.str[:7].eq(month).all() or not d.split.eq(split).all() or not d.origin.isin(HUBS).all() or not d.identity.str.fullmatch('[0-9a-f]{64}').all() or d.identity.duplicated().any():
            raise ValueError('E04 roster identity/role mismatch')
        if not d.localMinute.between(0,1439).all() or not np.equal(d.localMinute,np.floor(d.localMinute)).all():raise ValueError('Invalid minute')
        for t in TARGETS:
            if not d[t].dropna().isin([0,1]).all():raise ValueError('Invalid label')
            d[t]=d[t].astype(float)
        label_audit=audit_target_nesting(d)
        population=audit_month_sampling_receipt(r,len(d))
        return d,{**entry,**r,'privateCohortSha256':sha_file(dest),'labelIntegrity':label_audit,'populationIntegrity':population}

def station_month(month,airport):
    role(month)
    if airport not in HUBS:raise ValueError('Unapproved station')
    first=date.fromisoformat(month+'-01');start=first-timedelta(days=1)
    end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=1)
    params=[('network',HUBS[airport][0]),('station',airport),*[('data',x) for x in WX],
        ('year1',start.year),('month1',start.month),('day1',start.day),('year2',end.year),('month2',end.month),('day2',end.day),
        ('tz','Etc/UTC'),('format','onlycomma'),('latlon','no'),('elev','no'),('missing','M'),('trace','T'),('direct','no'),('report_type','3'),('report_type','4')]
    url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+urlencode(params)
    raw=retrieve(Request(url,headers={'User-Agent':'Travnr E04 bounded public retrospective METAR research'}))
    idx,stats=parse_observations(raw,airport)
    if stats['timestamps']<=0 or len(raw)<=100:raise ValueError('Empty station month')
    return idx,{'month':month,'airport':airport,'url':url,'sourceSha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),**stats,'historicalReceiverTimeQualified':False}

def origin_faa(index,airport,scheduled):
    if scheduled is None:return [math.nan]*len(FAA),'CLOCK_UNKNOWN'
    cutoff=epoch(scheduled)-150*60;lower=cutoff-86400
    src=index[airport];conflicts=src['ambiguousSourceMinutes']
    if bisect.bisect_right(conflicts,cutoff)>bisect.bisect_left(conflicts,lower):
        return [math.nan]*len(FAA),'CONFLICT_QUARANTINED'
    ticks=src['issueTimes'];lo=bisect.bisect_left(ticks,lower);hi=bisect.bisect_right(ticks,cutoff)
    rows=src['events'][lo:hi]
    if not rows:return [math.nan]*len(FAA),'NO_RETAINED_NOTICE_UNKNOWN'
    return [float(len(rows)),float(sum(r['family']=='GS' for r in rows)),float(sum(r['family']=='GDP' for r in rows)),
        float(sum(math.isfinite(r['wx']) and r['wx']>=.5 for r in rows)),float(sum(math.isfinite(r['staff']) and r['staff']>=.5 for r in rows)),
        (cutoff-ticks[hi-1])/3600],'RETAINED_NOTICE_PROXY'

def vectors(s,index,weather,month):
    role(month)
    if list(s.columns)!=['date','origin','dest','localMinute'] or not s.date.str[:7].eq(month).all() or not s.origin.isin(HUBS).all():
        raise ValueError('Only outcome-free matching schedule inputs accepted')
    counts=Counter();fa=[];wx=[]
    @lru_cache(maxsize=65536)
    def at(day,airport,minute):
        clock=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',airport)
        a,ast=origin_faa(index,airport,clock);b,bst=network_features(index,airport,clock)
        ow,wst=weather_features(weather[airport],clock,120)
        obs=[select_observation(weather[p],clock,120)[0] for p in HUBS if p!=airport] if clock else [None]*5
        peer=summarize(obs) if clock else [math.nan]*len(PEER_WX)
        return clock,a+b,ow+peer,ast,bst,wst
    @lru_cache(maxsize=65536)
    def dest_at(dest,clock):
        if dest not in weather or clock is None:return [math.nan]*len(DEST)
        return weather_features(weather[dest],clock,120)[0]
    for r in s.itertuples(index=False):
        if int(r.localMinute)!=r.localMinute or not 0<=int(r.localMinute)<1440:raise ValueError('Invalid local minute')
        clock,a,w,ast,bst,wst=at(r.date,r.origin,int(r.localMinute))
        fa.append(a);wx.append(w+dest_at(r.dest,clock));counts['FAA:'+ast]+=1;counts['NETWORK:'+bst]+=1;counts['METAR:'+wst]+=1
    f=pd.DataFrame(fa,columns=(*FAA,*NET_FAA));w=pd.DataFrame(wx,columns=(*COLUMNS,*PEER_WX,*DEST))
    if np.isinf(f.to_numpy()).any() or np.isinf(w.to_numpy()).any():raise ValueError('Infinite source feature')
    return f,w,dict(counts)

def partition(d):
    masks={k:d.split.eq(k).to_numpy() for k in ('train','calibration','development')}
    if not d.date.str[:7].map(role).eq(d.split).all() or d.identity.duplicated().any() or not all(m.any() for m in masks.values()):raise ValueError('Role or identity conflict')
    if all(k in d.columns for k in TARGETS): audit_target_nesting(d)
    return masks

def fit_target(d,sets,target,out):
    out.mkdir();m=partition(d);known={k:v&d[target].notna().to_numpy() for k,v in m.items()}
    y={k:binary_labels(d.loc[v,target].to_numpy()) for k,v in known.items()}
    if any(min(int(v.sum()),len(v)-int(v.sum()))<100 for v in y.values()):raise ValueError('Sparse target role')
    dev=d.loc[m['development']];good=dev[target].notna().to_numpy();pred={};receipts=[];scores={}
    cats={k:sorted(d.loc[m['train'],k].unique().tolist()) for k in FIELDS}
    for name,x in sets.items():
        x=x.copy()
        for k in FIELDS:x[k]=pd.Categorical(x[k],categories=cats[k])
        model=LGBMClassifier(**PARAMS);start=time.perf_counter()
        model.fit(x.loc[known['train']],y['train'],categorical_feature=list(FIELDS));elapsed=time.perf_counter()-start
        path=out/(name+'.txt');model.booster_.save_model(str(path));loaded=Booster(model_file=str(path))
        pc=model.predict_proba(x.loc[known['calibration']])[:,1];p=model.predict_proba(x.loc[m['development']])[:,1]
        if not np.allclose(pc,loaded.predict(x.loc[known['calibration']]),rtol=0,atol=1e-10) or not np.allclose(p,loaded.predict(x.loc[m['development']]),rtol=0,atol=1e-10):raise ValueError('Native replay mismatch')
        rec={'target':target,'variant':name,'actualFitRows':len(y['train']),'fitEvents':int(y['train'].sum()),'fitSeconds':elapsed,'modelSha256':sha_file(path),'nativeReloadParity':True,'features':list(x.columns),'parameters':PARAMS,'trainCategories':cats}
        receipts.append(rec);write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E04_FIT',target,name,len(y['train']),elapsed,flush=True)
        q,shift=calibrate(pc,y['calibration'],p);pred[name]=q
        scores[name]={'raw':metrics(y['development'],p[good]),'calibrated':metrics(y['development'],q[good]),'januaryIntercept':shift}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(y['train'].mean()))
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    report={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'knownRowsByRole':{k:len(v) for k,v in y.items()},
        'metrics':scores,'prevalenceMetrics':metrics(y['development'],pred['TRAIN_PREVALENCE'][good]),
        'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
        'pairedMinusStatic':{k:paired_day_ci(dev.date.to_numpy()[good],y['development'],pred['STATIC'][good],v[good]) for k,v in pred.items() if k!='STATIC'},
        'errorSlices':error_slices(dev,target,pred),'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report);return report

def run(out):
    out.mkdir();start=time.perf_counter();source=verify()
    index,census=original_faa_index(pd.read_parquet(source['events']['path']),pd.read_parquet(source['plans']['path']))
    ds=[];fs=[];ws=[];bts=[];metar=[];status={}
    for month in MONTHS:
        d,rec=source_month(month);bts.append(rec);write(out/'bts-receipts.json',{'records':bts,'completed':len(bts),'expected':15})
        weather={}
        for airport in HUBS:
            weather[airport],rec=station_month(month,airport);metar.append(rec);write(out/'metar-receipts.json',{'records':metar,'completed':len(metar),'expected':90})
        f,w,states=vectors(d[['date','origin','dest','localMinute']],index,weather,month)
        ds.append(d);fs.append(f);ws.append(w);status[month]=states
        print('E04_SOURCE_MONTH_COMPLETE',month,len(d),json.dumps(states),flush=True)
    d=pd.concat(ds,ignore_index=True);f=pd.concat(fs,ignore_index=True);w=pd.concat(ws,ignore_index=True)
    m=partition(d)
    coverage={k:{'scheduled':int(v.sum()),'originFaaKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),
        'peerFaaKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum()),
        'originMetarKnown':int(w.loc[v,list(COLUMNS)].notna().any(axis=1).sum()),
        'destMetarKnown':int(w.loc[v,list(DEST)].notna().any(axis=1).sum())} for k,v in m.items()}
    report={'schema':'travnr-pilot-e04-all-2025-rich-v1','status':'PREFIT','sourceMonths':list(MONTHS),'originalSourceRowsScanned':sum(r['rawRows'] for r in bts),
        'sourceRequests':len(metar),'sourceCoverage':coverage,'statusByMonth':status,'originalFaa':source,'faaCensus':census,
        'labelIntegrity':{k:sum(rec['labelIntegrity'][k] for rec in bts) for k in bts[0]['labelIntegrity']},
        'sourcePopulationIsSampled':True,'samplingFrame':'CAPPED_NATIONAL_RESERVOIR_BEFORE_SIX_HUB_FILTER',
        'sixHubEligibleCensusEstablished':False,'nationalMonthlySampleCap':120000,
        'nationalEligibleScheduleRows':sum(rec['populationIntegrity']['nationalEligibleScheduleRows'] for rec in bts),
        'sampledNationalSchedules':sum(rec['populationIntegrity']['sampledNationalSchedules'] for rec in bts),
        'selectedSixHubSchedules':sum(rec['populationIntegrity']['selectedSixHubSchedules'] for rec in bts),
        'cohortIdentitySha256':hashlib.sha256('\n'.join(d.identity).encode()).hexdigest(),
        'sourceAndFeatureSeconds':time.perf_counter()-start,'actualModelFitCount':0,'horizonProxyMinutes':120,'faaPlansUsedAsFeatures':False,
        'tafUsedAsFeatures':False,'historicalReceiverReceiptVerified':False,'historicalScheduleAsOfVerified':False,
        'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report)
    if not all(v['originMetarKnown']>=100 and v['originFaaKnown']+v['peerFaaKnown']>=100 for v in coverage.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report);return
    static=d[list(FIELDS)];sets={'STATIC':static,'FAA':pd.concat([static,f],axis=1),'METAR':pd.concat([static,w],axis=1),'JOINT':pd.concat([static,f,w],axis=1)}
    if any(not x.columns.is_unique or len(x)!=len(d) for x in sets.values()):raise ValueError('Feature alignment')
    report['variantFeatures']={k:list(x.columns) for k,x in sets.items()}
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,d,sets,t,out/t) for t in TARGETS};results={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(r['actualModelFitCount'] for r in results.values()),targets=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E04_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'coverage':coverage,'metrics':{t:{k:{z:v['calibrated'][z] for z in ('brier','rocAuc','averagePrecision','ece')} for k,v in r['metrics'].items()} for t,r in results.items()}},allow_nan=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
