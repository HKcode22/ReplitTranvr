#!/usr/bin/env python3
"""E04 follow-on: actual qualified TAF forecasts, not just parsed archives.
Three supported hubs, 2025 fit / Jan26 calibration / Feb-Mar exposed diagnosis.
No source receipt claim, no paid source, no promotion.
"""
import argparse,hashlib,json,math,time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date,timedelta
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request,urlopen
from urllib.error import HTTPError,URLError
import numpy as np,pandas as pd
from pilot_e04_full_year_rich import MONTHS,role,source_month,partition,fit_target,FIELDS,TARGETS
from pilot_origin_taf_models import AIRPORTS,LIMIT,TAF_NAMES,read_source,taf_features
from pilot_six_hub_methistory import source_local_to_utc
from probe_iem_taf_archive import BASE
from pilot_bts_scale_learning_curve import write

def acquire(month,airport):
    role(month)
    if airport not in AIRPORTS:raise ValueError('Unapproved TAF station')
    first=date.fromisoformat(month+'-01');start=first-timedelta(days=2)
    end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=2)
    url=BASE+'?'+urlencode({'station':airport,'sts':start.isoformat()+'T00:00Z','ets':end.isoformat()+'T00:00Z','fmt':'csv','tz':'UTC'})
    attempts=[]
    for attempt in range(1,4):
        try:
            with urlopen(Request(url,headers={'User-Agent':'Travnr bounded E04 TAF historical ablation'}),timeout=45) as response:
                if response.status!=200:raise ValueError('TAF HTTP status')
                raw=response.read(LIMIT+1)
            break
        except (OSError,HTTPError,URLError) as e:
            attempts.append({'attempt':attempt,'errorType':type(e).__name__,'httpStatus':getattr(e,'code',None)})
            retry=not isinstance(e,HTTPError) or e.code in (408,429,500,502,503,504)
            if not retry or attempt==3:return None,{'month':month,'airport':airport,'url':url,'status':'SOURCE_UNAVAILABLE','failedAttempts':attempts}
            time.sleep(2*attempt)
        except ValueError as e:
            return None,{'month':month,'airport':airport,'url':url,'status':'SOURCE_REFUSED','errorType':type(e).__name__,'failedAttempts':attempts}
    receipt={'month':month,'airport':airport,'url':url,'bytesRead':len(raw),'sha256OfBytesRead':hashlib.sha256(raw).hexdigest(),'failedAttempts':attempts}
    try:
        groups,index,r=read_source(raw,airport)
    except (ValueError,UnicodeError) as e:
        return None,{**receipt,'status':'SOURCE_SCHEMA_REFUSED','errorType':type(e).__name__}
    if r['stationMonthQuarantined'] or r['validProducts']==0:
        return None,{**receipt,**r,'status':'NO_ADMISSIBLE_ARCHIVE'}
    return (groups,index),{**receipt,**r,'status':'ARCHIVE_PARSED_SEGMENTS_REQUIRE_FLIGHT_QUALIFICATION'}

def vectors(s,sources,month):
    role(month)
    if list(s.columns)!=['date','origin','localMinute'] or not s.date.str[:7].eq(month).all() or not s.origin.isin(AIRPORTS).all():
        raise ValueError('Only matched three-hub outcome-free schedules')
    if set(sources)!=set(AIRPORTS):raise ValueError('Exact station inventory required')
    values=np.full((len(s),len(TAF_NAMES)),np.nan,dtype=np.float32);states=Counter();by_station={a:Counter() for a in AIRPORTS}
    @lru_cache(maxsize=65536)
    def at(day,airport,minute):
        if sources[airport] is None:return [math.nan]*len(TAF_NAMES),'SOURCE_UNAVAILABLE_OR_QUARANTINED'
        scheduled=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',airport)
        return taf_features(*sources[airport],airport,scheduled)
    for i,r in enumerate(s.itertuples(index=False)):
        if int(r.localMinute)!=r.localMinute or not 0<=int(r.localMinute)<1440:raise ValueError('Invalid schedule minute')
        v,status=at(r.date,r.origin,int(r.localMinute));values[i]=v;states[status]+=1;by_station[r.origin][status]+=1
    if np.isinf(values).any():raise ValueError('Invalid forecast feature')
    return pd.DataFrame(values,columns=TAF_NAMES),dict(states),{a:dict(c) for a,c in by_station.items()}

