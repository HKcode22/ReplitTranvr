#!/usr/bin/env python3
"""Archived origin TAF forecast segment ablation; no actual receiver clock or customer claim."""
import argparse,csv,hashlib,io,json,math,time
from bisect import bisect_right
from collections import defaultdict
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date,timedelta
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request,urlopen
import numpy as np,pandas as pd
from pilot_faa_network_models import (
    FAA,HEADS,NAMES,EXPECTED_COHORT,cohort,source_local_to_utc,
    original_faa_index,build_vectors,sha,verify,roles,fit_candidate,fixed_mean,
    ALGORITHMS,write_json,FIELDS,binary_labels,metrics,paired_day_ci,
    evaluate_all_scheduled_review_budget)
from pilot_destination_coverage_models import ACTIVE_MONTHS
from iem_taf_asof_candidates import archive,select,index_archive_issues,issue_time,FIELDS as TAF_FIELDS,KINDS
from probe_iem_taf_archive import BASE
from pilot_faa_destination_models import PREVIOUS_NETWORK_SHA

AIRPORTS=('STL','ORD','ATL')
TAF_NAMES=tuple('origin_taf_'+x for x in ('wind_knots','gust_knots','visibility_lower_miles',
    'ceiling_proxy_feet','six_plus_visibility','issue_age_at_buffered_cutoff_hours'))
VARIANTS=('CURRENT_NETWORK','CURRENT_NETWORK_TAF')
LIMIT=2_000_000

def read_source(raw,airport):
    # Preserve exact original identity. An invalid segment with a resolvable
    # station/issue clock invalidates that entire issuance minute, not just the
    # offending row: otherwise a later malformed amendment could be bypassed.
    if airport not in AIRPORTS or not raw or len(raw)>LIMIT or b'\0' in raw:
        raise ValueError('Unapproved or unbounded TAF source')
    reader=csv.DictReader(io.StringIO(raw.decode('utf-8-sig'),newline=''))
    if tuple(reader.fieldnames or ())!=TAF_FIELDS:raise ValueError('Unexpected original TAF schema')
    station='K'+airport;valid=[];quarantine=set();counts=Counter();rows=0;unlocated=0
    for r in reader:
        rows+=1
        if rows>20000:raise ValueError('TAF row bound exceeded')
        if None in r or any(v is None or len(v)>10000 for v in r.values()):
            raise ValueError('TAF row shape not safely identifiable')
        if r['station']!=station:raise ValueError('Wrong station in original response')
        issued=issue_time(r['valid'])
        if issued is None:
            counts['UNRESOLVABLE_ISSUE_CLOCK']+=1;unlocated+=1;continue
        start=issue_time(r['fx_valid'])
        end=issue_time(r['fx_valid_end']) if r['fx_valid_end'] else None
        reason=None
        if not start:reason='UNRESOLVABLE_SEGMENT_START'
        elif r['fx_valid_end'] and (end is None or end<=start):reason='INVALID_SEGMENT_END'
        elif r['ftype'] not in KINDS:reason='UNRECOGNIZED_SEGMENT_KIND'
        elif r['is_amendment'] not in ('True','False') or r['is_tempo'] not in ('True','False'):
            reason='UNRECOGNIZED_SEGMENT_FLAGS'
        elif not r['product_id'].startswith(issued.strftime('%Y%m%d%H%M')+'-'):
            reason='PRODUCT_ID_ISSUE_MISMATCH'
        elif r['is_tempo']=='True' and r['ftype'] in ('Observation','Forecast'):
            reason='CONTRADICTORY_SEGMENT_CLASSIFICATION'
        if reason:
            counts[reason]+=1;quarantine.add(issued)
        else:valid.append((issued,r))
    # An unlocatable issue clock could be the newest product anywhere in the
    # source window. Abstain for the entire station-month in that case.
    accepted=[r for issued,r in valid if issued not in quarantine] if not unlocated else []
    groups={}
    if accepted:
        buf=io.StringIO(newline='');w=csv.DictWriter(buf,fieldnames=TAF_FIELDS)
        w.writeheader();w.writerows(accepted)
        groups,check=archive(buf.getvalue().encode('utf-8'))
        if check['invalid'] or check['rows']!=len(accepted):
            raise ValueError('Strict original TAF parser parity mismatch')
    index=index_archive_issues(groups)
    if not unlocated and quarantine:
        _,products=index.get(station,((),{}))
        for issued in quarantine:products[issued]=[('__QUARANTINED_ISSUE__',[])]
        index[station]=(tuple(sorted(products)),products)
    receipt={'sourceBytes':len(raw),'originalSha256':hashlib.sha256(raw).hexdigest(),
        'rows':rows,'validProducts':len(groups),'invalid':dict(counts),
        'schemaColumns':list(TAF_FIELDS),'sourceIssueTimeNotOriginalReceipt':True,
        'quarantinedIssueMinutes':len(quarantine),'unlocatableIssueRows':unlocated,
        'stationMonthQuarantined':bool(unlocated),'admittedRows':len(accepted)}
    return groups,index,receipt

