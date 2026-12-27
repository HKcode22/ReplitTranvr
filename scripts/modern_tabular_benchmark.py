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

# Predeclared engineering hypothesis (before any new source fit):
# Does bounded inverse-frequency positive weighting improve rare cancellation
# review capture across THREE fixed algorithms without spoiling Feb-calibrated
# probabilities? This is an exposed-March *development* diagnosis only.
REVIEW_CAPACITIES=(.05,.10,.20)
def positive_training_weight(train_labels):
    import math
    y=list(train_labels)
    need(len(y)>=25 and all(type(v) in (int,) and v in (0,1) for v in y),
         'Invalid training-only class-weight cohort')
    positive=sum(y)
    need(0<positive<len(y),'Cannot weight cohort without both training classes')
    return float(min(8.0,max(1.0,math.sqrt((len(y)-positive)/positive))))

def all_scheduled_reviewer_budget(dates,identities,labels,predictions):
    import math
    vals=list(labels);d=list(dates);ids=list(identities)
    need(len(vals)>0 and len(vals)==len(d)==len(ids) and
         all(v is None or type(v)==int and v in (0,1) for v in vals) and
         all(type(v)==str and datetime.date.fromisoformat(v).isoformat()==v
             for v in d) and
         all(type(v)==str and len(v)==64 for v in ids) and
         len(set(ids))==len(ids),
         'Invalid all-scheduled scored review population')
    need(type(predictions)==dict and predictions and
         all(type(k)==str and len(p)==len(vals) and
             all(type(z) in (float,int) and math.isfinite(z) and 0<=z<=1 for z in p)
             for k,p in predictions.items()),
         'Invalid all-scheduled review scores')
    days=sorted(set(d))
    known_events=sum(v==1 for v in vals)
    unknown=sum(v is None for v in vals)
    by_day={day:[i for i,date in enumerate(d) if date==day] for day in days}
    result={}
    for fraction in REVIEW_CAPACITIES:
        reviewed=0;expected=0.0
        rankers={k:{'caughtKnownEvents':0,'unknownOutcomeReviews':0,
                    'knownNonEventReviews':0} for k in predictions}
        for day,idx in by_day.items():
            k=int(math.ceil(len(idx)*fraction))
            reviewed+=k
            expected+=k*sum(vals[i]==1 for i in idx)/len(idx)
            for name,scores in predictions.items():
                picks=sorted(idx,key=lambda i:(-scores[i],ids[i]))[:k]
                a=rankers[name]
                a['caughtKnownEvents']+=sum(vals[i]==1 for i in picks)
                a['unknownOutcomeReviews']+=sum(vals[i] is None for i in picks)
                a['knownNonEventReviews']+=sum(vals[i]==0 for i in picks)
        for metrics in rankers.values():
            metrics['missedKnownEvents']=known_events-metrics['caughtKnownEvents']
            metrics['knownEventRecall']=metrics['caughtKnownEvents']/known_events if known_events else None
            need(sum(metrics[k] for k in ('caughtKnownEvents','unknownOutcomeReviews',
                                          'knownNonEventReviews'))==reviewed,
                 'Reviewer known/unknown accounting mismatch')
        result[str(fraction)]={'dailyCapacityFraction':fraction,'dailyDates':len(days),
             'scheduledRows':len(vals),'knownEvents':known_events,
             'unknownOutcomes':unknown,'reviewSlots':reviewed,
             'expectedUniformRandomKnownCaptures':expected,'rankers':rankers,
             'allScheduledDenominatorNotJustScoredOrKnownLabels':True,
             'outcomeUnknownNeverTreatedAsNegative':True}
    return {'status':'EXPOSED_MARCH_STATIC_SCHEDULE_REVIEW_DIAGNOSTIC_NOT_CUSTOMER',
            'sameScheduleAndDailyBudgetsForEveryAlgorithm':True,
            'noModelChosenUsingComparisonOutcomes':True,'capacities':result}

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
      'experimentalComparison':'MATCHED_UNWEIGHTED_VS_TRAIN_ONLY_BOUNDED_CLASS_WEIGHT',
      'predeclaredPrimaryDiagnostic':'MARCH_ALL_SCHEDULED_DAILY_5_10_20_PERCENT_RARE_EVENT_CAPTURE_AND_BRIER',
      'noAircraftAssignmentAtCutoffEvidence':True,
      'modelWeightsNotLiveOrSelected':True,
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
        # Original same-cohort three model families plus fixed class-weighted
        # rare-event alternatives, without label-dependent hyperparameter search.
        # Training class weights come strictly from January, NOT March or April.
        train_positive_weight=positive_training_weight(labels['train'].tolist())
        allcomp=S=='comparison'
        comparison_known=eligible[allcomp]
        comparison_identifiers=identities[allcomp].tolist()
        comparison_labels=y[allcomp].tolist()
        same_input_baseline=np.asarray([r['nodeReference'][name]
            for r,ok in zip(rows,allcomp) if ok],dtype=float)
        scores_for_review={'nodeReference':same_input_baseline.tolist()}
        for label,template in defs.items():
            for treatment in ('regularized','bounded_class_weight'):
                key=label if treatment=='regularized' else label+'_balanced'
                if treatment=='regularized':
                    clf=template
                    weight=np.ones(len(labels['train']),dtype=float)
                else:
                    # No learned hyperparameter or comparator label may choose this
                    # weight. The same seed/model settings apply to each algorithm.
                    if label=='catboost':
                        clf=CatBoostClassifier(iterations=240,depth=6,learning_rate=.06,
                            l2_leaf_reg=6,loss_function='Logloss',random_seed=20261219,
                            thread_count=2,verbose=False,
                            task_type='GPU' if a.device=='gpu' else 'CPU',allow_writing_files=False)
                    elif label=='lightgbm':
                        clf=LGBMClassifier(n_estimators=240,max_depth=6,num_leaves=31,
                            learning_rate=.06,min_child_samples=25,n_jobs=2,
                            random_state=20261219,verbosity=-1)
                    else:
                        clf=XGBClassifier(n_estimators=240,max_depth=6,learning_rate=.06,
                            subsample=1,colsample_bytree=1,reg_lambda=6,
                            random_state=20261219,tree_method='hist',
                            device='cuda' if a.device=='gpu' else 'cpu',n_jobs=2,
                            eval_metric='logloss')
                    weight=np.where(labels['train']==1,train_positive_weight,1.0)
                xm=X if label=='catboost' else encoded
                kws={'cat_features':list(range(len(FIELDS)))} if label=='catboost' else {}
                single_fit_start=time.perf_counter()
                fit_at_utc=datetime.datetime.now(datetime.timezone.utc).isoformat()
                clf.fit(xm[masks['train']],labels['train'],sample_weight=weight,**kws)
                actual_fit_seconds=time.perf_counter()-single_fit_start
                pc=clf.predict_proba(xm[masks['calibration']])[:,1]
                all_prob=clf.predict_proba(xm[allcomp])[:,1]
                scaled_all,offset=calibrate(pc,labels['calibration'],all_prob)
                known_prob=all_prob[comparison_known]
                known_scaled=scaled_all[comparison_known]
                need(len(known_prob)==len(labels['comparison']) and
                     len(scaled_all)==len(comparison_labels),
                     'Original same-calendar support mismatch')
                filename=name+'-'+key+('.cbm' if label=='catboost' else
                     '.json' if label=='xgboost' else '.txt')
                fn=a.out/filename
                if label=='catboost':clf.save_model(str(fn))
                elif label=='xgboost':clf.save_model(str(fn))
                else:clf.booster_.save_model(str(fn))
                scores_for_review[key]=scaled_all.tolist()
                variants[key]={'raw':metrics(labels['comparison'],known_prob),
                    'febIntercept':metrics(labels['comparison'],known_scaled),
                    'frozenInterceptShift':offset,
                    'pairedCalibratedMinusNode':paired_day_ci(
                        dates[dev],labels['comparison'],ref,known_scaled),
                    'modelSha256':sha(fn),'trainingRows':int(masks['train'].sum()),
                    'comparisonRows':int(dev.sum()),
                    'allScheduledComparisonRows':len(comparison_labels),
                    'trainPositiveWeight':float(train_positive_weight if
                        treatment=='bounded_class_weight' else 1.0),
                    'classWeightForm':'TRAIN_JAN_SQRT_NEG_POS_CAPPED_AT_8' if
                        treatment=='bounded_class_weight' else 'UNWEIGHTED',
                    'featureSchema':'FROZEN_NINE_STATIC_SCHEDULE',
                    'finalBtsTailOrObservedWeatherUsed':False,
                    'actualFlightScheduleAsOfT2IndependentlyVerified':False,
                    'modelSelectionPerformed':False,'customerReady':False,
                    'fitSeconds':actual_fit_seconds,'fitStartedUtc':fit_at_utc,
                    'fitCompletedUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    'timingMeasuredFromRealModelFitNotEstimate':True,
                    'trainingWorkflowHeadSha':os.environ.get('GITHUB_SHA'),
                    'trainedFromIndependentPilotReferenceNotTeammateV2':True}
                print('REAL_ORIGINAL_BTS_MATCHED_TRAIN',json.dumps({
                    'head':name,'algorithm':key,'realTrainingRows':variants[key]['trainingRows'],
                    'fitSeconds':round(actual_fit_seconds,5),'weight':variants[key]['trainPositiveWeight'],
                    'savedModelHashSha256':variants[key]['modelSha256'],
                    'customerReady':False,'protectedAprilRead':False}),flush=True)
        review=all_scheduled_reviewer_budget(
            dates[allcomp].tolist(),comparison_identifiers,comparison_labels,
            scores_for_review)
        need(set(scores_for_review)=={'nodeReference','catboost','catboost_balanced',
            'lightgbm','lightgbm_balanced','xgboost','xgboost_balanced'},
            'Original, three families and balanced alternatives incomplete')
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
        study['heads'][name]={'allScheduledReview':review,
            'sameMarchCohortNodeAndSixModelsNoAutoChoice':True,
            'trainOnlyBoundedPositiveWeight':train_positive_weight,
            'observed':{s:{'rows':len(v),'positives':int(v.sum())}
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
