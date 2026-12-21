#!/usr/bin/env python3
"""BTS January-fit / February-calibrate / March-development, matched safe algorithm study.
Original April 2024 outcomes never enter. No model choice from exposed March.
"""
import argparse,hashlib,json,datetime,time,os
from pathlib import Path
FIELDS=('carrier','origin','dest','route','month','dow','hour','hourbin','distancebin')
HEADS=('cancellation','operated_15','operated_30','operated_60','operated_120','material_60')
SPLITS={'train':('2024-01-01','2024-01-31'),'calibration':('2024-02-01','2024-02-29'),
        'comparison':('2024-03-01','2024-03-31')}
def need(p,what):
    if not p:raise ValueError('MODERN_BTS_PRETRAIN_REFUSED: '+what)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def verified_rows(cohort,baseline):
    manifest=json.loads((cohort/'cohort.json').read_text())
    report=json.loads(baseline.read_text())
    need(manifest.get('status')=='DEVELOPMENT_SOURCE_COHORT_ONLY'
         and manifest.get('holdoutExported') is False and manifest.get('holdoutOutcomes')=='SEALED'
         and report.get('cohort',{}).get('holdout',{}).get('outcomes')=='SEALED'
         and manifest.get('sourceSha256')==report.get('sourceSha256')
         and manifest.get('sourceAudit')==report.get('sourceAudit')
         and manifest.get('sourceSelectionMode')=='SCHEDULE_ONLY_ALL_OUTCOMES',
         'Source manifest, April seal, data selection or original SHA mismatch')
    if set(manifest.get('cohort',{}))!={'train','calibration','comparison','sealed'}:need(False,'Cohort partitions')
    need(manifest['cohort']['sealed']>0 and
         all(manifest['cohort'][s]==report['cohort'][s] for s in SPLITS)
         and manifest['cohort']['sealed']==report['cohort']['holdout']['rows'],
         'Source train/calibration/development denominators')
    seen=set();rows=[];counts={s:0 for s in SPLITS};unique={s:{k:set() for k in FIELDS} for s in SPLITS}
    unknown={s:{k:0 for k in FIELDS} for s in SPLITS}
    for line in (cohort/'development.jsonl').open():
        r=json.loads(line)
        need(type(r)==dict and set(r)==({'split','date','identity','fields','labels'}|({'nodeReference'} if r.get('split')=='comparison' else set())),
             'Unexpected source field, outcome leakage or reference outside comparison')
        s=r['split'];date=r['date']
        need(s in SPLITS and type(date)==str and SPLITS[s][0]<=date<=SPLITS[s][1]
             and datetime.date.fromisoformat(date).isoformat()==date,
             'Invalid chronological split or protected service date')
        # The frozen JS export uses an ephemeral six-field *public flight*
        # schedule key, while some old fixtures use an already hashed key.
        # Check its exact schedule-field consistency, hash it immediately in
        # memory, and never emit raw flight numbers in our trained artifacts.
        identity=r['identity']
        x=r['fields'];lab=r['labels']
        raw_schedule_key=(type(identity)==str and '|' in identity)
        if raw_schedule_key:
            parts=identity.split('|')
            key_valid=(len(parts)==6 and parts[0]==date and
                parts[1]==x.get('carrier') and parts[3]==x.get('origin') and
                parts[4]==x.get('dest') and
                parts[2].isdigit() and 1<=len(parts[2])<=5 and
                len(parts[5])==4 and parts[5].isdigit() and
                0<=int(parts[5][:2])<24 and 0<=int(parts[5][2:])<60 and
                int(parts[5][:2])==int(x.get('hour','-1')))
            need(key_valid,'Raw public schedule key inconsistent with source feature')
            anonymous=hashlib.sha256(identity.encode()).hexdigest()
        else:
            need(type(identity)==str and len(identity)==64 and
                all(c in '0123456789abcdef' for c in identity),
                'Invalid anonymous or source schedule identity')
            anonymous=identity
        need(anonymous not in seen,'Duplicate public flight schedule identity')
        seen.add(anonymous)
        r['identity']=anonymous
        need(type(x)==dict and set(x)==set(FIELDS)
             and all(type(v)==str and 0<len(v)<=150 for v in x.values())
             and x['route']==x['origin']+'-'+x['dest']
             and x['month']==str(int(date[5:7]))
             and x['hourbin']==str(int(x['hour'])//4)
             and 0<=int(x['hour'])<=23
             and type(lab)==dict and set(lab)==set(HEADS)
             and all(v is None or type(v)==int and v in (0,1) for v in lab.values()),
             'Static nine predictors, target family, label or self-consistency violation')
        if lab['cancellation']==1:need(lab['material_60']==1,'Cancellation material target conflict')
        if lab['cancellation']==0 and lab['operated_60'] is not None:
            need(lab['material_60']==lab['operated_60'],'Material vs operated 60 mismatch')
        if s=='comparison':
            pred=r['nodeReference']
            need(type(pred)==dict and set(pred)==set(HEADS) and
                 all(type(z) in (float,int) and 0<=z<=1 for z in pred.values()),
                 'Missing/malformed same-flight original model reference')
        else:need('nodeReference' not in r,'Reference leaked into fit/calibration')
        rows.append(r);counts[s]+=1
        for k in FIELDS:
            unique[s][k].add(x[k])
            if not x[k]:unknown[s][k]+=1
    need(all(counts[s]==manifest['cohort'][s] for s in SPLITS),'Unexpected full cohort population')
    need(all(len(unique['train'][k])>0 for k in FIELDS),'Unfit feature')
    quality={'sourceCohortSha256':sha(cohort/'development.jsonl'),
       'manifestSha256':sha(cohort/'cohort.json'),'cleanedRows':len(rows),
       'roleRows':counts,'featureColumns':list(FIELDS),
       'trainOnlyCategoryCardinality':{k:len(unique['train'][k]) for k in FIELDS},
       'unseenDevelopmentCategories':{k:len(unique['comparison'][k]-unique['train'][k]) for k in FIELDS},
       'missingFields':unknown,'sourceLeakageGatePassed':True,
       'noProtectedAprilOutcomes':True,'chronologyStrict':True,
       'noAsOfFlightReceipts':True,'customerReady':False}
    return rows,quality,report
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('cohort',type=Path);ap.add_argument('node_report',type=Path)
    ap.add_argument('--out',type=Path,required=True);ap.add_argument('--device',choices=('cpu','gpu'),default='cpu')
    ap.add_argument('--tabiclv2',action='store_true');ap.add_argument('--tabicl-fit-rows',type=int,default=8000)
    a=ap.parse_args()
    actual_start_utc=datetime.datetime.now(datetime.timezone.utc).isoformat()
    whole_run_started=time.perf_counter()
    rows,quality,base=verified_rows(a.cohort,a.node_report)
    # Every gate above runs BEFORE the first model fit or importing accelerator libraries.
    import numpy as np
    from sklearn.preprocessing import OneHotEncoder,OrdinalEncoder
    from catboost import CatBoostClassifier
    from lightgbm import LGBMClassifier
    from xgboost import XGBClassifier
    from compare_family_catboost import metrics,calibrate,paired_day_ci
    from review_budget import evaluate_review_budget
    X=np.asarray([[r['fields'][k] for k in FIELDS] for r in rows],dtype=object)
    S=np.asarray([r['split'] for r in rows])
    dates=np.asarray([r['date'] for r in rows]);identities=np.asarray([r['identity'] for r in rows])
    pre=OneHotEncoder(handle_unknown='ignore',sparse_output=True,dtype=np.float32)
    pre.fit(X[S=='train'])
    encoded=pre.transform(X)
    # TabICLv2 receives ordinal codes (not outcome-derived encodings) fit only in Jan.
    ordinal=OrdinalEncoder(handle_unknown='use_encoded_value',unknown_value=-1)
    ordinal.fit(X[S=='train'])
    as_num=ordinal.transform(X).astype(np.float32)
    a.out.mkdir(parents=True,exist_ok=False)
    study={'schema':'travnr-pilot-matched-modern-research-v1',
      'status':'SOURCE_MATCHED_JAN_FEB_MARCH_ALGORITHM_EXPLORATION_NO_PROMOTION',
      'quality':quality,'modelFamilyAlgorithms':['catboost','lightgbm','xgboost'],
      'deviceRequested':a.device,'sourceCohort':base['cohort'],
      'holdoutEvaluated':False,'customerReady':False,'promotionAllowed':False,
      'asOfHorizonQualified':False,'developmentAlreadyViewed':True,'heads':{},
      'trainingEvidence':{
          'schema':'travnr-pilot-real-original-bts-algorithm-timing-v1',
          'startedUtc':actual_start_utc,'workflowHeadSha':os.environ.get('GITHUB_SHA'),
          'usesOriginalOfficialBts':True,'originalSourceManifestSha256':quality['manifestSha256'],
          'originalNormalizedCohortSha256':quality['sourceCohortSha256'],
          'labelsFromProtectedAprilUsed':False,'combinedV2TeammateWeightsReproduced':False,
          'customerReady':False}}
    for name in ('cancellation','material_60'):
        y=np.asarray([r['labels'][name] for r in rows],dtype=object)
        eligible=np.asarray([v is not None for v in y])
        masks={s:(S==s)&eligible for s in SPLITS}
        labels={s:np.asarray(y[mask],dtype=np.int8) for s,mask in masks.items()}
        need(all(len(v)>=25 and 0<v.sum()<len(v) for v in labels.values()),
             'Insufficient observed classes/denominator '+name)
        dev=masks['comparison'];ref=np.asarray([r['nodeReference'][name] for r,ok in zip(rows,dev) if ok],dtype=float)
        need(len(ref)==base['targets'][name]['comparedOn'] and
             abs(metrics(labels['comparison'],ref)['brier']-base['targets'][name]['model']['brier'])<1e-8,
             'Original model score/target mismatch '+name)
        variants={}
        defs={
          'catboost':CatBoostClassifier(iterations=240,depth=6,learning_rate=.06,l2_leaf_reg=6,
               loss_function='Logloss',random_seed=20261219,thread_count=2,verbose=False,
               task_type='GPU' if a.device=='gpu' else 'CPU',allow_writing_files=False),
          'lightgbm':LGBMClassifier(n_estimators=240,max_depth=6,num_leaves=31,learning_rate=.06,
               min_child_samples=25,n_jobs=2,random_state=20261219,verbosity=-1),
          'xgboost':XGBClassifier(n_estimators=240,max_depth=6,learning_rate=.06,
               subsample=1,colsample_bytree=1,reg_lambda=6,random_state=20261219,
               tree_method='hist',device='cuda' if a.device=='gpu' else 'cpu',n_jobs=2,
               eval_metric='logloss')
        }
        for label,clf in defs.items():
            xm=X if label=='catboost' else encoded
            kws={'cat_features':list(range(len(FIELDS)))} if label=='catboost' else {}
            single_fit_start=time.perf_counter()
            fit_at_utc=datetime.datetime.now(datetime.timezone.utc).isoformat()
            clf.fit(xm[masks['train']],labels['train'],**kws)
            actual_fit_seconds=time.perf_counter()-single_fit_start
            pc=clf.predict_proba(xm[masks['calibration']])[:,1]
            pd=clf.predict_proba(xm[dev])[:,1]
            scaled,offset=calibrate(pc,labels['calibration'],pd)
            fn=a.out/(name+'-'+label+('.cbm' if label=='catboost' else '.json' if label=='xgboost' else '.txt'))
            if label=='catboost':clf.save_model(str(fn))
            elif label=='xgboost':clf.save_model(str(fn))
            else:clf.booster_.save_model(str(fn))
            variants[label]={'raw':metrics(labels['comparison'],pd),
              'febIntercept':metrics(labels['comparison'],scaled),
              'frozenInterceptShift':offset,
              'pairedCalibratedMinusNode':paired_day_ci(dates[dev],labels['comparison'],ref,scaled),
              'modelSha256':sha(fn),'trainingRows':int(masks['train'].sum()),
              'comparisonRows':int(dev.sum()),'featureSchema':'FROZEN_NINE_STATIC_SCHEDULE',
              'modelSelectionPerformed':False,'customerReady':False,
              'fitSeconds':actual_fit_seconds,'fitStartedUtc':fit_at_utc,
              'fitCompletedUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),
              'timingMeasuredFromRealModelFitNotEstimate':True,
              'trainingWorkflowHeadSha':os.environ.get('GITHUB_SHA'),
              'trainedFromIndependentPilotReferenceNotTeammateV2':True}
            if label=='lightgbm':
                print('REAL_ORIGINAL_BTS_LIGHTGBM_TRAINING_PROOF',json.dumps({
                    'head':name,'algorithm':'LightGBM','actualFitSeconds':actual_fit_seconds,
                    'trainedRows':variants[label]['trainingRows'],
                    'modelSha256':variants[label]['modelSha256'],
                    'exactHeadSha':os.environ.get('GITHUB_SHA'),
                    'referenceSourceSha256':quality['sourceCohortSha256'],
                    'businessHead':name,'customerReady':False,
                    'teammateCombinedV2Retraining':False}),flush=True)
        if a.tabiclv2:
            need(a.device=='gpu' and 1000<=a.tabicl_fit_rows<=20000,
                 'TabICLv2 requires owner-selected GPU and bounded fit-only context')
            from tabicl import TabICLClassifier
            ids=np.flatnonzero(masks['train'])
            context=sorted(ids,key=lambda i:hashlib.sha256(identities[i].encode()).digest())[:a.tabicl_fit_rows]
            need(0<labels['train'].sum()<len(labels['train']) and
                 0<np.sum(y[context].astype(int))<len(context),'Both classes in label-blind context')
            model=TabICLClassifier(checkpoint_version='tabicl-classifier-v2-20260212.ckpt',
               n_estimators=4,batch_size=1,device='cuda',random_state=20261219)
            model.fit(as_num[context],y[context].astype(int))
            def chunks(mask):
                ix=np.flatnonzero(mask)
                return np.concatenate([model.predict_proba(as_num[j])[:,1]
                    for j in (ix[i:i+512] for i in range(0,len(ix),512))])
            pc=chunks(masks['calibration']);pd=chunks(dev)
            scaled,offset=calibrate(pc,labels['calibration'],pd)
            variants['tabiclv2']={'raw':metrics(labels['comparison'],pd),
                'febIntercept':metrics(labels['comparison'],scaled),
                'frozenInterceptShift':offset,
                'pairedCalibratedMinusNode':paired_day_ci(dates[dev],labels['comparison'],ref,scaled),
                'contextRows':len(context),'contextHashSelectionUsesLabels':False,
                'modelCheckpoint':'tabicl-classifier-v2-20260212.ckpt',
                'checkpointRightsCommerciallyIndependentlyVerified':False,
                'modelSelectionPerformed':False,'customerReady':False}
        study['heads'][name]={'observed':{s:{'rows':len(v),'positives':int(v.sum())}
             for s,v in labels.items()},'nodeReference':metrics(labels['comparison'],ref),
             'variants':variants,'comparisonIdentitiesSha256':hashlib.sha256(
                 '\n'.join(identities[dev]).encode()).hexdigest()}
        print('MODERN_MATCHED_HEAD',name,json.dumps({k:{'rawBrier':v['raw']['brier'],
            'febInterceptBrier':v['febIntercept']['brier']} for k,v in variants.items()}),flush=True)
    study['trainingEvidence']['wallSecondsIncludingValidationAndAllFits']=time.perf_counter()-whole_run_started
    study['trainingEvidence']['completedUtc']=datetime.datetime.now(datetime.timezone.utc).isoformat()
    (a.out/'report.json').write_text(json.dumps(study,indent=2,allow_nan=False)+'\n')
    print('MODERN_BTS_MATCHED_NO_LIVE_MODEL_PROMOTION',json.dumps(
      {'sourceRows':quality['cleanedRows'],'device':a.device,'status':study['status']}))
if __name__=='__main__':main()
