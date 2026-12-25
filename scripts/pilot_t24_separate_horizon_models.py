#!/usr/bin/env python3
"""Separate T1440 research horizon; historical retained FAA/SPC issue proxies only.
Copied previous feature kernels with only fixed horizon cutoff changes; no prior study rewrite.
"""
import argparse,bisect,json,time,math
from pathlib import Path
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pandas as pd
from pilot_spc_outlook_models import (SPC_FIELDS,vectors,ACTIVE_MONTHS,
    source_local_to_utc,FAA,FIELDS,NAMES,HEADS,EXPECTED_COHORT,cohort,sha,verify,
    original_faa_index,build_vectors,qualify_corrected,CORRECTED_SHA,PREVIOUS_NETWORK_SHA,
    roles,fit_candidate,fixed_mean,ALGORITHMS,write_json,binary_labels,metrics,paired_day_ci,
    evaluate_all_scheduled_review_budget)
from pilot_spc_context_models import load_archive,source_coverage,ARCHIVE_MANIFEST_SHA,ORIGINAL_SPC_VECTOR_SHA,ARCHIVE_SHA
from pilot_six_hub_faa import HUBS,FEATURES,need,epoch
from pilot_faa_plan_conflict_models import plan_conflicts,PLAN_FIELDS
from pilot_spc_issue_delay_models import EXPECTED_BASELINE
BASE='T120'
CHALLENGER='T1440'
VARIANTS=(BASE,CHALLENGER)

def t24_airport_features(index,airport,scheduled):
 need(airport in HUBS,'Unknown source station/horizon')
 if scheduled is None:return [math.nan]*len(FEATURES),'UNQUALIFIED_SCHEDULE_CLOCK'
 limit=epoch(scheduled)-1470*60
 service=epoch(scheduled)
 # Only ambiguous source minutes signed BEFORE this horizon's 30-min
 # buffered cutoff may alter the data. During the 24h evidence window
 # refuse the full 12-number FAA vector rather than invent an action.
 conflicts=index[airport].get('ambiguousSourceMinutes',[])
 if bisect.bisect_right(conflicts,limit)>bisect.bisect_left(conflicts,limit-24*3600):
  return [math.nan]*len(FEATURES),'AMBIGUOUS_FAA_SIGNATURE_MINUTE_QUARANTINED'
 e=index[airport]['events']
 ticks=index[airport]['issueTimes']
 k=bisect.bisect_right(ticks,limit)
 lo=bisect.bisect_left(ticks,limit-24*3600)
 recent=e[lo:k]
 # Same-day original archive incompleteness remains explicit, even when count 0.
 last=e[k-1] if k else None
 recent_programs=[x for x in recent if x['family'] in ('GS','GDP')]
 all_count=float(len(recent))
 countgs=float(sum(x['family']=='GS' for x in recent))
 countgdp=float(sum(x['family']=='GDP' for x in recent))
 countdly=float(sum(x['family'] in ('ARR','SCH') for x in recent))
 countwx=float(sum(x['wx']>=.5 for x in recent if math.isfinite(x['wx'])))
 countstaff=float(sum(x['staff']>=.5 for x in recent if math.isfinite(x['staff'])))
 lastage=(limit-last['issue'])/3600 if last else math.nan
 selected={}
 for fam in ('GS','GDP'):
  # Only earlier issued and explicitly bounded validity can qualify even
  # as a historical proxy. No matching notices => UNKNOWN, not zero.
  ok=[x for x in e[:k] if x['family']==fam and x['kind'] in ('on','cnx','prop')
     and x['start'] is not None and x['end'] is not None and
     x['start']<=service<=x['end']]
  if ok:
   q=ok[-1]
   selected[fam]=0. if q['kind']=='cnx' else .5 if q['kind']=='prop' else 1.
  else:selected[fam]=math.nan
 valid=[x for x in e[:k] if x['start'] is not None and x['end'] is not None
    and x['start']<=service<=x['end'] and math.isfinite(x['avg'])]
 avg=valid[-1]['avg'] if valid else math.nan
 plans=index[airport]['plans']
 pk=bisect.bisect_right(index[airport]['planTimes'],limit)
 latestplan=plans[pk-1] if pk else None
 if latestplan and limit-latestplan['issue']<=18*3600:
  level=latestplan['level']
  planage=(limit-latestplan['issue'])/3600
 else:
  level=planage=math.nan
 ret=[all_count,countgs,countgdp,countdly,countwx,countstaff,lastage,
  selected['GS'],selected['GDP'],avg,level,planage]
 need(len(ret)==len(FEATURES) and all(math.isfinite(x) or math.isnan(x) for x in ret),
  'Invalid feature values')
 status='SIGNED_ARCHIVE_NOTICE_WITHIN_24H' if recent else 'NO_RECENT_ARCHIVED_NOTICE_UNKNOWN_RESTRICTIONS'
 return ret,status
