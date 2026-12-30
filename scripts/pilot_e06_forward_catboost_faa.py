#!/usr/bin/env python3
"""E06 matched chronological CatBoost clean/dropout experiment; no selection or release."""
import argparse,hashlib,json,time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from lightgbm import Booster
import zipfile
from audit_pilot_e05_2025_forward_archive import inspect_archive, SCHEMA
from pilot_e05_full_year_faa_robustness import (
    source_month,source_vectors,verify,original_faa_index,training_view,mask,
    FIELDS,FAA,NET_FAA,TARGETS,PARAMS,SCENARIOS,CANDIDATES,COMPATIBLE,
    binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,
    write,sha_file)
from pilot_e04_full_year_rich import audit_target_nesting
MONTHS=tuple(f'2025-{m:02d}' for m in range(1,11))
FOLDS=(('2025-06','2025-07','2025-08'),('2025-08','2025-09','2025-10'))
EXPERTS=('CLEAN_FULL','DROPOUT_FULL')
CAT_PARAMS=dict(iterations=300,depth=6,learning_rate=.035,l2_leaf_reg=8,thread_count=2,
    random_seed=20261227,verbose=False,allow_writing_files=False,loss_function='Logloss')

def original_match(d, receipts, states, eligibility, root, original):
    keys=('month','sourceSha256','privateCohortSha256','selectedSixHubSchedules','rawRows','sourceSelectionUsesLabels')
    if len(receipts)!=len(original) or any(a[k]!=b[k] for a,b in zip(receipts,original) for k in keys):
        raise ValueError('Original monthly source receipts differ')
    if (hashlib.sha256('\n'.join(d.identity).encode()).hexdigest()!=root['cohortIdentitySha256']
        or states!=root['sourceStatusByMonth'] or eligibility!=root['sourceEligibility']):
        raise ValueError('Original source cohort or role receipt differs')

def mean_probability(a,b):
    a=np.asarray(a);b=np.asarray(b)
    if a.shape!=b.shape or a.ndim!=1 or not np.isfinite(a).all() or not np.isfinite(b).all() or ((a<0)|(a>1)|(b<0)|(b>1)).any():
        raise ValueError('Invalid matched probability vectors')
    return (a+b)/2
MIN_TARGET_EVENTS=100

def chronological_folds(d):
    required=('date','split','identity','origin')
    if not isinstance(d,pd.DataFrame) or not set(required)<=set(d) or not d.index.is_unique:
        raise ValueError('E05_FORWARD_REFUSED: exact source dates, identity and unique rows')
    if not d['date'].map(lambda v:isinstance(v,str) and
        len(v)==10 and date.fromisoformat(v).isoformat()==v).all():
        raise ValueError('E05_FORWARD_REFUSED: invalid civil source service date')
    months=d.date.str[:7]
    if (not months.isin(MONTHS).all() or not d.split.eq('train').all() or
        d.identity.duplicated().any()):
        raise ValueError('E05_FORWARD_REFUSED: 2025 train-only source roles, no duplicates')
    folds=[]
    for end,start,stop in FOLDS:
        fit=months.le(end).to_numpy()
        val=months.ge(start).to_numpy()&months.le(stop).to_numpy()
        if not fit.any() or not val.any() or (fit&val).any() or not d.loc[fit,'date'].max()<d.loc[val,'date'].min():
            raise ValueError('E05_FORWARD_REFUSED: missing or overlapping ordered fold')
        folds.append((fit,val))
    if (folds[0][1]&folds[1][1]).any():
        raise ValueError('E05_FORWARD_REFUSED: previously used validation labels')
    return folds

