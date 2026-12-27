#!/usr/bin/env python3
"""Same-cutoff peer hub weather context versus own-origin METAR on BTS.

Retrospective archive observations only. The five other hubs are a fixed
network context, NOT an identified inbound aircraft or causal weather path.
A missing or conflicting observation is never interpreted as clear weather.
"""
import argparse, math, json, time
from pathlib import Path
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import pandas as pd
from pilot_six_hub_methistory import (
    HUBS, COLUMNS, cohort, original_station, source_local_to_utc, weather_features)
from metar_history_study import select_observation
from pilot_train_reference_features import (
    TRAIN,CAL,DEV,ACTIVE,BASE,FIELDS,HEADS,EXPECTED_COHORT,roles,
    run_target,write_json,sha)

PEER='PEER_WX'
NAMES=('peer_wx_observed_count',
 'peer_wx_visibility_known','peer_wx_low_visibility_share','peer_wx_min_visibility',
 'peer_wx_wind_known','peer_wx_strong_wind_share','peer_wx_max_wind',
 'peer_wx_gust_known','peer_wx_max_gust',
 'peer_wx_freezing_moisture_known','peer_wx_freezing_moisture_share',
 'peer_wx_temperature_known','peer_wx_min_temperature')
MIN_PEERS=3
HORIZON=120

def summarize(observations):
    if len(observations)!=5:
        raise ValueError('Exactly five distinct peer station results required')
    rows=[o for o in observations if o is not None]
    def finite(k):
        return [float(o[k]) for o in rows if o.get(k) is not None and math.isfinite(float(o[k]))]
    def stat(v,f):
        return float(f(v)) if len(v)>=MIN_PEERS else math.nan
    vis=finite('vsby');wind=finite('sknt');gust=finite('gust');temp=finite('tmpf')
    cold=[]
    for o in rows:
        a,b=o.get('tmpf'),o.get('dwpf')
        if a is not None and b is not None and math.isfinite(a) and math.isfinite(b):
            # Proxy for cold moist near-surface air, NOT diagnosed icing.
            cold.append(float(a<=32 and 0<=a-b<=3))
    return [float(len(rows)),
        float(len(vis)),stat(vis,lambda x:sum(v<1 for v in x)/len(x)),stat(vis,min),
        float(len(wind)),stat(wind,lambda x:sum(v>=25 for v in x)/len(x)),stat(wind,max),
        float(len(gust)),stat(gust,max),
        float(len(cold)),stat(cold,lambda x:sum(x)/len(x)),
        float(len(temp)),stat(temp,min)]

def peer_vector(indexes,month,origin,scheduled):
    if origin not in HUBS or month not in ACTIVE:
        raise ValueError('Unapproved hub or service month')
    if scheduled is None:
        return [math.nan]*len(NAMES)
    if any((month,a) not in indexes for a in HUBS):
        raise ValueError('Missing declared original station-month source')
    observations=[]
    for apt in HUBS:
        if apt==origin:continue
        obs,status=select_observation(indexes[month,apt],scheduled,HORIZON)
        observations.append(obs)
    return summarize(observations)

def build_vectors(s,indexes):
    if list(s.columns)!=['date','origin','localMinute'] or not s.index.is_unique:
        raise ValueError('Exact outcome-free schedule inputs only')
    if not s.date.str[:7].isin(ACTIVE).all() or not s.origin.isin(HUBS).all():
        raise ValueError('Forbidden date or origin')
    origin=np.full((len(s),len(COLUMNS)),np.nan,dtype=np.float32)
    peers=np.full((len(s),len(NAMES)),np.nan,dtype=np.float32)
    @lru_cache(maxsize=65536)
    def at(day,apt,minute):
        if type(minute) is not int or not 0<=minute<1440:
            raise ValueError('Invalid scheduled minute')
        schedule=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',apt)
        values,_=weather_features(indexes[day[:7],apt],schedule,HORIZON)
        return values,peer_vector(indexes,day[:7],apt,schedule)
    for i,row in enumerate(s.itertuples(index=False)):
        if int(row.localMinute)!=row.localMinute:
            raise ValueError('Nonintegral local minute')
        origin[i],peers[i]=at(row.date,row.origin,int(row.localMinute))
    return origin,peers