def acquire(out):
    out.mkdir()
    receipts=[];attempts=[]
    def persist():
        write_json(out/'source-receipts.json',{'plannedRequests':len(ACTIVE_MONTHS)*len(AIRPORTS),
            'completedRequests':len(receipts),'records':receipts,'attempts':attempts,'customerReady':False})
    persist()
    for month in ACTIVE_MONTHS:
        first=date.fromisoformat(month+'-01')
        start=first-timedelta(days=2)
        end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=2)
        for airport in AIRPORTS:
            url=BASE+'?'+urlencode({'station':airport,'sts':start.isoformat()+'T00:00Z',
                'ets':end.isoformat()+'T00:00Z','fmt':'csv','tz':'UTC'})
            with urlopen(Request(url,headers={'User-Agent':'Travnr bounded retrospective TAF model research'}),timeout=45) as response:
                if response.status!=200:raise ValueError('TAF HTTP source unavailable')
                raw=response.read(LIMIT+1)
            attempt={'month':month,'airport':airport,'bytesRead':len(raw),
                'sha256OfBytesRead':hashlib.sha256(raw).hexdigest(),'status':'BYTES_RECEIVED_NOT_VALIDATED'}
            attempts.append(attempt);persist()
            if len(raw)>LIMIT:raise ValueError('TAF source exceeds bounded request')
            filename=month+'-'+airport+'.csv';(out/filename).write_bytes(raw)
            try:_,_,receipt=read_source(raw,airport)
            except (ValueError,UnicodeError,csv.Error) as exc:
                attempt['status']='SOURCE_SCHEMA_REFUSED';attempt['errorType']=type(exc).__name__
                persist();raise
            receipts.append({'month':month,'airport':airport,'file':filename,**receipt})
            attempt['status']='VALIDATED_ARCHIVE_OR_EXPLICIT_QUARANTINE';persist()
            print('TAF_SOURCE_RECEIPT',month,airport,json.dumps(receipt),flush=True)
    if len(receipts)!=21:raise ValueError('Incomplete source inventory')
    for months in (ACTIVE_MONTHS[:4],ACTIVE_MONTHS[4:5],ACTIVE_MONTHS[5:]):
        if not any(r['month'] in months and r['validProducts']>0 for r in receipts):
            raise ValueError('No usable source products in one scientific role before BTS acquisition')

