#!/usr/bin/env python3
"""Genuine four-algorithm source-matched no-operating-tail BTS fallback RESEARCH.

Fits 2025 original BTS static schedule features, calibrates Jan-Mar 2026,
and reviews previously exposed Apr-Jun 2026. 2024 Jan-Mar labels are used
ONLY for frozen historical carrier-route reference. Never uses actual BTS
final tail, observed weather, future schedule, protected April 2024 or Jul-Oct
2026 labels, and never commissions a live T-2/T-6 model.
"""
import argparse
import hashlib
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.preprocessing import OneHotEncoder
from sklearn.linear_model import SGDClassifier
from pilot_unknown_tail_fusion import FUSIONS, fixed_fusions

HEADS = ('cancellation', 'material_60')
FEATURES = ('carrier','origin','dest','route','month','dow','hour','hourbin','distancebin')
ALGORITHMS = ('logistic_sgd','lightgbm','catboost','xgboost')
ROLES = ('train','calibration','comparison')


def require(value, message):
    if not value:
        raise ValueError('PILOT_UNKNOWN_TAIL_RESEARCH_REFUSED: '+message)


def digest(path):
    h=hashlib.sha256()
    with Path(path).open('rb') as src:
        for part in iter(lambda:src.read(1<<20),b''):
            h.update(part)
    return h.hexdigest()


def validate_source(frame,manifest,expected_sha):
    """Validate complete source contract BEFORE importing any trainable model."""
    require(manifest.get('status')=='LARGE_SCHEDULE_FIRST_RESEARCH_ONLY' and
        manifest.get('selection')=='EQUAL_MONTH_CAP_RESERVOIR_BEFORE_OUTCOME_ELIGIBILITY; NOT POPULATION_PROPORTIONAL'
        and manifest.get('holdoutExported') is False and manifest.get('customerReady') is False,
        'Unapproved source selection, protected holdout, or promotion')
    require(isinstance(expected_sha,str) and len(expected_sha)==40 and
        all(x in '0123456789abcdef' for x in expected_sha) and
        manifest.get('codeSha')==expected_sha,'Original run/code SHA mismatch')
    require(manifest.get('months')==[
        *(f'2024-{m:02d}' for m in range(1,4)),
        *(f'2025-{m:02d}' for m in range(1,13)),
        *(f'2026-{m:02d}' for m in range(1,7))],
        'Frozen public BTS source calendar changed')
    require(list(frame.columns)==['split','date','identity',*FEATURES,*HEADS],
        'Unknown dynamic/final-tail/postflight predictor or changed label fields')
    require(len(frame)>0 and frame['identity'].is_unique and
        frame['identity'].astype(str).str.fullmatch('[0-9a-f]{64}').all(),
        'Duplicate or invalid flight identity')
    require(set(frame['split'])=={'history',*ROLES},'Missing research partition')
    dates=frame['date'].astype(str)
    require(pd.to_datetime(dates,format='%Y-%m-%d',errors='coerce').notna().all() and
        (dates.str.slice(0,10)==dates).all(),'Malformed service date')
    require(dates.str.slice(0,7).isin(manifest['months']).all(),
        'Source contains service dates outside predeclared months')
    roles=np.select((dates.between('2024-01-01','2024-03-31'),dates.str.startswith('2025-'),
         dates.between('2026-01-01','2026-03-31'),
         dates.between('2026-04-01','2026-06-30')),
        ('history','train','calibration','comparison'),default='INVALID')
    require(np.array_equal(roles,frame['split'].astype(str).to_numpy()),
        'Chronological train/calibrate/development label role mismatch')
    require((frame['route'].astype(str)==frame['origin'].astype(str)+'-'+frame['dest'].astype(str)).all() and
        (frame['month'].astype(str)==dates.str.slice(5,7).astype(int).astype(str)).all(),
        'Schedule-only route/month features inconsistent with original service')
    require(all(frame[col].astype(str).str.len().between(1,64).all()
        for col in FEATURES),'Missing, oversize or invalid static category')
    for h in HEADS:
        v=frame[h]
        require(v.dropna().isin([0,1]).all(),'Unknown labels encoded as negatives')
    cancel=frame['cancellation']
    material=frame['material_60']
    conflict=(cancel.notna()&material.notna()&(cancel==1)&(material!=1))
    require(not conflict.any(),'Cancellation must be a material disruption')
    require((frame.groupby('split').size().to_dict()==manifest.get('parts')),
        'Original source cohort sample counts diverged')
    sources=manifest.get('sources')
    require(isinstance(sources,list) and len(sources)==21 and
        [s.get('month') for s in sources]==manifest['months'] and
        all(isinstance(s.get('sha256'),str) and len(s['sha256'])==64 and
        all(c in '0123456789abcdef' for c in s['sha256']) and
        isinstance(s.get('rawRows'),int) and s['rawRows']>0 and
        s.get('sampledRows',0)>0 for s in sources),
        'Original official monthly source fingerprints absent')
    return {'originalSourceManifestSha256':hashlib.sha256(json.dumps(manifest,sort_keys=True).encode()).hexdigest(),
        'sourceMonths':21,'rawSourceRowsNotInferredFromTrainCount':sum(s['rawRows'] for s in sources),
        'sampledRowsByRole':{k:int(v) for k,v in manifest['parts'].items()},
        'staticInputColumns':list(FEATURES),'noActualTailOrFutureSourceFields':True,
        'retrospectiveBtsSchedulePublicationAtT2T6Proven':False,
        'freshUnseenProjectWideTest':False}


