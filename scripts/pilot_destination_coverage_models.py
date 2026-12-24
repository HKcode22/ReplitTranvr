#!/usr/bin/env python3
"""Bounded destination-weather coverage ablation on the same historical cohort.
Selection uses only training schedule counts, never target labels. Archive
observation time is a proxy; no independent original receiver or live claims.
"""
import argparse, hashlib, json, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date,timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request
import numpy as np
import pandas as pd
from pilot_six_hub_methistory import (HUBS, MONTHS, COLUMNS, WX as RAW_WX,
    cohort, source_local_to_utc, weather_features, need)
from metar_history_study import parse_observations
from weather_archive_probe import retrieve
from pilot_six_hub_joint_faa_metar import qualify,check_arrays,frame,sha,HEADS,FAA,WX
from pilot_source_evolution_models import roles,fit_candidate,fixed_mean,ALGORITHMS
from pilot_destination_earlier_models import write_json
from compare_family_catboost import FIELDS,binary_labels,metrics,paired_day_ci
from review_budget import evaluate_all_scheduled_review_budget

# Fixed US airport/network allowlist; choose up to twelve by 2025 schedule count.
# IEM metadata: https://mesonet.agron.iastate.edu/sites/networks.php
NETWORKS={'BOS':'MA_ASOS','JFK':'NY_ASOS','LGA':'NY_ASOS','EWR':'NJ_ASOS',
 'SFO':'CA_ASOS','SEA':'WA_ASOS','PHX':'AZ_ASOS','LAS':'NV_ASOS',
 'MSP':'MN_ASOS','DTW':'MI_ASOS','MCO':'FL_ASOS','CLT':'NC_ASOS',
 'IAH':'TX_ASOS','MIA':'FL_ASOS','BWI':'MD_ASOS','PHL':'PA_ASOS',
 'DCA':'VA_ASOS','SAN':'CA_ASOS','SLC':'UT_ASOS','BNA':'TN_ASOS',
 'IAD':'VA_ASOS','FLL':'FL_ASOS','HOU':'TX_ASOS','MDW':'IL_ASOS'}
ACTIVE_MONTHS=MONTHS[:7]
MAX_EXTRA=12
PREVIOUS_COHORT='0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac'
VARIANTS=('SIX_STATION_DEST','EXPANDED_DEST')
DEST_COLUMNS=['dest_'+k for k in COLUMNS]

def choose_destinations(schedules):
    # Only this two-column input can affect station choice.
    if list(schedules.columns)!=['date','dest']:
        raise ValueError('Destination selection must receive only schedule date and airport')
    train=schedules.loc[schedules.date.str[:7].isin(MONTHS[:4]),'dest']
    counts=Counter(x for x in train if x in NETWORKS and x not in HUBS)
    return dict(sorted(counts.items(),key=lambda p:(-p[1],p[0]))[:MAX_EXTRA])

def fetch_extra(month,airport):
    need(month in ACTIVE_MONTHS and airport in NETWORKS and airport not in HUBS,
         'Extra destination source scope')
    first=date.fromisoformat(month+'-01');start=first-timedelta(days=1)
    end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=1)
    params=[('network',NETWORKS[airport]),('station',airport),
        *[('data',k) for k in RAW_WX],
        ('year1',start.year),('month1',start.month),('day1',start.day),
        ('year2',end.year),('month2',end.month),('day2',end.day),
        ('tz','Etc/UTC'),('format','onlycomma'),('latlon','no'),('elev','no'),
        ('missing','M'),('trace','T'),('direct','no'),('report_type','3'),('report_type','4')]
    url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+urlencode(params)
    data=retrieve(Request(url,headers={'User-Agent':'Travnr bounded destination coverage research'}))
    index,stats=parse_observations(data,airport)
    need(stats['timestamps']>0 and len(data)>100,'No usable original extra destination data')
    return index,{'airport':airport,'month':month,'network':NETWORKS[airport],
        'url':url,'sourceSha256':hashlib.sha256(data).hexdigest(),'originalBytes':len(data),
        **stats,'historicalReceiverTimeQualified':False}