def load_sources(root):
    receipt=json.loads((root/'source-receipts.json').read_text())
    rows=receipt['records'];expected={(m,a) for m in ACTIVE_MONTHS for a in AIRPORTS}
    if len(rows)!=21 or {(r['month'],r['airport']) for r in rows}!=expected:
        raise ValueError('Exact TAF station-month inventory required')
    sources={}
    for r in rows:
        filename=r['month']+'-'+r['airport']+'.csv'
        if r['file']!=filename:raise ValueError('Invalid source path')
        raw=(root/filename).read_bytes()
        g,idx,actual=read_source(raw,r['airport'])
        if any(r.get(k)!=v for k,v in actual.items()):raise ValueError('TAF original source readback mismatch')
        sources[r['month'],r['airport']]=(g,idx)
    return sources,receipt

def taf_features(groups,index,airport,scheduled):
    missing=[math.nan]*len(TAF_NAMES)
    if scheduled is None:return missing,'INVALID_SCHEDULE_CLOCK'
    clocks,products=index.get('K'+airport,((),{}))
    pos=bisect_right(clocks,scheduled-timedelta(minutes=150))-1
    if pos>=0 and any(pid=='__QUARANTINED_ISSUE__' for pid,_ in products[clocks[pos]]):
        return missing,'LATEST_ARCHIVE_ISSUE_QUARANTINED'
    r=select(groups,'K'+airport,scheduled,120,buffer_minutes=30,issued_index=index)
    if r['status']!='HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY':return missing,r['status']
    # The older coverage audit also allows an initial Observation group.
    # This experiment specifically admits only forecast groups, not observations.
    issue=issue_time(r['selectedIssuanceUtc'][:16].replace('T',' '))
    start=issue_time(r['selectedForecastStartUtc'][:16].replace('T',' '))
    products=index['K'+airport][1][issue]
    matches=[row for pid,rows in products if hashlib.sha256(pid.encode()).hexdigest()==r['productIdSha256']
             for t,_,row in rows if t==start and row['ftype']=='Forecast' and row['is_tempo']=='False']
    if len(matches)!=1:return missing,'NOT_UNAMBIGUOUS_FORECAST_GROUP'
    age=(scheduled-timedelta(minutes=150)-issue).total_seconds()/3600
    if not 0<=age<=30:return missing,'STALE_OR_FUTURE_FORECAST_ISSUE'
    v=r['featureValues']
    def val(k):
        x=v[k];return float(x) if x is not None else math.nan
    return [val('windKnots'),val('windGustKnots'),val('visibilityMilesLowerBound'),
            val('ceilingFeetProxy'),float(v['rawSixPlusVisibility']),age],'BOUNDED_FORECAST_PROXY_ONLY'

def vectors(schedules,sources):
    if list(schedules.columns)!=['date','origin','localMinute']:raise ValueError('Schedule-only columns required')
    values=np.full((len(schedules),len(TAF_NAMES)),np.nan,dtype=np.float32);states=Counter()
    @lru_cache(maxsize=65536)
    def context(day,airport,minute):
        source=sources.get((day[:7],airport))
        if source is None:return [math.nan]*len(TAF_NAMES),'UNSUPPORTED_ORIGIN'
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',airport)
        return taf_features(*source,airport,scheduled)
    for i,r in enumerate(schedules.itertuples(index=False)):
        if r.date[:7] not in ACTIVE_MONTHS:states['UNUSED_Q2_SOURCE_ROWS']+=1;continue
        row,status=context(r.date,r.origin,int(r.localMinute))
        values[i]=row;states[status]+=1
    return values,dict(states)

