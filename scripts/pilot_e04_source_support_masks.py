#!/usr/bin/env python3
"""E04/E05 source-availability feature ablation: original historical inputs only.

Same capped-national-reservoir six-hub roster and role splits as verified E04:
2025 model fit, Jan2026 intercept calibration, exposed Feb-Mar2026 diagnostic.
No authentic historical receive/durability clocks, prospective claims or GO.
"""
import argparse,hashlib,json,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier,Booster
from pilot_e04_full_year_rich import (
 MONTHS,HUBS,FIELDS,FAA,NET_FAA,COLUMNS,PEER_WX,DEST,TARGETS,PARAMS,
 source_month,station_month,vectors,partition,verify,original_faa_index,
 binary_labels,metrics,calibrate,paired_day_ci,error_slices,
 evaluate_all_scheduled_review_budget,write,sha_file)
from pilot_e04_schedule_banks import expected_roster

MASKS=('origin_faa_present_proxy','peer_faa_present_proxy',
       'origin_metar_present_proxy','peer_metar_present_proxy',
       'destination_metar_present_proxy','origin_faa_and_metar_proxy')
VARIANTS=('JOINT_NATIVE_NAN','JOINT_EXPLICIT_SUPPORT')
MIN_CLASS=100
MIN_SUPPORT=250

def availability_features(f,w):
    """Only source-derived numeric feature existence; never labels or future events.
    Missing FAA notices remain UNKNOWN, not verified no-restriction.
    """
    if (not isinstance(f,pd.DataFrame) or not isinstance(w,pd.DataFrame) or
        list(f.columns)!=list(FAA)+list(NET_FAA) or
        list(w.columns)!=list(COLUMNS)+list(PEER_WX)+list(DEST) or
        not f.index.equals(w.index) or not f.columns.is_unique or
        not w.columns.is_unique or np.isinf(f.to_numpy(dtype=float)).any() or
        np.isinf(w.to_numpy(dtype=float)).any()):
        raise ValueError('E04_SUPPORT_MASK_HOLD: exact original aligned source feature schemas required')
    origin_faa=f[list(FAA)].notna().any(axis=1)
    peer_faa=f[list(NET_FAA)[2:]].notna().any(axis=1)
    origin_metar=w[list(COLUMNS)].notna().any(axis=1)
    # A zero peer count is an explicit report of no peer observation: not a
    # licensed / original receive-time assertion.
    peer_metar=w['peer_wx_observed_count'].gt(0).fillna(False)
    destination_metar=w[list(DEST)].notna().any(axis=1)
    flags=pd.DataFrame({
        MASKS[0]:origin_faa.astype('float32'),
        MASKS[1]:peer_faa.astype('float32'),
        MASKS[2]:origin_metar.astype('float32'),
        MASKS[3]:peer_metar.astype('float32'),
        MASKS[4]:destination_metar.astype('float32'),
        MASKS[5]:(origin_faa & origin_metar).astype('float32')
    },index=f.index)
    if (tuple(flags.columns)!=MASKS or flags.isna().any().any() or
        not np.isin(flags.to_numpy(),[0.,1.]).all() or
        (flags[MASKS[5]] > flags[MASKS[0]]).any() or
        (flags[MASKS[5]] > flags[MASKS[2]]).any()):
        raise ValueError('E04_SUPPORT_MASK_HOLD: availability mask contract')
    return flags

def support_receipt(flags,roles):
    if tuple(flags.columns)!=MASKS or not isinstance(roles,dict) or set(roles)!={
            'train','calibration','development'}:
        raise ValueError('E04_SUPPORT_MASK_HOLD: invalid role / feature contract')
    receipt={}
    for name,mask in roles.items():
        if (len(mask)!=len(flags) or np.asarray(mask).dtype!=bool):
            raise ValueError('E04_SUPPORT_MASK_HOLD: role shape')
        values=flags.loc[np.asarray(mask)]
        receipt[name]={'rows':len(values),
          'counts':{key:{'present':int(values[key].sum()),
                         'missing':int(len(values)-values[key].sum())} for key in MASKS}}
    return receipt