def expand_vectors(schedules,restricted,indexes):
    # Reuse six-station features byte-for-byte and never use arrival or outcome time.
    expected=['date','origin','dest','localMinute']
    if list(schedules.columns)!=expected or restricted.shape!=(len(schedules),len(COLUMNS)) or restricted.dtype.kind!='f' or np.isinf(restricted).any():
        raise ValueError('Matched schedule-only destination vectors required')
    expanded=restricted.copy()
    extra=Counter()
    for i,row in enumerate(schedules.itertuples(index=False)):
        if row.dest in HUBS or row.date[:7] not in ACTIVE_MONTHS:continue
        idx=indexes.get((row.date[:7],row.dest))
        if idx is None:continue
        if not np.isnan(restricted[i]).all():raise ValueError('Unexpected restricted destination source')
        minute=int(row.localMinute)
        sched=source_local_to_utc(row.date,f'{minute//60:02d}{minute%60:02d}',row.origin)
        values,status=weather_features(idx,sched,120)
        expanded[i]=values
        extra[status]+=1
    if np.any(np.isfinite(restricted)&~np.isfinite(expanded)):
        raise ValueError('Expanded coverage cannot remove incumbent observations')
    return expanded,dict(extra)

def coverage_by_role(d,restricted,expanded,target):
    m,_=roles(d,target)
    a=np.isfinite(restricted).any(axis=1);b=np.isfinite(expanded).any(axis=1)
    return {k:{'scheduledRows':int(v.sum()),'restrictedPresent':int((v&a).sum()),
        'expandedPresent':int((v&b).sum()),'newlyCovered':int((v&b&~a).sum())}
        for k,v in m.items()}

def run_target(d,base,restricted,expanded,target,out):
    out.mkdir()
    mask,known=roles(d,target)
    for v in known.values():binary_labels(d.loc[v,target].to_numpy())
    dev=d.loc[mask['development']]
    good=dev[target].notna().to_numpy()
    y=binary_labels(dev.loc[good,target].to_numpy());days=dev.date.to_numpy()[good]
    labels=[None if pd.isna(v) else int(v) for v in dev[target]]
    sets={k:pd.concat([base,pd.DataFrame(v,columns=DEST_COLUMNS,index=base.index)],axis=1)
        for k,v in zip(VARIANTS,(restricted,expanded))}
    if any(x.shape[1]!=57 or not x.columns.is_unique for x in sets.values()):
        raise ValueError('Both candidates require the identical 57 columns')
    results={};pred={};receipts=[]
    for alg in ALGORITHMS:
        for variant,x in sets.items():
            k=alg+'_'+variant
            r,p=fit_candidate(x,d,target,alg,mask,known,out)
            results[k]=r;pred[k]=p
            receipts.append({'target':target,'candidate':k,'fitRows':r['fitRows'],
                'fitSeconds':r['fitSeconds'],'modelSha256RunnerOnly':r['modelSha256RunnerOnly']})
            write_json(out/'partial-fit-receipts.json',{'actualCompletedFitCount':len(receipts),'fits':receipts,'customerReady':False})
            print('ACTUAL_ML_FIT',target,k,r['fitRows'],r['fitSeconds'],flush=True)
    ensembles={}
    for variant in VARIANTS:
        k='MEAN_'+variant
        pred[k]=fixed_mean(pred['LightGBM_'+variant],pred['CatBoost_'+variant])
        ensembles[k]={'weights':[.5,.5],'developmentCalibrated':metrics(y,pred[k][good])}
    pred['TRAIN_PREVALENCE']=np.full(len(dev),float(d.loc[known['train'],target].mean()))
    paired={alg:paired_day_ci(days,y,pred[alg+'_'+VARIANTS[0]][good],
        pred[alg+'_'+VARIANTS[1]][good]) for alg in (*ALGORITHMS,'MEAN')}
    old=np.isfinite(restricted[mask['development']]).any(axis=1)
    new=np.isfinite(expanded[mask['development']]).any(axis=1)
    subgroups={}
    for label,sel in [('previously_covered',old),('newly_covered',new&~old),('still_missing',~new)]:
        k=sel&good
        subgroups[label]={'scheduledRows':int(sel.sum()),'knownRows':int(k.sum()),
            'metrics':{n:metrics(binary_labels(dev.loc[k,target].to_numpy()),p[k])
                for n,p in pred.items()} if k.any() else {}}
    report={'target':target,'actualModelFitCount':len(receipts),
        'knownRowsByRole':{k:int(v.sum()) for k,v in known.items()},
        'scheduledRowsByRole':{k:int(v.sum()) for k,v in mask.items()},
        'coverage':coverage_by_role(d,restricted,expanded,target),
        'models':results,'fixedEnsembles':ensembles,'pairedExpandedMinusRestrictedBrier':paired,
        'destinationSubgroups':subgroups,
        'allScheduledAdvisorCapacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
        'customerReady':False}
    write_json(out/'target-report.json',report)
    return report