def run_target(d,base,network,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    for m in known.values():binary_labels(d.loc[m,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index) or network.shape!=(len(d),len(TAF_NAMES)) or np.isinf(network).any():
        raise ValueError('Aligned original FAA and network features required')
    sets={VARIANTS[0]:base,VARIANTS[1]:pd.concat([base,pd.DataFrame(network,index=base.index,columns=TAF_NAMES)],axis=1)}
    dev=d.loc[masks['development']];good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    models={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for v,x in sets.items():
            k=alg+'_'+v;r,p=fit_candidate(x,d,target,alg,masks,known,out)
            models[k]=r;pred[k]=p
            receipts.append({'target':target,'candidate':k,'fitRows':r['fitRows'],
              'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,k,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for v in VARIANTS:
        k='MEAN_'+v;pred[k]=fixed_mean(pred['LightGBM_'+v],pred['CatBoost_'+v])
        ensembles[k]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[k][good])}
    paired={a:paired_day_ci(days,y,pred[a+'_'+VARIANTS[0]][good],pred[a+'_'+VARIANTS[1]][good]) for a in (*ALGORITHMS,'MEAN')}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    present=np.isfinite(network[masks['development'],-1])
    sub={}
    for name,sel in [('bounded_forecast',present),('unknown_or_unavailable_forecast',~present)]:
        k=sel&good
        sub[name]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
          'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'tafCoverageByRole':{k:{'scheduledRows':int(v.sum()),'boundedForecast':int((v&np.isfinite(network[:,-1])).sum()),
         'anyFiniteForecastField':int((v&np.isfinite(network).any(axis=1)).sum())} for k,v in masks.items()},
      'pairedTafMinusCurrentBrier':paired,'tafCoverageSubgroups':sub,
      'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
      'customerReady':False}
    write_json(out/'target-report.json',report)
    return report


def run(a):
    sources,receipts=load_sources(a.taf)
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original peer FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original matched cohort changed')
    idx,census=original_faa_index(pd.read_parquet(a.events),pd.read_parquet(a.plans))
    a.out.mkdir()
    start=time.perf_counter()
    origin,current,states=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'current-private.npz';np.savez_compressed(vp,origin=origin,network=current)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Previous exact network fingerprint changed')
    taf,status=vectors(d[['date','origin','localMinute']],sources)
    masks,_=roles(d,'cancellation')
    if any(not np.isfinite(taf[mask,-1]).any() for mask in masks.values()):
        raise ValueError('No bounded forecast coverage in one or more scientific roles; no fit')
    tp=a.out/'taf-private.npz';np.savez_compressed(tp,taf=taf)
    source_seconds=time.perf_counter()-start
    write_json(a.out/'source-audit.json',{'cohortSha256':EXPECTED_COHORT,'originalFAA':source,
        'originalTAF':receipts,'currentVectorSha256':sha(vp),'tafVectorSha256':sha(tp),
        'tafStatusCounts':status,'sourceSeconds':source_seconds,'tafFeatureNames':list(TAF_NAMES),
        'sourceCutoffBufferMinutes':30,'historicalReceiverReceiptVerified':False,'customerReady':False})
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(origin,index=d.index,columns=FAA),
        pd.DataFrame(current,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,taf,t,a.out/t) for t in HEADS}
        results={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-origin-taf-forecast-ablation-v1','sourceCohortSha256':EXPECTED_COHORT,
        'originalSourceRows':len(d),'actualModelFitCount':sum(v['actualModelFitCount'] for v in results.values()),
        'variants':dict(zip(VARIANTS,(33,39))),'tafFeatureNames':list(TAF_NAMES),'parallelTargetWorkers':2,
        'currentVectorSha256':sha(vp),'tafVectorSha256':sha(tp),'sourceSeconds':source_seconds,
        'fitEvaluationWallSeconds':time.perf_counter()-start,'q2OutcomesUsedForFitOrEvaluation':False,
        'independentHoldoutEvaluated':False,'historicalReceiverReceiptVerified':False,
        'customerReady':False,'promotionAllowed':False,'targets':results}
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('ORIGIN_TAF_EIGHT_FITS',json.dumps({'fits':8,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest='mode',required=True)
    s=sub.add_parser('acquire');s.add_argument('out',type=Path)
    s=sub.add_parser('fit')
    for k in ('cohort','events','plans','taf','out'):s.add_argument(k,type=Path)
    a=p.parse_args()
    if a.mode=='acquire':acquire(a.out)
    else:run(a)
