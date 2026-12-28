#!/usr/bin/env python3
"""E04 integration: incremental TAF value beyond FAA and METAR on the SAME
three-hub roster. Rebuild licensed public archive proxies, no paid calls.
2025 fit / Jan26 calibration / exposed Feb-Mar26 diagnosis only.
"""
import argparse,hashlib,json,time,zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path,PurePosixPath
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from pilot_e04_full_year_rich import (MONTHS,role,source_month,station_month,vectors as rich_vectors,partition,
    verify,original_faa_index,HUBS,FIELDS,FAA,NET_FAA,COLUMNS,PEER_WX,DEST,TARGETS,PARAMS,
    write,sha_file,binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget,error_slices)
from pilot_e04_full_year_taf import AIRPORTS,TAF_NAMES,acquire,vectors as taf_vectors,coverage as taf_coverage,admitted
from pilot_e09_artifact_diagnostics import PINS,read_report
VARIANTS=('STATIC','TAF','JOINT','JOINT_TAF')

def previous_roster(archive):
    _,_,digest,count,schema=PINS['E04_TAF']
    if archive.stat().st_size>30_000_000 or sha_file(archive)!=digest:raise ValueError('Original TAF archive digest mismatch')
    with zipfile.ZipFile(archive) as z:
        _,r=read_report(z,schema)
        if r['actualModelFitCount']!=count or r['sourceMonths']!=list(MONTHS) or r['protectedMonthsOpened'] is not False:
            raise ValueError('Previous TAF role/receipt mismatch')
        return r['cohortIdentitySha256']

def sets_for(d,f,w,t):
    if not d.origin.isin(AIRPORTS).all() or not all(x.index.equals(d.index) for x in (f,w,t)):
        raise ValueError('Matched three-hub row alignment required')
    for x,names in [(f,FAA+NET_FAA),(w,tuple(COLUMNS)+tuple(PEER_WX)+DEST),(t,tuple(TAF_NAMES))]:
        if tuple(x.columns)!=tuple(names) or np.isinf(x.to_numpy(dtype=float)).any():raise ValueError('Source schema or nonfinite drift')
    s=d[list(FIELDS)]
    sets={'STATIC':s,'TAF':pd.concat([s,t],axis=1),'JOINT':pd.concat([s,f,w],axis=1),'JOINT_TAF':pd.concat([s,f,w,t],axis=1)}
    if any(not x.columns.is_unique for x in sets.values()):raise ValueError('Feature collision')
    return sets

def fit(d,sets,target,out):
    out.mkdir();m=partition(d);known={k:v&d[target].notna().to_numpy() for k,v in m.items()}
    y={k:binary_labels(d.loc[v,target].to_numpy()) for k,v in known.items()}
    if any(min(int(v.sum()),len(v)-int(v.sum()))<100 for v in y.values()):raise ValueError('Insufficient class support')
    dev=d.loc[m['development']];good=dev[target].notna().to_numpy()
    cats={k:sorted(d.loc[m['train'],k].unique().tolist()) for k in FIELDS};pred={};scores={};receipts=[]
    for name,x in sets.items():
        x=x.copy()
        for k in FIELDS:x[k]=pd.Categorical(x[k],categories=cats[k])
        model=LGBMClassifier(**PARAMS);start=time.perf_counter()
        model.fit(x.loc[known['train']],y['train'],categorical_feature=list(FIELDS));elapsed=time.perf_counter()-start
        path=out/(name+'.txt');model.booster_.save_model(str(path));loaded=Booster(model_file=str(path))
        pc=model.predict_proba(x.loc[known['calibration']])[:,1];pd_=model.predict_proba(x.loc[m['development']])[:,1]
        if not np.allclose(pc,loaded.predict(x.loc[known['calibration']]),rtol=0,atol=1e-10) or not np.allclose(pd_,loaded.predict(x.loc[m['development']]),rtol=0,atol=1e-10):
            raise ValueError('Native replay failure')
        q,shift=calibrate(pc,y['calibration'],pd_);pred[name]=q
        scores[name]={'raw':metrics(y['development'],pd_[good]),'calibrated':metrics(y['development'],q[good]),'januaryIntercept':shift}
        rec={'target':target,'variant':name,'actualFitRows':len(y['train']),'fitSeconds':elapsed,'nativeReloadParity':True,
            'modelSha256':sha_file(path),'features':list(x.columns),'parameters':PARAMS,'trainCategories':cats}
        receipts.append(rec);write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E04_INTEGRATED_FIT',target,name,len(y['train']),elapsed,flush=True)
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    days=dev.date.to_numpy()[good]
    paired={name:paired_day_ci(days,y['development'],pred['STATIC'][good],p[good]) for name,p in pred.items() if name!='STATIC'}
    incremental=paired_day_ci(days,y['development'],pred['JOINT'][good],pred['JOINT_TAF'][good])
    # Same fixed development rows split by actual admissible forecast support.
    support=sets['TAF'].loc[m['development'],TAF_NAMES[-1]].notna().to_numpy()
    slices={}
    for name,mask in [('BOUNDED_FORECAST',good&support),('NO_BOUNDED_FORECAST',good&~support)]:
        yy=binary_labels(dev.loc[mask,target].to_numpy());n=len(yy);events=int(yy.sum())
        slices[name]={'knownRows':n,'events':events,'metrics':{k:metrics(yy,p[mask]) for k,p in pred.items()} if min(events,n-events)>=20 else None}
    r={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'metrics':scores,'pairedMinusStatic':paired,
       'pairedTafIncrementOverJoint':incremental,'forecastSupportSlices':slices,'errorSlices':error_slices(dev,target,pred),
       'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
       'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',r);return r