def support(d,x,folds):
    if list(x.columns)!=list(FIELDS)+list(FAA)+list(NET_FAA) or not x.index.equals(d.index):
        raise ValueError('E05_FORWARD_REFUSED: exact source feature alignment')
    reports=[]
    for idx,(fit,val) in enumerate(folds):
        receipt={'fold':idx+1,'fitMonthEnd':FOLDS[idx][0],
            'validationMonths':list(FOLDS[idx][1:]),'fitScheduled':int(fit.sum()),
            'validationScheduled':int(val.sum()),'targetSupport':{}}
        for part,mask_ in (('fit',fit),('validation',val)):
            orig=int(x.loc[mask_,list(FAA)].notna().any(axis=1).sum())
            peer=int(x.loc[mask_,list(NET_FAA)[2:]].notna().any(axis=1).sum())
            receipt[part+'OriginFaaKnown']=orig
            receipt[part+'PeerFaaKnown']=peer
            receipt[part+'FaaSourceSupport']=orig>=100 and peer>=100
        for target in TARGETS:
            rec={}
            for label,scope in (('fit',fit),('validation',val)):
                known=scope&d[target].notna().to_numpy()
                raw=d.loc[known,target].to_numpy()
                if len(raw):labels=binary_labels(raw)
                else:labels=np.array([],dtype=int)
                positive=int(labels.sum());negative=int(len(labels)-positive)
                rec[label]={'known':len(labels),'positive':positive,'negative':negative}
            receipt['targetSupport'][target]=rec
        reports.append(receipt)
    ready=all(v[part+'FaaSourceSupport'] and
        all(min(t[part]['positive'],t[part]['negative'])>=MIN_TARGET_EVENTS
            for t in v['targetSupport'].values())
        for v in reports for part in ('fit','validation'))
    return {'passed':ready,'folds':reports,'minimumTargetClassPerFold':MIN_TARGET_EVENTS,
        'minOriginalFamilySupportPerFoldAndRole':100}