def t24_network_features(index,origin,scheduled):
    if origin not in HUBS:raise ValueError('Unknown origin')
    if scheduled is None:return [math.nan]*len(NAMES),'INVALID_SCHEDULE_CLOCK'
    cutoff=epoch(scheduled)-1470*60
    lower=cutoff-24*3600
    groups=[];quarantined=0
    for airport in HUBS:
        if airport==origin:continue
        src=index[airport];conflicts=src['ambiguousSourceMinutes']
        if bisect.bisect_right(conflicts,cutoff)>bisect.bisect_left(conflicts,lower):
            quarantined+=1;continue
        ticks=src['issueTimes'];lo=bisect.bisect_left(ticks,lower);hi=bisect.bisect_right(ticks,cutoff)
        if lo==hi:continue
        rows=src['events'][lo:hi]
        # Counts describe retained notices only, not absence/presence of active restrictions.
        groups.append((len(rows),sum(r['family']=='GS' for r in rows),
            sum(r['family']=='GDP' for r in rows),
            sum(math.isfinite(r['wx']) and r['wx']>=.5 for r in rows),
            sum(math.isfinite(r['staff']) and r['staff']>=.5 for r in rows),ticks[hi-1]))
    if not groups:return [0.,float(quarantined)]+[math.nan]*10,'NO_UNAMBIGUOUS_PEER_NOTICE_UNKNOWN'
    result=[float(len(groups)),float(quarantined)]
    result.extend(float(sum(g[i] for g in groups)) for i in range(5))
    result.extend(float(sum(g[i]>0 for g in groups)) for i in (1,2,3))
    result.extend([(cutoff-max(g[5] for g in groups))/3600,float(max(g[0] for g in groups))])
    if len(result)!=len(NAMES) or not all(math.isfinite(v) for v in result):
        raise ValueError('Network feature contract')
    return result,'RETAINED_PEER_NOTICE_PROXY_ONLY'

def t24_plan_conflicted(idx,conflicts,airport,scheduled):
    if scheduled is None:return False
    cutoff=epoch(scheduled)-1470*60
    ticks=idx[airport]['planTimes'];pos=bisect.bisect_right(ticks,cutoff)-1
    if pos<0 or cutoff-ticks[pos]>18*3600:return False
    latest=ticks[pos];c=conflicts[airport];i=bisect.bisect_left(c,latest)
    return i<len(c) and c[i]==latest

def t24_spc_value(index,scheduled):
    if scheduled is None:return [np.nan]*3
    t=scheduled.timestamp();cut=t-1470*60
    times,rows=index
    a=bisect.bisect_left(times,cut-24*3600);b=bisect.bisect_right(times,cut)
    candidates=[r for r in rows[a:b] if r[1]<=t<r[2]]
    if not candidates:return [np.nan]*3
    latest=max(r[0] for r in candidates)
    # A point archive contains overlapping categorical polygons, not a complete
    # issue-cycle inventory; max only among retained positive rows of same issue.
    # No absence/clear or latest authoritative outlook claim.
    return [max(r[3] for r in candidates if r[0]==latest),(cut-latest)/3600,len(set(r[0] for r in candidates))]
def build_t24(schedule,index,spc,conflicts):
    if list(schedule.columns)!=['date','origin','localMinute']:
        raise ValueError('Outcome-free schedule columns only')
    a=np.full((len(schedule),len(FAA)),np.nan,dtype=np.float32)
    b=np.full((len(schedule),len(NAMES)),np.nan,dtype=np.float32)
    c=np.full((len(schedule),len(SPC_FIELDS)),np.nan,dtype=np.float32)
    positions=[list(FAA).index(k) for k in PLAN_FIELDS]
    @lru_cache(maxsize=65536)
    def compute(day,apt,minute):
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt)
        origin,_=t24_airport_features(index,apt,scheduled)
        if t24_plan_conflicted(index,conflicts,apt,scheduled):
            for p in positions:origin[p]=math.nan
        network,_=t24_network_features(index,apt,scheduled)
        return origin,network,t24_spc_value(spc[apt],scheduled)
    for i,row in enumerate(schedule.itertuples(index=False)):
        if row.date[:7] in ACTIVE_MONTHS:
            a[i],b[i],c[i]=compute(row.date,row.origin,int(row.localMinute))
    return a,b,c

