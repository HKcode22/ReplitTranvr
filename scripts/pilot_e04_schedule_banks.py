#!/usr/bin/env python3
"""E04 schedule-bank and concentration ablation: sampled historical schedules only.
No realized operations, target-derived history, actual congestion or as-of claims.
Matched 2025 training / Jan26 calibration / exposed Feb-Mar26 diagnostic.
"""
import argparse,hashlib,json,time,zipfile
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np,pandas as pd
from pilot_e05_full_year_faa_robustness import (MONTHS,source_month,source_vectors,partition,verify,original_faa_index,
    FIELDS,FAA,NET_FAA,TARGETS,write,sha_file,binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_e06_bounded_tuning import fit_native
from pilot_e09_followup_archives import PINS
from pilot_e09_artifact_diagnostics import read_report
from pilot_six_hub_methistory import HUBS,source_local_to_utc
from pilot_2025_calibration_study import role,error_slices

SCHEDULE=('date','identity','origin','dest','carrier','localMinute')
BANK=('bank_origin_30m','bank_origin_60m','bank_carrier_origin_60m','bank_route_60m',
    'bank_peer_hubs_60m','bank_origin_day','bank_carrier_origin_day_share','bank_route_origin_day_share',
    'bank_hour_sin','bank_hour_cos')
VARIANTS=('STATIC','STATIC_BANK','FAA','FAA_BANK')

def bank_features(s,month):
    role(month)
    if tuple(s.columns)!=SCHEDULE or not s.index.is_unique or not s.identity.is_unique or not s.date.str[:7].eq(month).all():
        raise ValueError('Exact outcome-free monthly schedule required')
    if not s.origin.isin(HUBS).all() or not s.localMinute.between(0,1439).all() or not np.equal(s.localMinute,np.floor(s.localMinute)).all():
        raise ValueError('Invalid schedule clock or origin')
    if s[['date','origin','dest','carrier']].isna().any().any() or (s[['date','origin','dest','carrier']]=='').any().any():
        raise ValueError('Missing schedule grouping fields')
    @lru_cache(maxsize=65536)
    def clock(day,airport,minute):
        v=source_local_to_utc(day,f'{minute//60:02d}{minute%60:02d}',airport)
        return np.nan if v is None else v.timestamp()
    ticks=np.array([clock(r.date,r.origin,int(r.localMinute)) for r in s.itertuples(index=False)],dtype=float)
    valid=np.isfinite(ticks)
    # Local-month inputs are incomplete around UTC month boundaries. Leave
    # these window counts unknown rather than using partial neighboring days.
    begin=pd.Timestamp(month+'-01',tz='UTC').timestamp()
    end=(pd.Timestamp(month+'-01',tz='UTC')+pd.offsets.MonthBegin(1)).timestamp()
    qualified=valid&(ticks>=begin+86400)&(ticks<end-86400)
    # Other ambiguous clocks may change a window count. Conservatively mark
    # the full matching local day and adjacent days unknown at every hub.
    if not valid.all():
        bad=pd.to_datetime(s.loc[~valid,'date']).unique()
        blocked={str(pd.Timestamp(day)+pd.Timedelta(days=k))[:10] for day in bad for k in (-1,0,1)}
        qualified &= ~s.date.isin(blocked).to_numpy()
    def counts(groups,seconds):
        result=np.full(len(s),np.nan)
        for positions in groups:
            pos=np.asarray(positions,dtype=int);observed=np.sort(ticks[pos[valid[pos]]])
            q=pos[qualified[pos]]
            if len(q):
                # Closed symmetric interval; subtract exactly the focal schedule.
                result[q]=np.searchsorted(observed,ticks[q]+seconds,side='right')-np.searchsorted(observed,ticks[q]-seconds,side='left')-1
        return result
    def groups(keys):return list(s.groupby(keys,sort=False,dropna=False).indices.values())
    origin=groups(['origin']);carrier=groups(['origin','carrier']);route=groups(['origin','dest'])
    a=counts(origin,1800);b=counts(origin,3600);c=counts(carrier,3600);r=counts(route,3600)
    peer=counts([np.arange(len(s))],3600)-b
    daily=s.groupby(['date','origin'],sort=False).identity.transform('size').to_numpy(dtype=float)
    carrier_day=s.groupby(['date','origin','carrier'],sort=False).identity.transform('size').to_numpy(dtype=float)
    route_day=s.groupby(['date','origin','dest'],sort=False).identity.transform('size').to_numpy(dtype=float)
    theta=s.localMinute.to_numpy()*2*np.pi/1440
    f=pd.DataFrame(dict(zip(BANK,(a,b,c,r,peer,daily,carrier_day/daily,route_day/daily,np.sin(theta),np.cos(theta)))),index=s.index)
    if np.isinf(f.to_numpy()).any() or (f[list(BANK[:5])].dropna()<0).any().any():raise ValueError('Invalid bank count')
    return f

def expected_roster(path):
    _,_,digest,n,schema=PINS['E06']
    if path.stat().st_size>30_000_000 or sha_file(path)!=digest:raise ValueError('Pinned E06 digest mismatch')
    with zipfile.ZipFile(path) as z:
        _,r=read_report(z,schema)
        if r['sourceMonths']!=list(MONTHS) or r['actualModelFitCount']!=n or r['protectedMonthsOpened'] is not False:raise ValueError('Pinned E06 scope mismatch')
        return r['cohortIdentitySha256']

def fit(d,sets,target,out):
    out.mkdir();m=partition(d);known=d[target].notna().to_numpy();tr=m['train']&known;ca=m['calibration']&known;dv=m['development'];dev=d.loc[dv];good=known[dv]
    yc=binary_labels(d.loc[ca,target].to_numpy());yd=binary_labels(d.loc[dv&known,target].to_numpy())
    if any(min(int(y.sum()),len(y)-int(y.sum()))<100 for y in (yc,yd)):raise ValueError('Insufficient role classes')
    receipts=[];scores={};pred={}
    for name in VARIANTS:
        rec,p=fit_native(sets[name],d,target,tr,{'calibration':ca,'development':dv},'COMPACT',out/(name+'.txt'))
        rec['variant']=name;receipts.append(rec)
        q,shift=calibrate(p['calibration'],yc,p['development']);pred[name]=q
        scores[name]={'raw':metrics(yd,p['development'][good]),'calibrated':metrics(yd,q[good]),'januaryIntercept':shift}
        write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E04_BANK_FIT',target,name,rec['fitRows'],rec['fitSeconds'],flush=True)
    paired={name:paired_day_ci(dev.date.to_numpy()[good],yd,pred[ref][good],pred[name][good])
        for ref,name in [('STATIC','STATIC_BANK'),('FAA','FAA_BANK')]}
    report={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'metrics':scores,'pairedBankIncrement':paired,
        'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),
            [None if pd.isna(v) else int(v) for v in dev[target]],pred),
        'errorSlices':error_slices(dev,target,pred),'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report);return report

def run(out,archive):
    expected=expected_roster(archive);out.mkdir();start=time.perf_counter();src=verify()
    idx,census=original_faa_index(pd.read_parquet(src['events']['path']),pd.read_parquet(src['plans']['path']))
    ds=[];fs=[];bs=[];receipts=[];states={}
    for month in MONTHS:
        d,r=source_month(month);receipts.append(r);write(out/'bts-receipts.json',{'records':receipts})
        f,states[month]=source_vectors(d[['date','origin','localMinute']],idx,month)
        b=bank_features(d[list(SCHEDULE)],month);ds.append(d);fs.append(f);bs.append(b)
        print('E04_BANK_MONTH',month,len(d),int(b[BANK[0]].notna().sum()),flush=True)
    d=pd.concat(ds,ignore_index=True);f=pd.concat(fs,ignore_index=True);b=pd.concat(bs,ignore_index=True);m=partition(d)
    identity=hashlib.sha256('\n'.join(d.identity).encode()).hexdigest()
    if identity!=expected:raise ValueError('Prior E06 matched roster drift; no fit')
    coverage={k:{'scheduled':int(v.sum()),'windowKnown':int(b.loc[v,BANK[0]].notna().sum()),
        'originFaaKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),'peerFaaKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum())} for k,v in m.items()}
    report={'schema':'travnr-e04-sampled-schedule-bank-v1','status':'PREFIT','sourceMonths':list(MONTHS),
        'cohortIdentitySha256':identity,'priorE06RosterVerified':True,'coverage':coverage,'originalFaa':src,'faaCensus':census,'sourceStates':states,
        'bankFeatures':list(BANK),'scheduleBankUsesLabels':False,'sampledSchedulesNotCensus':True,'scheduleAsOfVerified':False,
        'actualCongestionMeasured':False,'historicalReceiverReceiptVerified':False,'protectedMonthsOpened':False,
        'independentHoldoutEvaluated':False,'developmentUsedForSelection':False,'customerReady':False,'promotionAllowed':False,'actualModelFitCount':0}
    write(out/'report.json',report)
    if not all(v['windowKnown']>=.5*v['scheduled'] and v['originFaaKnown']>=100 and v['peerFaaKnown']>=100 for v in coverage.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report);return
    static=d[list(FIELDS)]
    sets={'STATIC':static,'STATIC_BANK':pd.concat([static,b],axis=1),'FAA':pd.concat([static,f],axis=1),'FAA_BANK':pd.concat([static,f,b],axis=1)}
    if any(not x.index.equals(d.index) or not x.columns.is_unique for x in sets.values()):raise ValueError('Feature alignment')
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit,d,sets,t,out/t) for t in TARGETS};results={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(v['actualModelFitCount'] for v in results.values()),targets=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E04_BANK_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'coverage':coverage,'targets':{t:{
        'metrics':{k:v['calibrated'] for k,v in r['metrics'].items()},'paired':r['pairedBankIncrement'],
        'capacity10':r['capacity']['capacities']['0.1']} for t,r in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);p.add_argument('archive',type=Path);a=p.parse_args();run(a.out,a.archive)