def coverage(d,w):
    masks=partition(d)
    if list(w.columns)!=list(TAF_NAMES) or not w.index.equals(d.index):raise ValueError('TAF alignment failure')
    good=w.iloc[:,-1].notna().to_numpy()
    return {k:{'scheduled':int(v.sum()),'boundedForecast':int((v&good).sum()),
        'byAirport':{a:{'scheduled':int((v&d.origin.eq(a)).sum()),'boundedForecast':int((v&d.origin.eq(a)&good).sum())} for a in AIRPORTS},
        'knownFields':{f:int(w.loc[v,f].notna().sum()) for f in TAF_NAMES}} for k,v in masks.items()}

def admitted(c):
    # Predeclared coverage floor: not enough to parse files, require actual
    # eligible forecast at cutoff in each chronological role and >=5% of rows.
    return all(v['boundedForecast']>=100 and v['boundedForecast']/v['scheduled']>=.05 for v in c.values())

def run(out):
    out.mkdir();start=time.perf_counter();ds=[];ws=[];bts=[];receipts=[];states={}
    for month in MONTHS:
        sources={}
        for airport in AIRPORTS:
            sources[airport],r=acquire(month,airport);receipts.append(r)
            write(out/'taf-receipts.json',{'expected':45,'completed':len(receipts),'records':receipts})
        d,r=source_month(month);bts.append(r);write(out/'bts-receipts.json',{'expected':15,'completed':len(bts),'records':bts})
        d=d.loc[d.origin.isin(AIRPORTS)].reset_index(drop=True)
        w,status,by=vectors(d[['date','origin','localMinute']],sources,month)
        ds.append(d);ws.append(w);states[month]={'all':status,'byStation':by}
        print('E04_TAF_FLIGHT_MONTH',month,len(d),json.dumps(status),flush=True)
    d=pd.concat(ds,ignore_index=True);w=pd.concat(ws,ignore_index=True);c=coverage(d,w)
    report={'schema':'travnr-pilot-e04-full-year-taf-ablation-v1','status':'PREFIT','sourceMonths':list(MONTHS),
        'airports':list(AIRPORTS),'stationMonthAttempts':len(receipts),'originalBtsRowsScanned':sum(x['rawRows'] for x in bts),
        'cohortIdentitySha256':hashlib.sha256('\n'.join(d.identity).encode()).hexdigest(),
        'coverage':c,'statusByMonth':states,'sourceAndFeatureSeconds':time.perf_counter()-start,
        'minimumBoundedForecastRowsPerRole':100,'minimumBoundedForecastFractionPerRole':.05,
        'featureNames':list(TAF_NAMES),'actualModelFitCount':0,'horizonProxyMinutes':120,
        'historicalReceiverReceiptVerified':False,'historicalScheduleAsOfVerified':False,
        'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report)
    if not admitted(c):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report)
        print('E04_TAF_SUPPORT_HOLD',json.dumps(c),flush=True);return
    static=d[list(FIELDS)];sets={'STATIC':static,'TAF':pd.concat([static,w],axis=1)}
    if any(not x.columns.is_unique or not x.index.equals(d.index) for x in sets.values()):raise ValueError('TAF feature alignment')
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,d,sets,t,out/t) for t in TARGETS};results={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(v['actualModelFitCount'] for v in results.values()),targets=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E04_TAF_FITS_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'coverage':c,'metrics':{t:{k:{z:v['calibrated'][z] for z in ('brier','rocAuc','averagePrecision','ece')} for k,v in r['metrics'].items()} for t,r in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
