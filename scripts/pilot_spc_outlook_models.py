#!/usr/bin/env python3
"""New day-1 SPC archive research; positive retained polygons are NOT verified current risk.
Public point archive and explicit product issue clocks, never historical receiver receipts.
"""
import argparse,bisect,json,time,os,urllib.request,urllib.parse,datetime as dt
from collections import Counter
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import numpy as np,pandas as pd
from pilot_faa_plan_conflict_models import (HUBS,FAA,HEADS,NAMES,EXPECTED_COHORT,cohort,source_local_to_utc,
 original_faa_index,build_vectors,sha,verify,roles,fit_candidate,fixed_mean,ALGORITHMS,write_json,FIELDS,
 binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,ACTIVE_MONTHS)
from pilot_corrected_joint_state_models import qualify_corrected,CORRECTED_SHA
from pilot_faa_destination_models import PREVIOUS_NETWORK_SHA
# Observed NOAA original METAR station coordinates, artifact 17831286507 SHA pinned in governance.
COORDS={'ATL':(33.6297,-84.4422),'DEN':(39.8466,-104.6562),'DFW':(32.8974,-97.022),
 'LAX':(33.9382,-118.3866),'ORD':(41.9602,-87.9316),'STL':(38.7525,-90.3734)}
RANK={'TSTM':1,'MRGL':2,'SLGT':3,'ENH':4,'MDT':5,'HIGH':6}
SPC_FIELDS=('spc_latest_retained_positive_category','spc_latest_retained_issue_age_hours','spc_retained_applicable_issue_count24')
VARIANTS=('CORRECTED_33','CORRECTED_SPC_36')
MAX=8*1024*1024
def clock(v):
    if not isinstance(v,str):return None
    try:
        x=dt.datetime.fromisoformat(v.replace('Z','+00:00'))
        if x.tzinfo is None or x.utcoffset()!=dt.timedelta(0):return None
        return x.timestamp()
    except (ValueError,OverflowError):return None
def decode(raw):
    d=json.loads(raw)
    if not isinstance(d,dict) or not isinstance(d.get('outlooks'),list) or len(d['outlooks'])>100000:
        raise ValueError('Unexpected bounded SPC point archive')
    counts=Counter();rows=set()
    for r in d['outlooks']:
        if not isinstance(r,dict):counts['malformed']+=1;continue
        i,a,b=[clock(r.get(k)) for k in ('utc_product_issue','utc_issue','utc_expire')]
        cat=RANK.get(str(r.get('threshold','')).upper())
        if i is None or a is None or b is None or b<=a or i>=b or cat is None:
            counts['unqualified']+=1;continue
        if dt.datetime.fromtimestamp(i,dt.timezone.utc).strftime('%Y-%m') not in ACTIVE_MONTHS and dt.datetime.fromtimestamp(b,dt.timezone.utc).strftime('%Y-%m') not in ACTIVE_MONTHS:
            counts['outside_research_months']+=1;continue
        rows.add((i,a,b,cat))
    ordered=sorted(rows)
    return ([r[0] for r in ordered],ordered),{'rawRows':len(d['outlooks']),'retainedDistinctPositiveRows':len(rows),'quarantined':dict(counts)}
def acquire(out):
    out.mkdir()
    def one(apt):
        lat,lon=COORDS[apt]
        url='https://mesonet.agron.iastate.edu/json/spcoutlook.py?'+urllib.parse.urlencode({'lat':lat,'lon':lon,'day':1,'last':0,'cat':'CATEGORICAL'})
        started=dt.datetime.now(dt.timezone.utc).isoformat()
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'TravnrPilot-Research/0.1 bounded SPC archive','Accept':'application/json'}),timeout=45) as r:
                if r.status!=200:raise ValueError('SPC HTTP non200')
                body=r.read(MAX+1)
            received=dt.datetime.now(dt.timezone.utc).isoformat()
            if not body or len(body)>MAX:raise ValueError('SPC bounded original limit')
            path=out/(apt+'.json')
            with path.open('xb') as fp:fp.write(body);fp.flush();os.fsync(fp.fileno())
            durable=dt.datetime.now(dt.timezone.utc).isoformat()
            index,census=decode(path.read_bytes())
            return apt,{'status':'ORIGINAL_ARCHIVE_RETAINED','url':url,'startedUtc':started,'receivedUtc':received,'durableUtc':durable,
                'bytes':len(body),'sha256':sha(path),**census}
        except (OSError,ValueError,TimeoutError) as e:
            return apt,{'status':'SOURCE_HOLD','url':url,'errorType':type(e).__name__,'startedUtc':started}
    with ThreadPoolExecutor(max_workers=2) as pool:result=dict(pool.map(one,sorted(COORDS)))
    ready=all(r['status']=='ORIGINAL_ARCHIVE_RETAINED' and r['retainedDistinctPositiveRows']>0 for r in result.values())
    report={'schema':'travnr-pilot-spc-point-archive-v1','perAirport':result,'readyForBoundedMatchedResearch':ready,
      'historicalReceiverReceiptVerified':False,'absenceMeansNoRisk':False,'customerReady':False}
    write_json(out/'source-preflight.json',report)
    print('SPC_SOURCE_PREFLIGHT',json.dumps(report),flush=True)
    return report