def run(out,archive):
    expected=previous_roster(archive);out.mkdir();start=time.perf_counter();src=verify()
    idx,census=original_faa_index(pd.read_parquet(src['events']['path']),pd.read_parquet(src['plans']['path']))
    ds=[];fs=[];ws=[];ts=[];bts=[];metar=[];taf=[];states={}
    for month in MONTHS:
        d,rec=source_month(month);bts.append(rec)
        write(out/'bts-receipts.json',{'records':bts,'completed':len(bts),'expected':15})
        d=d.loc[d.origin.isin(AIRPORTS)].reset_index(drop=True)
        weather={}
        for apt in HUBS:
            weather[apt],rec=station_month(month,apt);metar.append(rec)
            write(out/'metar-receipts.json',{'records':metar,'completed':len(metar),'expected':90})
        forecasts={}
        for apt in AIRPORTS:
            forecasts[apt],rec=acquire(month,apt);taf.append(rec)
            write(out/'taf-receipts.json',{'records':taf,'completed':len(taf),'expected':45})
        f,w,a=rich_vectors(d[['date','origin','dest','localMinute']],idx,weather,month)
        t,b,by=taf_vectors(d[['date','origin','localMinute']],forecasts,month)
        ds.append(d);fs.append(f);ws.append(w);ts.append(t);states[month]={'rich':a,'taf':b,'tafByAirport':by}
        print('E04_INTEGRATED_MONTH',month,len(d),json.dumps(states[month]),flush=True)
    d=pd.concat(ds,ignore_index=True);f=pd.concat(fs,ignore_index=True);w=pd.concat(ws,ignore_index=True);t=pd.concat(ts,ignore_index=True)
    identity=hashlib.sha256('\n'.join(d.identity).encode()).hexdigest()
    if identity!=expected:raise ValueError('Previous three-hub TAF roster drift: no fit')
    m=partition(d);tc=taf_coverage(d,t)
    coverage={k:{**tc[k],'originFaaKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),
        'peerFaaKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum()),
        'originMetarKnown':int(w.loc[v,list(COLUMNS)].notna().any(axis=1).sum())} for k,v in m.items()}
    report={'schema':'travnr-pilot-e04-integrated-taf-increment-v1','status':'PREFIT','sourceMonths':list(MONTHS),
        'airports':list(AIRPORTS),'cohortIdentitySha256':identity,'previousTafRosterVerified':True,'sourceCoverage':coverage,'sourceStatusByMonth':states,
        'originalBtsRowsScanned':sum(r['rawRows'] for r in bts),'originalFaa':src,'faaCensus':census,'metarRequests':len(metar),'tafAttempts':len(taf),
        'actualModelFitCount':0,'sourceAndFeatureSeconds':time.perf_counter()-start,'horizonProxyMinutes':120,
        'historicalReceiverReceiptVerified':False,'historicalScheduleAsOfVerified':False,'faaPlansUsedAsFeatures':False,
        'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'developmentUsedForSelection':False,
        'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report)
    if not admitted(tc) or not all(v['originFaaKnown']>=100 and v['peerFaaKnown']>=100 and v['originMetarKnown']>=100 for v in coverage.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report);return
    sets=sets_for(d,f,w,t)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={target:pool.submit(fit,d,sets,target,out/target) for target in TARGETS};results={k:v.result() for k,v in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(r['actualModelFitCount'] for r in results.values()),targets=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E04_INTEGRATED_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'coverage':coverage,'targets':{k:{
        'metrics':{name:v['calibrated'] for name,v in r['metrics'].items()},'incrementalPaired':r['pairedTafIncrementOverJoint'],
        'capacity10':r['capacity']['capacities']['0.1'],'forecastSupportSlices':r['forecastSupportSlices']} for k,r in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);p.add_argument('previous_taf_archive',type=Path);a=p.parse_args();run(a.out,a.previous_taf_archive)