def run(a):
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:
        raise ValueError('Pinned BTS cohort changed')
    d=d.loc[d.date.str[:7].isin(ACTIVE)].copy()
    a.out.mkdir()
    records=[];indexes={}
    start=time.perf_counter()
    for month in ACTIVE:
        for apt in HUBS:
            indexes[month,apt],record=original_station(month,apt)
            records.append(record)
            write_json(a.out/'source-receipts.json',{'expected':len(ACTIVE)*len(HUBS),
                'completed':len(records),'records':records,'customerReady':False})
        print('PEER_WEATHER_ORIGINAL_MONTH',month,flush=True)
    origin,peer=build_vectors(d[['date','origin','localMinute']],indexes)
    if np.isinf(origin).any() or np.isinf(peer).any():
        raise ValueError('Nonfinite source vector')
    path=a.out/'runner-private-vectors.npz'
    np.savez_compressed(path,origin=origin,peer=peer)
    masks,_=roles(d,'cancellation')
    census={}
    for role,mask in masks.items():
        census[role]={'scheduled':int(mask.sum()),'originObserved':int(np.isfinite(origin[mask]).any(axis=1).sum()),
            'peerFeaturesKnown':{k:int(np.isfinite(peer[mask,i]).sum()) for i,k in enumerate(NAMES)}}
    # Refuse a full fit when the weather augmentation has no meaningful
    # support in a chronological partition. Counts alone cannot pass.
    core=[NAMES.index(k) for k in ('peer_wx_min_visibility','peer_wx_max_wind','peer_wx_min_temperature')]
    admitted=all(int(np.isfinite(peer[mask][:,core]).all(axis=1).sum())>=100 for mask in masks.values())
    report={'schema':'travnr-pilot-peer-metar-weather-v1','status':'PREFIT_MATCHED_COHORT',
        'cohortSha256':EXPECTED_COHORT,'sourceVectorSha256RunnerOnly':sha(path),
        'sourceRequests':len(records),'sourceScope':list(HUBS),'sourceMonths':list(ACTIVE),
        'sourceSeconds':time.perf_counter()-start,'sourceCensus':census,
        'variants':{'BASE':27,'PEER_WX':40},'peerColumns':list(NAMES),
        'minimumKnownPeersPerStatistic':MIN_PEERS,'horizonMinutes':HORIZON,
        'publicationBufferMinutes':30,'maxObservationAgeHours':3,
        'sameOriginDepartureUtcCutoffForEveryPeer':True,'weatherSourceIsArchiveProxy':True,
        'identifiedAircraftOrCausalPath':False,'q2OutcomesUsedForFitOrEvaluation':False,
        'independentHoldoutEvaluated':False,'historicalReceiverReceiptVerified':False,
        'historicalScheduleAsOfTMinusVerified':False,'promotionAllowed':False,
        'customerReady':False,'actualModelFitCount':0}
    write_json(a.out/'report.json',report)
    if not admitted:
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT'
        write_json(a.out/'report.json',report)
        return
    static=d[list(FIELDS)]
    x=pd.concat([static,pd.DataFrame(origin,index=d.index,columns=COLUMNS)],axis=1)
    sets={BASE:x,PEER:pd.concat([x,pd.DataFrame(peer,index=d.index,columns=NAMES)],axis=1)}
    if any(not v.columns.is_unique or not v.index.equals(d.index) for v in sets.values()):
        raise ValueError('Feature alignment')
    start=time.perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(run_target,d,sets,t,a.out/t) for t in HEADS}
        targets={t:f.result() for t,f in jobs.items()}
    report.update(targets=targets,actualModelFitCount=sum(v['actualModelFitCount'] for v in targets.values()),
        wallSeconds=time.perf_counter()-start,status='MATCHED_PEER_WEATHER_RESEARCH')
    if report['actualModelFitCount']!=8:
        raise ValueError('Expected eight actual fits')
    write_json(a.out/'report.json',report)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('cohort',type=Path)
    p.add_argument('out',type=Path)
    run(p.parse_args())