def fit_train_only_encoder(train):
    require(list(train.columns)==list(FEATURES),'Model features must be ONLY approved nine static fields')
    encoder=OneHotEncoder(dtype=np.float32,handle_unknown='ignore')
    encoder.fit(train)
    return encoder


def fitted_model(name):
    if name=='logistic_sgd':
        return SGDClassifier(loss='log_loss',alpha=0.00003,max_iter=40,
            tol=0.001,random_state=20261222,average=True)
    if name=='lightgbm':
        from lightgbm import LGBMClassifier
        return LGBMClassifier(n_estimators=180,learning_rate=.035,num_leaves=15,
            min_child_samples=230,reg_lambda=12.,reg_alpha=1.2,max_bin=127,
            n_jobs=2,random_state=20261222,verbosity=-1,deterministic=True,force_col_wise=True)
    if name=='catboost':
        from catboost import CatBoostClassifier
        return CatBoostClassifier(iterations=180,depth=6,learning_rate=.055,
            l2_leaf_reg=8,loss_function='Logloss',thread_count=2,
            random_seed=20261222,verbose=False,allow_writing_files=False)
    if name=='xgboost':
        from xgboost import XGBClassifier
        return XGBClassifier(n_estimators=180,max_depth=5,learning_rate=.055,
            subsample=1,colsample_bytree=1,reg_lambda=8,reg_alpha=1,
            random_state=20261222,n_jobs=2,tree_method='hist',device='cpu',
            eval_metric='logloss')
    raise ValueError('Unapproved algorithm family')