def eligible_support(receipt):
    # A prespecified sufficient contrast prevents training a binary feature
    # family that is constant on almost all eligible role windows.
    # Only train when at least two independent source families vary in ALL roles.
    independent=MASKS[:5]
    good=[k for k in independent if all(
        receipt[role]['counts'][k]['present']>=MIN_SUPPORT and
        receipt[role]['counts'][k]['missing']>=MIN_SUPPORT
        for role in ('train','calibration','development'))]
    return {'validContrastFamilies':good,'minimumContrastFamilies':2,
            'sourceSupportPassed':len(good)>=2}

def fit_head(d,sets,target,out):
    out.mkdir(parents=True)
    roles=partition(d)
    known={role:mask & d[target].notna().to_numpy() for role,mask in roles.items()}
    y={role:binary_labels(d.loc[mask,target].to_numpy()) for role,mask in known.items()}
    if any(min(int(v.sum()),len(v)-int(v.sum()))<MIN_CLASS for v in y.values()):
        raise ValueError('E04_SUPPORT_MASK_HOLD: target class support')
    dev=d.loc[roles['development']]
    good=dev[target].notna().to_numpy()
    train_categories={k:sorted(d.loc[roles['train'],k].unique().tolist()) for k in FIELDS}
    scores={};pred={};fits=[]
    for name in VARIANTS:
        features=sets[name].copy()
        for k in FIELDS:
            features[k]=pd.Categorical(features[k],categories=train_categories[k])
        model=LGBMClassifier(**PARAMS)
        start=time.perf_counter()
        model.fit(features.loc[known['train']],y['train'],categorical_feature=list(FIELDS))
        native=out/(name+'.txt')
        model.booster_.save_model(str(native))
        check=Booster(model_file=str(native))
        pc=model.predict_proba(features.loc[known['calibration']])[:,1]
        pdv=model.predict_proba(features.loc[roles['development']])[:,1]
        if (not np.allclose(pc,check.predict(features.loc[known['calibration']]),rtol=0,atol=1e-10) or
            not np.allclose(pdv,check.predict(features.loc[roles['development']]),rtol=0,atol=1e-10)):
            raise ValueError('E04_SUPPORT_MASK_HOLD: native model reload disagrees')
        fitted={'name':name,'target':target,'sha256':sha_file(native),
                'fitRows':len(y['train']),'fitEvents':int(y['train'].sum()),
                'seconds':time.perf_counter()-start,
                'features':list(features.columns),'trainCategories':train_categories,
                'parameters':PARAMS,'nativeReloadParity':True}
        fits.append(fitted)
        write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(fits),'fits':fits})
        q,shift=calibrate(pc,y['calibration'],pdv)
        pred[name]=q
        scores[name]={'raw':metrics(y['development'],pdv[good]),
                      'calibrated':metrics(y['development'],q[good]),
                      'januaryIntercept':shift}
        print('ACTUAL_SOURCE_SUPPORT_FIT',target,name,fitted['fitRows'],flush=True)
    paired=paired_day_ci(dev.date.to_numpy()[good],y['development'],
       pred['JOINT_NATIVE_NAN'][good],pred['JOINT_EXPLICIT_SUPPORT'][good])
    report={'target':target,'actualModelFitCount':len(fits),'fits':fits,
        'knownRowsByRole':{k:len(v) for k,v in y.items()},
        'metrics':scores,'pairedSupportMinusNative':paired,
        'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),
            [None if pd.isna(x) else int(x) for x in dev[target]],pred),
        'errorSlices':error_slices(dev,target,pred),
        'customerReady':False,'developmentUsedForSelection':False,'promotionAllowed':False}
    write(out/'report.json',report)
    return report