def run_target(d,sets,target,out,expected=None):
    out.mkdir()
    masks,known=roles(d,target)
    if list(sets)!=list(VARIANTS) or any(list(x.columns)!=list(FIELDS)+list(FAA)+list(NAMES)+list(SPC_FIELDS) or not x.index.equals(d.index) for x in sets.values()):
        raise ValueError('Exact same-flight 36-column T120 and T1440 inputs required')
    for x in sets.values():
        if np.isinf(x[list(FAA)+list(NAMES)+list(SPC_FIELDS)].to_numpy()).any():
            raise ValueError('Nonfinite feature')
    variants=VARIANTS
    dev=d.loc[masks['development']];good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    models={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for v,x in sets.items():
            key=alg+'_'+v
            r,p=fit_candidate(x,d,target,alg,masks,known,out)
            models[key]=r;pred[key]=p
            receipts.append({'target':target,'candidate':key,'fitRows':r['fitRows'],
                'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,key,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for v in variants:
        key='MEAN_'+v
        pred[key]=fixed_mean(pred['LightGBM_'+v],pred['CatBoost_'+v])
        ensembles[key]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[key][good])}
    paired={v:{a:paired_day_ci(days,y,pred[a+'_'+BASE][good],pred[a+'_'+v][good])
               for a in (*ALGORITHMS,'MEAN')} for v in variants[1:]}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    sub={}
    for v in VARIANTS:
        present=np.isfinite(sets[v][SPC_FIELDS[0]].to_numpy()[masks['development']])
        sub[v]={}
        for label,sel in [('positive_archive_candidate',present),('missing_positive_archive_candidate',~present)]:
            k=sel&good
            sub[v][label]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
               'metrics':{a:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k]) for a,p in pred.items()} if k.any() else {}}
    capacity=evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred)
    if expected is not None:
        actual=ensembles['MEAN_'+BASE]['developmentCalibrated']['brier']
        captured=capacity['capacities']['0.1']['models']['MEAN_'+BASE]['caughtKnownEvents']
        if abs(actual-expected[0])>1e-8 or captured!=expected[1]:
            raise ValueError('Exact original comparator did not reproduce')
    report={'target':target,'actualModelFitCount':len(receipts),'models':models,'fixedEnsembles':ensembles,
        'originalComparatorReproduced':expected is not None,
        'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},'scheduledRowsByRole':{k:int(v.sum()) for k,v in masks.items()},
        'pairedChallengerMinusOriginBrier':paired,'coverageSubgroups':sub,
        'allScheduledAdvisorCapacity':capacity,
        'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    idx=load_archive(a.archive)
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    plans=pd.read_parquet(a.plans)
    faa_index,_=original_faa_index(pd.read_parquet(a.events),plans)
    schedule=d[['date','origin','localMinute']]
    a.out.mkdir()
    origin,network,_=build_vectors(schedule,faa_index)
    vp=a.out/'old-private.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Original comparator fingerprint changed')
    fixed,_=qualify_corrected(schedule,origin,network,faa_index,plans,a.out)
    original=vectors(schedule,idx)
    p=a.out/'spc-origin-private.npy';np.save(p,original,allow_pickle=False)
    if sha(p)!=ORIGINAL_SPC_VECTOR_SHA:raise ValueError('Original origin SPC comparator changed')
    f24,n24,s24=build_t24(schedule,faa_index,idx,plan_conflicts(plans))
    mask,_=roles(d,'cancellation')
    coverage=source_coverage(mask,{BASE:original,CHALLENGER:s24})
    old=np.column_stack([fixed,network,original])
    new=np.column_stack([f24,n24,s24])
    changed=~np.all((old==new)|(np.isnan(old)&np.isnan(new)),axis=1)
    changes={k:int((m&changed).sum()) for k,m in mask.items()}
    p=a.out/'t24-private.npz';np.savez_compressed(p,origin=f24,network=n24,spc=s24)
    audit={'cohortSha256':EXPECTED_COHORT,'correctedVectorSha256':CORRECTED_SHA,
        'spcOriginVectorSha256':ORIGINAL_SPC_VECTOR_SHA,'t24VectorSha256':sha(p),
        'sourceArtifactId':17832680408,'sourceManifestSha256':ARCHIVE_MANIFEST_SHA,
        'originalArchiveSha256ByAirport':ARCHIVE_SHA,'positiveArchiveRowsByRole':coverage,
        'changedRowsByRole':changes,'sourceSelectionUsesOutcomes':False,
        'predictionHorizonMinutes':[120,1440],'assumedPublicationBufferMinutes':30,
        'noAdditionalSpcSourceRequests':True,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    report={'schema':'travnr-pilot-t24-separate-horizon-research-v1','actualModelFitCount':0,
        'variants':{v:36 for v in VARIANTS},'sourceAudit':audit,
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    if not all(changes[k]>=100 for k in changes) or any(n<100 for v in coverage.values() for n in v.values()):
        report['status']='SOURCE_COVERAGE_OR_VARIATION_HOLD_NO_FIT'
        write_json(a.out/'report.json',report);return
    sets={v:pd.concat([d[list(FIELDS)],pd.DataFrame(z,index=d.index,columns=list(FAA)+list(NAMES)+list(SPC_FIELDS))],axis=1)
          for v,z in [(BASE,old),(CHALLENGER,new)]}
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,sets,t,a.out/t,EXPECTED_BASELINE[t]) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report.update(actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),targets=targets,
        fitEvaluationWallSeconds=time.perf_counter()-start,status='MATCHED_T1440_SEPARATE_HORIZON_RESEARCH')
    if report['actualModelFitCount']!=8:raise ValueError('Incomplete actual fits')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','archive','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