def fit_target_fold(d,x,target,fit,val,fold,out,archive,prefix,root):
    out.mkdir(parents=True,exist_ok=False)
    tr=fit&d[target].notna().to_numpy()
    va=val&d[target].notna().to_numpy()
    yt=binary_labels(d.loc[tr,target].to_numpy())
    yv=binary_labels(d.loc[va,target].to_numpy())
    if min(int(yt.sum()),len(yt)-int(yt.sum()),int(yv.sum()),len(yv)-int(yv.sum()))<MIN_TARGET_EVENTS:
        raise ValueError('E05_FORWARD_REFUSED: target support changed after preflight')
    # Categorical vocabulary is obtained from this fold's FIT rows alone.
    cats={k:sorted(d.loc[tr,k].unique().tolist()) for k in FIELDS}
    def encode(frame):
        frame=frame.copy()
        for k in FIELDS:
            if frame[k].isna().any():raise ValueError("Missing categorical identity")
            frame[k]=frame[k].astype(str)
        return frame
    val_frame=d.loc[val]
    good=val_frame[target].notna().to_numpy()
    labels=[None if pd.isna(v) else int(v) for v in val_frame[target]]
    if len(labels)!=int(val.sum()) or sum(v is not None for v in labels)!=len(yv):
        raise ValueError('E05_FORWARD_REFUSED: mismatched review/label denominator')
    trained={};receipts=[];old={}
    original=root['targetsByFold']['fold'+str(fold)][target]
    if original['trainKnownRows']!=len(yt) or original['validationKnownRows']!=len(yv):
        raise ValueError('Original target census differs')
    for rec in original['fits']:
        name=rec['candidate'];raw=archive.read(prefix+f'fold{fold}/{target}/{name}.txt')
        if hashlib.sha256(raw).hexdigest()!=rec['modelSha256']:
            raise ValueError('Original native SHA differs')
        native=Booster(model_str=raw.decode('utf8'));old[name]={}
        for scenario in SCENARIOS:
            frame=mask(x,scenario).loc[val,rec['features']].copy()
            for k in FIELDS:frame[k]=pd.Categorical(frame[k],categories=rec['trainCategories'][k])
            old[name][scenario]=native.predict(frame,num_threads=2)
    for scenario in SCENARIOS:
        control={'FIXED_SOURCE_COMPATIBLE':old[COMPATIBLE[scenario]][scenario],
            'STANDARD_DROPOUT':old['DROPOUT_FULL'][scenario],'CLEAN_FULL':old['CLEAN_FULL'][scenario]}
        for name,p in control.items():
            actual=metrics(yv,p[good]);expected=original['byScenario'][scenario]['metrics'][name]
            if any(abs(actual[k]-expected[k])>1e-9 for k in ('brier','rocAuc','averagePrecision','ece')):
                raise ValueError('Original native metric replay differs')
        if evaluate_all_scheduled_review_budget(val_frame.date.to_numpy(),val_frame.identity.to_numpy(),labels,control)!=original['byScenario'][scenario]['capacity']:
            raise ValueError('Original reviewer replay differs')
    for name in EXPERTS:
        raw,census=training_view(x,d[['date','origin']],tr,name)
        prior=next(q for q in original['fits'] if q['candidate']==name)
        if census!=prior['trainOutageCensus'] or list(raw.columns)!=prior['features']:
            raise ValueError('Original mask or schema differs')
        view=encode(raw);model=CatBoostClassifier(**CAT_PARAMS);start=time.perf_counter()
        model.fit(view.loc[tr],yt,cat_features=list(FIELDS))
        elapsed=time.perf_counter()-start
        path=out/(name+'.cbm');model.save_model(str(path))
        native=CatBoostClassifier();native.load_model(str(path));pred={}
        for scenario in SCENARIOS:
            scenario_frame=encode(mask(x,scenario)[list(view.columns)])
            vv=scenario_frame.loc[val]
            prob=model.predict_proba(vv)[:,1]
            reloaded=native.predict_proba(vv)[:,1]
            if not np.allclose(prob,reloaded,rtol=0,atol=1e-10):
                raise ValueError('E05_FORWARD_REFUSED: native weight replay parity')
            pred[scenario]=prob
        trained[name]=pred
        receipt={'target':target,'fold':fold,'candidate':name,'fitRows':len(yt),
            'fitEvents':int(yt.sum()),'firstFitDate':d.loc[tr,'date'].min(),
            'lastFitDate':d.loc[tr,'date'].max(),'firstValidationDate':d.loc[va,'date'].min(),
            'lastValidationDate':d.loc[va,'date'].max(),'fitSeconds':elapsed,
            'trainOutageCensus':census,'modelSha256':sha_file(path),
            'nativeReloadParity':True,'features':list(view.columns),
            'parameters':CAT_PARAMS,'categoricalEncoding':'native_string'}
        if receipt['lastFitDate']>=receipt['firstValidationDate']:
            raise ValueError('E05_FORWARD_REFUSED: same-or-later event in fold fitting')
        receipts.append(receipt)
        write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E06_FORWARD_CATBOOST_FIT',target,fold,name,len(yt),elapsed,flush=True)
    report={}
    for scenario in SCENARIOS:
        dropout=old['DROPOUT_FULL'][scenario]
        cat=trained['DROPOUT_FULL'][scenario]
        candidates={'ORIGINAL_LGBM_COMPATIBLE':old[COMPATIBLE[scenario]][scenario],
            'ORIGINAL_LGBM_CLEAN':old['CLEAN_FULL'][scenario],'ORIGINAL_LGBM_DROPOUT':dropout,
            'CATBOOST_CLEAN':trained['CLEAN_FULL'][scenario],'CATBOOST_DROPOUT':cat,
            'FIXED_DROPOUT_MEAN':mean_probability(dropout,cat)}
        report[scenario]={'metrics':{k:metrics(yv,v[good]) for k,v in candidates.items()},
            'pairedMinusOriginalDropout':{k:paired_day_ci(val_frame.date.to_numpy()[good],yv,dropout[good],v[good])
                for k,v in candidates.items() if k!='ORIGINAL_LGBM_DROPOUT'},
            'capacity':evaluate_all_scheduled_review_budget(val_frame.date.to_numpy(),val_frame.identity.to_numpy(),labels,candidates)}
    r={'target':target,'fold':fold,'actualModelFitCount':len(receipts),
        'trainKnownRows':len(yt),'validationKnownRows':len(yv),
        'validationScheduledRows':len(val_frame),'fits':receipts,
        'byScenario':report,'selectionUsedJanuaryOr2026':False,
        'developmentUsedForSelection':False,'customerReady':False,
        'sourceOutagesAreSimulated':True,'promotionAllowed':False}
    write(out/'report.json',r)
    return r

