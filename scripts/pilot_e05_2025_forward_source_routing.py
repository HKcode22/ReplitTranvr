#!/usr/bin/env python3
"""E05/E06: 2025-only chronological FAA specialist routing stress experiment.

Distinct from E06 parameter tuning and E05 exposed 2026 diagnosis. Uses
original immutable-source reconstruction, two forward 2025 validation folds,
five prespecified FAA availability experts and four outcome-blind source
stress scenarios. No January26/Feb-Mar26/protected label reads or promotion.
"""
import argparse,hashlib,json,time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from pilot_e05_full_year_faa_robustness import (
    source_month,source_vectors,verify,original_faa_index,training_view,mask,
    FIELDS,FAA,NET_FAA,TARGETS,PARAMS,SCENARIOS,CANDIDATES,COMPATIBLE,
    binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,
    write,sha_file)
from pilot_e04_full_year_rich import audit_target_nesting
MONTHS=tuple(f'2025-{m:02d}' for m in range(1,11))
FOLDS=(('2025-06','2025-07','2025-08'),('2025-08','2025-09','2025-10'))
EXPERTS=('CLEAN_FULL','DROPOUT_FULL','ORIGIN_SPECIALIST','PEER_SPECIALIST','STATIC')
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

def fit_target_fold(d,x,target,fit,val,fold,out):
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
        for k in FIELDS:frame[k]=pd.Categorical(frame[k],categories=cats[k])
        return frame
    val_frame=d.loc[val]
    good=val_frame[target].notna().to_numpy()
    labels=[None if pd.isna(v) else int(v) for v in val_frame[target]]
    if len(labels)!=int(val.sum()) or sum(v is not None for v in labels)!=len(yv):
        raise ValueError('E05_FORWARD_REFUSED: mismatched review/label denominator')
    trained={};receipts=[]
    for name in EXPERTS:
        raw,census=training_view(x,d[['date','origin']],tr,name)
        view=encode(raw);model=LGBMClassifier(**PARAMS);start=time.perf_counter()
        model.fit(view.loc[tr],yt,categorical_feature=list(FIELDS))
        elapsed=time.perf_counter()-start
        path=out/(name+'.txt');model.booster_.save_model(str(path))
        native=Booster(model_file=str(path));pred={}
        for scenario in SCENARIOS:
            scenario_frame=encode(mask(x,scenario)[list(view.columns)])
            vv=scenario_frame.loc[val]
            prob=model.predict_proba(vv)[:,1]
            reloaded=native.predict(vv)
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
            'parameters':PARAMS,'trainCategories':cats}
        if receipt['lastFitDate']>=receipt['firstValidationDate']:
            raise ValueError('E05_FORWARD_REFUSED: same-or-later event in fold fitting')
        receipts.append(receipt)
        write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E05_FORWARD_FIT',target,fold,name,len(yt),elapsed,flush=True)
    report={}
    for scenario in SCENARIOS:
        routed_name=COMPATIBLE[scenario]
        route=trained[routed_name][scenario]
        dropout=trained['DROPOUT_FULL'][scenario]
        clean=trained['CLEAN_FULL'][scenario]
        # The route is a priori feature-compatible, never inferred from labels.
        if set(CANDIDATES[routed_name])&set(
            FAA if scenario=='ORIGIN_UNAVAILABLE' else
            NET_FAA if scenario=='PEER_UNAVAILABLE' else
            FAA+NET_FAA if scenario=='ALL_FAA_UNAVAILABLE' else ()):
            raise ValueError('E05_FORWARD_REFUSED: route consumes removed FAA family')
        if not np.allclose(route,trained[routed_name]['NOMINAL'],atol=1e-12,rtol=0):
            raise ValueError('E05_FORWARD_REFUSED: routed expert changes despite unused source')
        candidates={'FIXED_SOURCE_COMPATIBLE':route,
            'STANDARD_DROPOUT':dropout,'CLEAN_FULL':clean}
        report[scenario]={'fixedExpert':routed_name,
            'metrics':{k:metrics(yv,v[good]) for k,v in candidates.items()},
            'pairedCompatibleMinusDropoutBrier':paired_day_ci(
                val_frame.date.to_numpy()[good],yv,dropout[good],route[good]),
            'pairedCompatibleMinusCleanBrier':paired_day_ci(
                val_frame.date.to_numpy()[good],yv,clean[good],route[good]),
            'capacity':evaluate_all_scheduled_review_budget(
                val_frame.date.to_numpy(),val_frame.identity.to_numpy(),labels,candidates)}
    r={'target':target,'fold':fold,'actualModelFitCount':len(receipts),
        'trainKnownRows':len(yt),'validationKnownRows':len(yv),
        'validationScheduledRows':len(val_frame),'fits':receipts,
        'byScenario':report,'selectionUsedJanuaryOr2026':False,
        'developmentUsedForSelection':False,'customerReady':False,
        'sourceOutagesAreSimulated':True,'promotionAllowed':False}
    write(out/'report.json',r)
    return r

def run(out):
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
    report={'schema':'travnr-e05-2025-two-forward-fold-source-compatible-review-v1',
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
                out/('fold'+str(i+1))/t) for t in TARGETS}
            results['fold'+str(i+1)]={t:j.result() for t,j in jobs.items()}
    fit_total=sum(v['actualModelFitCount'] for fold in results.values()
        for v in fold.values())
    if fit_total!=20:raise ValueError('E05_FORWARD_REFUSED: native-fit ledger not 20')
    report.update(status='MATCHED_2025_FORWARD_RESEARCH',actualModelFitCount=fit_total,
        targetsByFold=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E05_FORWARD_2025_ONLY_COMPLETED',json.dumps({
        'fits':fit_total,'folds':len(folds),
        'pairedBrier':{fn:{t:{scenario:round(
            x['pairedCompatibleMinusDropoutBrier']['catboostMinusNodeBrierPoint'],9)
            for scenario,x in rec['byScenario'].items()}
            for t,rec in vals.items()} for fn,vals in results.items()}},allow_nan=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path)
    run(p.parse_args().out)