def value(index,scheduled):
    if scheduled is None:return [np.nan]*3
    t=scheduled.timestamp();cut=t-150*60
    times,rows=index
    a=bisect.bisect_left(times,cut-24*3600);b=bisect.bisect_right(times,cut)
    candidates=[r for r in rows[a:b] if r[1]<=t<r[2]]
    if not candidates:return [np.nan]*3
    latest=max(r[0] for r in candidates)
    # A point archive contains overlapping categorical polygons, not a complete
    # issue-cycle inventory; max only among retained positive rows of same issue.
    # No absence/clear or latest authoritative outlook claim.
    return [max(r[3] for r in candidates if r[0]==latest),(cut-latest)/3600,len(set(r[0] for r in candidates))]
def vectors(schedule,index):
    if list(schedule.columns)!=['date','origin','localMinute']:raise ValueError('Outcome-free source schedule required')
    out=np.full((len(schedule),3),np.nan,dtype=np.float32)
    @lru_cache(maxsize=65536)
    def compute(day,apt,minute):
        t=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt)
        return value(index[apt],t)
    for i,r in enumerate(schedule.itertuples(index=False)):
        if r.date[:7] in ACTIVE_MONTHS:out[i]=compute(r.date,r.origin,int(r.localMinute))
    return out

def run_target(d,base,features,target,out):
    out.mkdir()
    masks,known=roles(d,target)
    for m in known.values():binary_labels(d.loc[m,target].to_numpy())
    if list(base.columns)!=list(FIELDS)+list(FAA)+list(NAMES) or not base.index.equals(d.index) or features.shape!=(len(d),len(SPC_FIELDS)) or np.isinf(features).any():
        raise ValueError('Aligned original FAA and network features required')
    flagged=np.isfinite(features[:,0])
    if not np.array_equal(np.isfinite(features),np.repeat(flagged[:,None],len(SPC_FIELDS),axis=1)):raise ValueError('Incomplete SPC source row')
    sets={VARIANTS[0]:base,VARIANTS[1]:pd.concat([base,pd.DataFrame(features,index=base.index,columns=SPC_FIELDS)],axis=1)}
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
    changed=flagged
    present=changed[masks['development']]
    sub={}
    for name,sel in [('positive_archive_candidate',present),('unpositive_archive_candidate',~present)]:
        k=sel&good
        sub[name]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
          'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
      'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
      'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
      'positiveArchiveRowsByRole':{k:int((v&changed).sum()) for k,v in masks.items()},
      'pairedSpcMinusCorrectedBrier':paired,'spcCoverageSubgroups':sub,
      'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
      'customerReady':False}
    write_json(out/'target-report.json',report)
    return report


def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    manifest=json.loads((a.archive/'source-preflight.json').read_text())
    if not manifest['readyForBoundedMatchedResearch'] or set(manifest['perAirport'])!=set(COORDS):raise ValueError('SPC source scope incomplete')
    index={}
    for apt,entry in manifest['perAirport'].items():
        path=a.archive/(apt+'.json')
        if path.stat().st_size!=entry['bytes'] or sha(path)!=entry['sha256']:raise ValueError('SPC original changed')
        index[apt],census=decode(path.read_bytes())
        if census['retainedDistinctPositiveRows']!=entry['retainedDistinctPositiveRows']:raise ValueError('SPC census changed')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    plans=pd.read_parquet(a.plans);idx,_=original_faa_index(pd.read_parquet(a.events),plans)
    schedule=d[['date','origin','localMinute']]
    a.out.mkdir()
    origin,network,states=build_vectors(schedule,idx)
    vp=a.out/'old-private.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original comparator fingerprint changed')
    fixed,counts=qualify_corrected(schedule,origin,network,idx,plans,a.out)
    features=vectors(schedule,index)
    mask,_=roles(d,'cancellation')
    coverage={k:int((v&np.isfinite(features[:,0])).sum()) for k,v in mask.items()}
    path=a.out/'spc-private.npy';np.save(path,features,allow_pickle=False)
    audit={'cohortSha256':EXPECTED_COHORT,'correctedVectorSha256':CORRECTED_SHA,'spcVectorSha256':sha(path),
      'positiveArchiveRowsByRole':coverage,'sourceSelectionUsesOutcomes':False,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    report={'schema':'travnr-pilot-spc-archive-ablation-v1','actualModelFitCount':0,'variants':dict(zip(VARIANTS,(33,36))),
       'sourceAudit':audit,'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
       'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    # Predeclared modest coverage floor: avoid expensive fits for negligible signal.
    if any(n<100 for n in coverage.values()):
        report['status']='INSUFFICIENT_POSITIVE_ARCHIVE_COVERAGE_NO_FIT';write_json(a.out/'report.json',report);return
    base=pd.concat([d[list(FIELDS)],pd.DataFrame(fixed,index=d.index,columns=FAA),pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,features,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report.update(actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),targets=targets,
        fitEvaluationWallSeconds=time.perf_counter()-start,status='MATCHED_SPC_ARCHIVE_COMPARISON')
    if report['actualModelFitCount']!=8:raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)
if __name__=='__main__':
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest='mode',required=True)
    q=sub.add_parser('source');q.add_argument('out',type=Path)
    q=sub.add_parser('fit')
    for k in ('cohort','events','plans','archive','out'):q.add_argument(k,type=Path)
    a=p.parse_args()
    if a.mode=='source':acquire(a.out)
    else:run(a)