def run(out,archive_path):
    audit=inspect_archive(archive_path)
    if audit.get("actualNativeFits")!=20 or audit.get("status")!="VERIFIED_TWENTY_2025_NATIVE_FITS_NO_PROMOTION":raise ValueError("Original audit refused")
    with zipfile.ZipFile(archive_path) as archive:run_matched(out,archive)

def run_matched(out,archive):
    roots=[n for n in archive.namelist() if n.endswith("report.json") and n.count("/")<=1 and json.loads(archive.read(n)).get("schema")==SCHEMA]
    if len(roots)!=1:raise ValueError("Original report root")
    root=json.loads(archive.read(roots[0]));prefix=roots[0][:-len("report.json")]
    original=json.loads(archive.read(prefix+"bts-receipts.json"))["records"]
    out.mkdir();start=time.perf_counter()
    src=verify()
    index,census=original_faa_index(
        pd.read_parquet(src['events']['path']),
        pd.read_parquet(src['plans']['path']))
    samples=[];feats=[];source_receipts=[];states={}
    for month in MONTHS:
        d,r=source_month(month)
        source_receipts.append(r)
        write(out/'bts-receipts.json',{'expected':len(MONTHS),
            'completed':len(source_receipts),'records':source_receipts})
        f,states[month]=source_vectors(d[['date','origin','localMinute']],index,month)
        samples.append(d);feats.append(f)
        print('E05_FORWARD_SOURCE_MONTH',month,len(d),json.dumps(states[month]),flush=True)
    d=pd.concat(samples,ignore_index=True);f=pd.concat(feats,ignore_index=True)
    audit_target_nesting(d)
    x=pd.concat([d[list(FIELDS)],f],axis=1)
    folds=chronological_folds(d)
    eligibility=support(d,x,folds)
    original_match(d,source_receipts,states,eligibility,root,original)
    report={'schema':'travnr-e06-2025-forward-catboost-v1','originalNativeReplayRequired':True,
        'status':'PREFIT','sourceMonths':list(MONTHS),'fixedForwardFolds':FOLDS,
        'fixedCandidates':list(EXPERTS),'sourceScenarios':list(SCENARIOS),
        'sourceAndFeatureSeconds':time.perf_counter()-start,
        'originalBtsRowsScanned':sum(r['rawRows'] for r in source_receipts),
        'originalFaa':src,'faaCensus':census,'sourceStatusByMonth':states,
        'cohortIdentitySha256':hashlib.sha256('\n'.join(d.identity).encode()).hexdigest(),
        'sourcePopulationIsSampled':True,'sixHubEligibleCensusEstablished':False,
        'originalSourceReceiptClocksVerified':False,'realProviderOutageRateMeasured':False,
        'sourceMasksAreHypothetical':True,'faaPlansUsedAsFeatures':False,
        'protectedMonthsOpened':False,'january2026Opened':False,
        'febMarch2026Opened':False,'independentHoldoutEvaluated':False,
        'developmentUsedForSelection':False,'januaryUsedForSelection':False,
        'partnerApproved':False,'customerReady':False,'promotionAllowed':False,
        'actualModelFitCount':0,'sourceEligibility':eligibility}
    write(out/'report.json',report)
    if not eligibility['passed']:
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT'
        write(out/'report.json',report);return
    results={}
    # One LightGBM fit per exact target/fold/expert; parallelize only two
    # independent targets to keep CI resource usage bounded.
    with ThreadPoolExecutor(max_workers=2) as pool:
        for i,(fit,val) in enumerate(folds):
            jobs={t:pool.submit(fit_target_fold,d,x,t,fit,val,i+1,
                out/('fold'+str(i+1))/t,archive,prefix,root) for t in TARGETS}
            results['fold'+str(i+1)]={t:j.result() for t,j in jobs.items()}
    fit_total=sum(v['actualModelFitCount'] for fold in results.values()
        for v in fold.values())
    if fit_total!=8:raise ValueError('E06: native-fit ledger not eight')
    report.update(status='MATCHED_2025_FORWARD_CATBOOST_RESEARCH',actualModelFitCount=fit_total,
        targetsByFold=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E06_FORWARD_CATBOOST_COMPLETED',json.dumps({'fits':fit_total,'folds':len(folds)}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);p.add_argument('archive',type=Path)
    args=p.parse_args();run(args.out,args.archive)
