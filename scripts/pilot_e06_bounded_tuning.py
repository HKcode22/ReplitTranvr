#!/usr/bin/env python3
"""E06: bounded chronological LightGBM tuning on original full-year FAA cohort.
Inner folds use only 2025 labels. January calibrates final fits; exposed Feb-Mar
is diagnosis only. No paid source, live receiver proof or promotion.
"""
import argparse,hashlib,json,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier,Booster
from pilot_e05_full_year_faa_robustness import (MONTHS,source_month,source_vectors,partition,verify,original_faa_index,
    FIELDS,FAA,NET_FAA,TARGETS,PARAMS,write,sha_file,binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_2025_calibration_study import error_slices

CONFIGS={'BASELINE':dict(PARAMS),
    'COMPACT':{**PARAMS,'num_leaves':15,'min_child_samples':120,'reg_lambda':12,'n_estimators':400,'learning_rate':.025},
    'RICHER':{**PARAMS,'num_leaves':63,'min_child_samples':90,'reg_lambda':10,'n_estimators':400,'learning_rate':.025}}
FOLDS=(('2025-06','2025-08'),('2025-08','2025-10'))
# Predeclared preference for simpler baseline when improvement is negligible.
MIN_IMPROVEMENT=0.00005

def inner_masks(d):
    m=partition(d);months=d.date.str[:7]
    result=[]
    for fit_end,val_end in FOLDS:
        train=(months<=fit_end).to_numpy()&m['train']
        val=((months>fit_end)&(months<=val_end)).to_numpy()&m['train']
        if not train.any() or not val.any() or (train&val).any() or not (d.loc[train,'date'].max()<d.loc[val,'date'].min()):
            raise ValueError('Invalid forward fold support or chronology')
        result.append((train,val))
    if (result[0][1]&result[1][1]).any():raise ValueError('Validation folds overlap')
    return result

def choose_config(scores):
    if set(scores)!=set(CONFIGS) or any(not np.isfinite(v) or not 0<=v<=1 for v in scores.values()):
        raise ValueError('Exact finite predeclared fold score inventory')
    winner=min(scores,key=lambda k:(scores[k],list(CONFIGS).index(k)))
    return winner if scores[winner]<scores['BASELINE']-MIN_IMPROVEMENT else 'BASELINE'

def fit_native(x,d,target,train,predict_masks,config,out):
    if config not in CONFIGS or (not x.index.equals(d.index)) or np.asarray(train).shape!=(len(d),):
        raise ValueError('Invalid fit scope')
    m=partition(d);train=np.asarray(train,dtype=bool)
    if (train&~m['train']).any() or d.loc[train,target].isna().any():raise ValueError('Fit must contain only known 2025 rows')
    y=binary_labels(d.loc[train,target].to_numpy())
    if min(int(y.sum()),len(y)-int(y.sum()))<100:raise ValueError('Insufficient training classes')
    # Vocabulary fits on the particular training fold only, not later dates.
    cats={k:sorted(x.loc[train,k].unique().tolist()) for k in FIELDS};xx=x.copy()
    for k in FIELDS:xx[k]=pd.Categorical(xx[k],categories=cats[k])
    model=LGBMClassifier(**CONFIGS[config]);start=time.perf_counter()
    model.fit(xx.loc[train],y,categorical_feature=list(FIELDS));elapsed=time.perf_counter()-start
    model.booster_.save_model(str(out));loaded=Booster(model_file=str(out));pred={}
    for key,mask in predict_masks.items():
        if np.asarray(mask).shape!=(len(d),) or (np.asarray(mask,dtype=bool)&train).any():raise ValueError('Prediction overlaps fit rows')
        v=xx.loc[mask];p=model.predict_proba(v)[:,1]
        if not np.allclose(p,loaded.predict(v),rtol=0,atol=1e-10):raise ValueError('Native reload parity failure')
        pred[key]=p
    rec={'target':target,'config':config,'fitRows':len(y),'fitEvents':int(y.sum()),'fitSeconds':elapsed,
        'firstFitDate':d.loc[train,'date'].min(),'lastFitDate':d.loc[train,'date'].max(),
        'nativeReloadParity':True,'artifact':out.name,'modelSha256':sha_file(out),'parameters':CONFIGS[config],
        'trainCategories':cats,'features':list(x.columns)}
    return rec,pred

def fit_target(d,x,target,out):
    out.mkdir();m=partition(d);folds=inner_masks(d);known=d[target].notna().to_numpy();receipts=[];fold_scores={}
    def record(rec,stage):
        rec['stage']=stage;receipts.append(rec)
        write(out/'partial-fit-receipts.json',{'actualModelFitCount':len(receipts),'fits':receipts})
        print('ACTUAL_E06_FIT',target,stage,rec['config'],rec['fitRows'],rec['fitSeconds'],flush=True)
    for config in CONFIGS:
        reports=[]
        for i,(train,val) in enumerate(folds):
            tr=train&known;va=val&known;y=binary_labels(d.loc[va,target].to_numpy())
            if min(int(y.sum()),len(y)-int(y.sum()))<100:raise ValueError('Insufficient inner validation classes')
            stage='INNER_'+str(i+1);rec,p=fit_native(x,d,target,tr,{'inner':va},config,out/(stage+'_'+config+'.txt'))
            score=metrics(y,p['inner']);reports.append({'fold':i+1,'firstValidationDate':d.loc[va,'date'].min(),
                'lastValidationDate':d.loc[va,'date'].max(),'validationRows':len(y),'validationEvents':int(y.sum()),'metrics':score})
            record(rec,stage)
        fold_scores[config]=reports
    pooled={c:sum(r['validationRows']*r['metrics']['brier'] for r in rs)/sum(r['validationRows'] for r in rs) for c,rs in fold_scores.items()}
    selected=choose_config(pooled)
    # Selection is written before computing January calibration or development metrics.
    selection={'criterion':'POOLED_2025_FORWARD_FOLD_RAW_BRIER','minimumImprovementOverBaseline':MIN_IMPROVEMENT,
        'scores':pooled,'selected':selected,'selectionUsedJanuaryOrDevelopment':False}
    write(out/'selection.json',selection)
    tr=m['train']&known;ca=m['calibration']&known;dv=m['development'];dev=d.loc[dv];good=dev[target].notna().to_numpy()
    yc=binary_labels(d.loc[ca,target].to_numpy());yd=binary_labels(dev.loc[good,target].to_numpy())
    if any(min(int(y.sum()),len(y)-int(y.sum()))<100 for y in (yc,yd)):raise ValueError('Insufficient final diagnostic support')
    predictions={};final={}
    for config in dict.fromkeys(('BASELINE',selected)):
        rec,p=fit_native(x,d,target,tr,{'calibration':ca,'development':dv},config,out/('FINAL_'+config+'.txt'))
        q,shift=calibrate(p['calibration'],yc,p['development']);predictions[config]=q
        final[config]={'raw':metrics(yd,p['development'][good]),'calibrated':metrics(yd,q[good]),'januaryIntercept':shift}
        record(rec,'FINAL')
    pred={'BASELINE':predictions['BASELINE'],'INNER_SELECTED':predictions[selected],
        'TRAIN_PREVALENCE':np.full(len(dev),float(d.loc[tr,target].mean()))}
    report={'target':target,'actualModelFitCount':len(receipts),'fits':receipts,'innerFoldScores':fold_scores,
        'selection':selection,'baselineWinnerReused':selected=='BASELINE','finalMetrics':final,
        'scheduledDevelopmentRows':len(dev),'knownDevelopmentRows':len(yd),
        'pairedSelectedMinusBaselineBrier':paired_day_ci(dev.date.to_numpy()[good],yd,pred['BASELINE'][good],pred['INNER_SELECTED'][good]),
        'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),
            [None if pd.isna(v) else int(v) for v in dev[target]],pred),
        'errorSlices':error_slices(dev,target,pred),'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report);return report

def run(out):
    out.mkdir();start=time.perf_counter();src=verify()
    idx,census=original_faa_index(pd.read_parquet(src['events']['path']),pd.read_parquet(src['plans']['path']))
    ds=[];fs=[];receipts=[];states={}
    for month in MONTHS:
        d,r=source_month(month);receipts.append(r);write(out/'bts-receipts.json',{'expected':15,'completed':len(receipts),'records':receipts})
        f,states[month]=source_vectors(d[['date','origin','localMinute']],idx,month);ds.append(d);fs.append(f)
        print('E06_SOURCE_MONTH',month,len(d),json.dumps(states[month]),flush=True)
    d=pd.concat(ds,ignore_index=True);f=pd.concat(fs,ignore_index=True);m=partition(d)
    coverage={k:{'scheduled':int(v.sum()),'originKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),
        'peerKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum())} for k,v in m.items()}
    report={'schema':'travnr-pilot-e06-bounded-chronological-tuning-v1','status':'PREFIT','sourceMonths':list(MONTHS),
        'sourceCoverage':coverage,'sourceStatusByMonth':states,'originalFaa':src,'faaCensus':census,
        'originalBtsRowsScanned':sum(r['rawRows'] for r in receipts),'cohortIdentitySha256':hashlib.sha256('\n'.join(d.identity).encode()).hexdigest(),
        'fixedConfigs':CONFIGS,'fixedFoldMonthEnds':FOLDS,'actualModelFitCount':0,'sourceAndFeatureSeconds':time.perf_counter()-start,
        'protectedMonthsOpened':False,'independentHoldoutEvaluated':False,'developmentUsedForSelection':False,'januaryUsedForSelection':False,
        'historicalReceiverReceiptVerified':False,'customerReady':False,'promotionAllowed':False}
    write(out/'report.json',report)
    if not all(v['originKnown']>=100 and v['peerKnown']>=100 for v in coverage.values()):
        report['status']='SOURCE_SUPPORT_HOLD_NO_FIT';write(out/'report.json',report);return
    x=pd.concat([d[list(FIELDS)],f],axis=1)
    if list(x.columns)!=list(FIELDS)+list(FAA)+list(NET_FAA) or not x.index.equals(d.index):raise ValueError('Matched feature schema')
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={t:pool.submit(fit_target,d,x,t,out/t) for t in TARGETS};results={t:j.result() for t,j in jobs.items()}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(r['actualModelFitCount'] for r in results.values()),
        targets=results,totalSeconds=time.perf_counter()-start);write(out/'report.json',report)
    print('E06_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'targets':{t:{'selection':r['selection'],'finalMetrics':r['finalMetrics']} for t,r in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