def run(out,pinned):
    expected=expected_roster(pinned)
    out.mkdir(parents=True)
    start=time.perf_counter()
    source=verify()
    index,census=original_faa_index(pd.read_parquet(source['events']['path']),pd.read_parquet(source['plans']['path']))
    pieces=[];faa=[];metar=[];source_receipts=[];metar_receipts=[];states={}
    for month in MONTHS:
        d,rec=source_month(month)
        source_receipts.append(rec)
        write(out/'bts-receipts.json',{'records':source_receipts})
        stations={}
        for airport in HUBS:
            stations[airport],wxrec=station_month(month,airport)
            metar_receipts.append(wxrec)
            write(out/'metar-receipts.json',{'records':metar_receipts})
        f,w,states[month]=vectors(d[['date','origin','dest','localMinute']],index,stations,month)
        pieces.append(d);faa.append(f);metar.append(w)
        print('SOURCE_SUPPORT_MONTH',month,len(d),flush=True)
    d=pd.concat(pieces,ignore_index=True)
    f=pd.concat(faa,ignore_index=True)
    w=pd.concat(metar,ignore_index=True)
    roles=partition(d)
    cohort_sha=hashlib.sha256('\n'.join(d.identity).encode()).hexdigest()
    if cohort_sha!=expected:
        raise ValueError('E04_SUPPORT_MASK_HOLD: original pinned E06 exact roster mismatch')
    flags=availability_features(f,w)
    coverage=support_receipt(flags,roles);eligibility=eligible_support(coverage)
    report={'schema':'travnr-e04-source-support-matched-ablation-v1',
        'status':'PREFIT','originalSourceRecreated':True,'originalE06RosterVerified':True,
        'cohortIdentitySha256':cohort_sha,'sourceMonths':list(MONTHS),
        'originalBtsMonths':len(source_receipts),'originalMetarStationMonths':len(metar_receipts),
        'faaSourceReceipt':source,'faaSourceCensus':census,'sourceStates':states,
        'sourceMasks':list(MASKS),'sourceMaskIsProxyOnly':True,'sourceMaskUsesOutcomeLabels':False,
        'sourcePopulationIsSampled':True,'sixHubEligibleCensusEstablished':False,
        'historicalReceiverReceiptVerified':False,'historicalScheduleAsOfVerified':False,
        'sourceMasksCertifyNoRestrictions':False,'independentHoldoutEvaluated':False,
        'developmentUsedForSelection':False,'protectedMonthsOpened':False,
        'customerReady':False,'promotionAllowed':False,'actualModelFitCount':0,
        'support':coverage,'supportEligibility':eligibility}
    write(out/'report.json',report)
    if not eligibility['sourceSupportPassed']:
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT'
        write(out/'report.json',report);return
    basic=d[list(FIELDS)]
    joint=pd.concat([basic,f,w],axis=1)
    sets={'JOINT_NATIVE_NAN':joint,
          'JOINT_EXPLICIT_SUPPORT':pd.concat([joint,flags],axis=1)}
    if any(len(v)!=len(d) or not v.index.equals(d.index) or not v.columns.is_unique
           for v in sets.values()):
        raise ValueError('E04_SUPPORT_MASK_HOLD: model feature frame mismatch')
    report['variantFeatures']={k:list(v.columns) for k,v in sets.items()}
    with ThreadPoolExecutor(max_workers=2) as executor:
        jobs={target:executor.submit(fit_head,d,sets,target,out/target) for target in TARGETS}
        results={target:job.result() for target,job in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',targets=results,
       actualModelFitCount=sum(t['actualModelFitCount'] for t in results.values()),
       elapsedSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E04_SOURCE_SUPPORT_COMPLETED',json.dumps({'actualModelFitCount':report['actualModelFitCount'],
        'paired':{k:v['pairedSupportMinusNative'] for k,v in results.items()}},
        allow_nan=False),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('out',type=Path)
    parser.add_argument('pinned',type=Path);args=parser.parse_args()
    run(args.out,args.pinned)