def run(a):
    d,m=cohort(a.cohort)
    fa=json.loads((a.faa/'faa-feature-audit.json').read_text())
    wx=json.loads((a.metar/'source-feature-audit.json').read_text())
    original=qualify(m,fa,wx)
    need(original==PREVIOUS_COHORT,'Original 12-fit cohort changed; no incomparable rerun')
    fp=a.faa/'faa-original-bts-source-private.npz';wp=a.metar/'source-weather-private.npz'
    dp=a.metar/'destination-weather-private.npz';dest=wx['destinationT2']
    need(sha(fp)==fa['sourcePrivateVectorSha256'] and sha(wp)==wx['privateInRunnerWeatherVectorsSha256']
        and sha(dp)==dest['privateVectorSha256'] and dest['columns']==DEST_COLUMNS
        and dest['sameOriginalStationMonthSources'] is True and dest['additionalSourceRequests']==0
        and dest['cutoffRelativeToOriginScheduledDeparture'] is True,'Restricted source audit mismatch')
    for k,n in m['parts'].items():need(sum(dest['coverageByOriginalRole'][k].values())==n,'Original destination denominator mismatch')
    with np.load(fp,allow_pickle=False) as f,np.load(wp,allow_pickle=False) as w,np.load(dp,allow_pickle=False) as z:
        ff={k:f[k] for k in f.files};ww={k:w[k] for k in w.files}
        need(set(z.files)=={'120'},'Restricted T2 vector only');restricted=z['120']
    check_arrays(ff,ww,len(d))
    selected=choose_destinations(d[['date','dest']])
    need(bool(selected),'No eligible extra destinations in train schedules')
    a.out.mkdir()
    receipts=[];indexes={}
    start=time.perf_counter()
    for month in ACTIVE_MONTHS:
        for apt in selected:
            indexes[month,apt],record=fetch_extra(month,apt);receipts.append(record)
            write_json(a.out/'extra-source-receipts.json',{'selectedFromTrainingScheduleCounts':selected,
                'plannedRequests':len(selected)*len(ACTIVE_MONTHS),'completedRequests':len(receipts),
                'records':receipts,'customerReady':False})
    expanded,extra=expand_vectors(d[['date','origin','dest','localMinute']],restricted,indexes)
    source_seconds=time.perf_counter()-start
    cov=coverage_by_role(d,restricted,expanded,'cancellation')
    need(cov['train']['newlyCovered']>0,'No actual expanded training coverage')
    xp=a.out/'expanded-private.npz';np.savez_compressed(xp,**{'120':expanded})
    write_json(a.out/'source-audit.json',{'cohortSha256':original,'restrictedVectorSha256':sha(dp),
        'expandedVectorSha256':sha(xp),'sourceExtraStatusCounts':extra,'coverage':cov,
        'extraRequests':len(receipts),'activeMonths':list(ACTIVE_MONTHS),'sourceSeconds':source_seconds,
        'historicalReceiverReceiptVerified':False,'customerReady':False})
    base=frame(d[list(FIELDS)],ff['120'],ww['120'],'JOINT')
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks={t:pool.submit(run_target,d,base,restricted,expanded,t,a.out/t) for t in HEADS}
        targets={t:v.result() for t,v in tasks.items()}
    report={'schema':'travnr-pilot-destination-coverage-expansion-v1',
        'originalCohortSha256':original,'originalRows':len(d),'selectedDestinations':selected,
        'sourceSelectionUsesOutcomes':False,'additionalStationMonthRequests':len(receipts),
        'activeMonths':list(ACTIVE_MONTHS),'sourceSeconds':source_seconds,
        'restrictedVectorSha256':sha(dp),'expandedVectorSha256':sha(xp),
        'actualModelFitCount':sum(v['actualModelFitCount'] for v in targets.values()),
        'parallelTargetWorkers':2,'fitEvaluationWallSeconds':time.perf_counter()-start,
        'q2OutcomesUsedForFitOrEvaluation':False,'independentHoldoutEvaluated':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False,
        'targets':targets}
    need(report['actualModelFitCount']==8,'Expected eight actual fits')
    write_json(a.out/'report.json',report)
    print('DESTINATION_COVERAGE_EXPANSION',json.dumps({'coverage':cov,
        'selected':selected,'actualModelFitCount':8,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','faa','metar','out'):p.add_argument(k,type=Path)
    run(p.parse_args())