def save_model(model,name,out,target):
    suffix={'logistic_sgd':'.npz','lightgbm':'.txt','catboost':'.cbm','xgboost':'.json'}[name]
    path=out/(target+'-'+name+suffix)
    if name=='logistic_sgd':
        np.savez_compressed(path,coef=model.coef_,intercept=model.intercept_,classes=model.classes_)
    elif name=='lightgbm':
        model.booster_.save_model(str(path))
    elif name=='catboost':
        model.save_model(str(path))
    else:
        model.save_model(str(path))
    return path,digest(path)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('cohort',type=Path)
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    from compare_large_priority import load,rate_features
    from compare_family_catboost import metrics,calibrate,paired_day_ci
    from review_budget import evaluate_review_budget, evaluate_all_scheduled_review_budget
    df,manifest=load(args.cohort)
    source=validate_source(df,manifest,os.environ.get('GITHUB_SHA'))
    require(not args.out.exists(),'Output already exists: refuse overwrite')
    args.out.mkdir(parents=True)
    # Independently immutable original input manifest: no passenger data, no final tails.
    source['originalCohortManifestByteSha256']=digest(args.cohort/'manifest.json')
    history=df.loc[df.split=='history']
    main_frame=df.loc[df.split!='history'].reset_index(drop=True)
    del df
    train_mask=(main_frame.split=='train').to_numpy()
    cal_mask=(main_frame.split=='calibration').to_numpy()
    compare_mask=(main_frame.split=='comparison').to_numpy()
    for role,mask in (('train',train_mask),('calibration',cal_mask),('comparison',compare_mask)):
        require(int(mask.sum())>10000,'Insufficient '+role+' original scheduled flights')
    encoder=fit_train_only_encoder(main_frame.loc[train_mask,list(FEATURES)])
    encoded={role:encoder.transform(main_frame.loc[mask,list(FEATURES)])
        for role,mask in (('train',train_mask),('calibration',cal_mask),('comparison',compare_mask))}
    # The entire one-hot category dictionary was learned from 2025 only.
    enc_path=args.out/'logistic-xgboost-category-dictionary.json'
    enc_path.write_text(json.dumps({
        'schema':'travnr-pilot-train-only-static-category-dictionary-v1',
        'trainDates':'2025-01-01 through 2025-12-31',
        'featureNames':list(FEATURES),
        'categories':{k:list(map(str,v)) for k,v in zip(FEATURES,encoder.categories_)},
        'noPostflightOrTail':True,'customerReady':False},sort_keys=True)+'\n')
    report={'schema':'travnr-pilot-unknown-tail-fallback-matched-21month-v2',
        'status':'FOUR_REAL_FITS_PER_TWO_TARGETS_STATIC_UNKNOWN_TAIL_RESEARCH_ONLY',
        'originalSource':source,'workflowHeadSha':os.environ.get('GITHUB_SHA'),
        'algorithmFamilies':list(ALGORITHMS),'heads':{},
        'fixedBeforeFitHypothesis':'Predeclared equal-risk score blends of the genuine four separately fitted models may improve or worsen cancellation/material60 Brier and advisor capture compared with any one algorithm. No model choice or weight can use previously viewed 2026Q2 outcomes.',
        'predeclaredScoreFusions':{name:{'components':list(components),
            'weights':[1/len(components)]*len(components),
            'noComparisonLabelWeightFitting':True,'noNewFittedModel':True}
            for name,components in FUSIONS.items()},
        'primaryDecisionCriterion':'Calibrated Brier vs frozen old-rate and 2025 train-prevalence constant; fixed daily 10 percent recall and false reviews, report negatives.',
        'training':'2025 full 12 months, separate 2024Q1 frozen older rate reference',
        'calibration':'2026 Jan-Mar; intercept-only fit before comparison',
        'retrospectiveComparison':'2026 Apr-Jun already viewed in earlier pilot experiments',
        'withheldProtectedOutcomes':'2024 April, 2026 July-October; never opened',
        'noIndependentAsOfAircraftOrPublishedScheduleReceipts':True,
        'noT2T6ModelAvailabilityOrCalibrationProven':True,
        'noDedicatedT90ModelCreated':True,
        'originalTeammateV1V2V3ModelWeightsPreserved':True,
        'outcomeBasedModelWinnerSelection':False,
        'newIndependentHoldoutAccuracy':False,
        'customerReady':False,'commercialPromotionAllowed':False}
    for target in HEADS:
        historical,source_prior=rate_features(history,main_frame,target)
        eligible=main_frame[target].notna().to_numpy()
        masks={role:base&eligible for role,base in (
            ('train',train_mask),('calibration',cal_mask),('comparison',compare_mask))}
        labels={role:main_frame.loc[mask,target].to_numpy(dtype=np.int8)
            for role,mask in masks.items()}
        require(all(len(y)>1000 and 0<int(y.sum())<len(y) for y in labels.values()),
            'Label/classes insufficient in '+target)
        original_static_inputs=main_frame.loc[:,list(FEATURES)]
        comp_dates=main_frame.loc[masks['comparison'],'date'].to_numpy(dtype=str)
        comp_ids=main_frame.loc[masks['comparison'],'identity'].to_numpy(dtype=str)
        order=np.lexsort((comp_ids,comp_dates))
        # The advisor has to choose from every scheduled flight, including
        # those whose eventual BTS outcome is missing; absence is not on-time.
        all_comp_dates=main_frame.loc[compare_mask,'date'].to_numpy(dtype=str)
        all_comp_ids=main_frame.loc[compare_mask,'identity'].to_numpy(dtype=str)
        all_comp_labels=[None if pd.isna(z) else int(z) for z in
            main_frame.loc[compare_mask,target].tolist()]
        comp_label_known=eligible[compare_mask]
        require(int(comp_label_known.sum())==len(labels['comparison']) and
            all(z is None or z in (0,1) for z in all_comp_labels),
            'All-scheduled label eligibility drift')
        prior=float(labels['train'].mean())
        raw_preds={
            'train_prevalence_constant':np.full(len(labels['comparison']),prior,dtype=float),
            'frozen_2024_carrier_route_rate':historical.loc[masks['comparison'],'hist_carrier_route_risk'].to_numpy(dtype=float)}
        all_schedule_preds={
            'train_prevalence_constant':np.full(len(all_comp_labels),prior,dtype=float),
            'frozen_2024_carrier_route_rate':historical.loc[compare_mask,
                'hist_carrier_route_risk'].to_numpy(dtype=float)}
        variants={}
        for algo in ALGORITHMS:
            clf=fitted_model(algo)
            start=time.perf_counter()
            started=datetime.now(timezone.utc).isoformat()
            if algo=='catboost':
                values={role:original_static_inputs.loc[mask].astype(str)
                    for role,mask in masks.items()}
                all_comp_values=original_static_inputs.loc[compare_mask].astype(str)
                clf.fit(values['train'],labels['train'],cat_features=list(FEATURES))
            else:
                values={role:encoded[role][eligible[mask]].tocsr()
                    for role,mask in (('train',train_mask),('calibration',cal_mask),('comparison',compare_mask))}
                all_comp_values=encoded['comparison']
                clf.fit(values['train'],labels['train'])
            seconds=time.perf_counter()-start
            pcal=clf.predict_proba(values['calibration'])[:,1]
            # Fit and calibrate using only eligible earlier outcomes; score ALL
            # comparison schedules. Missing labels are never fit or imputed.
            pcomp_all=clf.predict_proba(all_comp_values)[:,1]
            calibrated_all,shift=calibrate(pcal,labels['calibration'],pcomp_all)
            pcomp=pcomp_all[comp_label_known]
            calibrated=calibrated_all[comp_label_known]
            all_schedule_preds[algo]=calibrated_all
            path,model_hash=save_model(clf,algo,args.out,target)
            variants[algo]={'fitStartedUtc':started,'fitFinishedUtc':datetime.now(timezone.utc).isoformat(),
                'measuredFitSeconds':round(seconds,5),'trainRows':len(labels['train']),
                'calibrationRows':len(labels['calibration']),
                'comparisonRows':len(labels['comparison']),
                'modelFile':path.name,'modelSha256':model_hash,
                'raw':metrics(labels['comparison'],pcomp),
                'calibrated':metrics(labels['comparison'],calibrated),
                'calibrationInterceptOnly':float(shift),
                'noTailOrDynamicPostflightPredictors':True,'customerReady':False}
            raw_preds[algo]=calibrated
            del clf,values,all_comp_values
            print('ACTUAL_UNKNOWN_TAIL_FALLBACK_FIT',target,algo,
                'train',len(labels['train']),'seconds',round(seconds,4),
                'calibratedBrier',variants[algo]['calibrated']['brier'],flush=True)
        # Predeclared, label-blind, fixed score arithmetic only. All outputs
        # use EXACTLY the same scheduled flights and earlier fitted models.
        # Do not select a winner based on exposed development outcomes.
        blended_all=fixed_fusions(all_schedule_preds)
        all_schedule_preds.update(blended_all)
        raw_preds.update({name:p[comp_label_known] for name,p in blended_all.items()})
        paired={algo:paired_day_ci(comp_dates,labels['comparison'],
            raw_preds['train_prevalence_constant'],raw_preds[algo])
            for algo in (*ALGORITHMS,*FUSIONS)}
        all_metrics={k:metrics(labels['comparison'],v) for k,v in raw_preds.items()}
        budgets=evaluate_review_budget(comp_dates[order],labels['comparison'][order],
            {k:v[order] for k,v in raw_preds.items()})
        all_budgets=evaluate_all_scheduled_review_budget(
            all_comp_dates,all_comp_ids,all_comp_labels,all_schedule_preds)
        require(all(x['scheduledFlights']==int(compare_mask.sum())
                    for x in all_budgets['capacities'].values()) and
            all(set(x['models'])==set(all_schedule_preds)
                    for x in all_budgets['capacities'].values()),
            'All scheduled budget denominator or same-model drift')
        report['heads'][target]={
            'knownRows':{k:len(v) for k,v in labels.items()},
            'positiveEvents':{k:int(v.sum()) for k,v in labels.items()},
            'unscoredUnknownLabels':{k:int(base.sum()-masks[k].sum()) for k,base in (
                ('train',train_mask),('calibration',cal_mask),('comparison',compare_mask))},
            'trainingPrevalence':prior,'frozenOlderSourcePrior':source_prior,
            'populationByModelIdentical':True,
            'baselineMetrics':{k:all_metrics[k] for k in ('train_prevalence_constant','frozen_2024_carrier_route_rate')},
            'models':variants,
            'fixedScoreFusions':{name:{
                'recipe':report['predeclaredScoreFusions'][name],
                'calibrated':all_metrics[name],
                'comparisonRows':len(labels['comparison']),
                'scheduledRowsIncludingUnknown':len(all_comp_labels),
                'modelWeightsLearnedFromComparison':False,
                'noSeparateModelFit':True,'customerReady':False,
                'modelPromotionAllowed':False} for name in FUSIONS},
            'descriptiveDateBootstrapMinusConstant':paired,
            'advisorBudgetsOnSameDatesAndKnownFlights':budgets,
            'advisorBudgetsOnAllScheduledFlights':all_budgets,
            'allScheduledReviewerPopulationIncludesUnknownOutcomes':True,
            'modelPromotionAllowed':False}
        print('FALLBACK_HEAD_SUMMARY',target,json.dumps({
            'models':{a:{'brier':variants[a]['calibrated']['brier'],
                'rocAuc':variants[a]['calibrated']['rocAuc'],
                'averagePrecision':variants[a]['calibrated']['averagePrecision']}
                for a in ALGORITHMS},'review10':{
                    k:v['captured'] for k,v in budgets['rates']['0.1']['rankers'].items()}}),flush=True)
    (args.out/'report.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    print('PILOT_REAL_FOUR_MODEL_FALLBACK_TWO_HEADS_RESEARCH_ONLY',flush=True)

if __name__=='__main__':main()
