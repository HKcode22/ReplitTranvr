#!/usr/bin/env python3
"""Actual 2026Q2 already-exposed BTS risk-consensus analysis, NO model promotion.

Audit original eight trained 2025 static models against the exact same
schedule-first 2026Q2 population as their original science report. Compare
fixed daily reviewer budgets with stricter original-model rank consensus.
This never reads Jul-Oct 2026, never refits models/calibration, never scores
real customer PNR, and does not imply T-2 or T-6 availability.
"""
import argparse
import hashlib
import json
import math
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from scipy.special import expit
from pilot_static_bundle_inference import (
 FEATURES,HEADS,FAMILIES,read_verified_bundle,calibrated)
from pilot_unknown_tail_fusion import FUSIONS,fixed_fusions
from pilot_nested_projection_audit import audit_nested_projection

MONTHS=('2026-04','2026-05','2026-06')
ROWS_PER_MONTH=95238
CSV_COLUMNS=('split','date','identity',*FEATURES,*HEADS)
SOURCE_SCHEMA='travnr-pilot-exposed-2026q2-saved-model-consensus-v1'
MODEL_REPORT_SHA='2072a20e064d18dcc2e4167a40cb8701a85bd342e08fa85153364a316f566988'
TRAIN_SOURCE_SHA='5bac9040c9c267f85be9df4b7b5ad125dfba0d1c'
CONSENSUS_THRESHOLDS=(2,3,4)


def require(value,why):
    if not value:
        raise ValueError('PILOT_ACTUAL_Q2_CONSENSUS_REFUSED_'+why)


def file_sha(path):
    h=hashlib.sha256()
    with Path(path).open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):
            h.update(chunk)
    return h.hexdigest()


def load_exact_exposed_q2(root,expected_model_report_sha):
    require(expected_model_report_sha==MODEL_REPORT_SHA,'MODEL_ORIGINAL_SHA_CHANGED')
    manifest=json.loads((root/'manifest.json').read_text())
    require(manifest.get('schema')==SOURCE_SCHEMA and
        manifest.get('months')==list(MONTHS) and
        manifest.get('scheduledRows')==3*ROWS_PER_MONTH and
        manifest.get('originalModelReportSha256')==expected_model_report_sha and
        manifest.get('originalModelSourceSha')==TRAIN_SOURCE_SHA and
        manifest.get('selection')=='ORIGINAL_SCHEDULE_ONLY_ALL_OUTCOMES_CAP_95238_PER_MONTH' and
        manifest.get('noTrainingOrCalibrationFitting') is True and
        manifest.get('holdoutRead') is False and
        manifest.get('customerReady') is False and
        manifest.get('modelPromotionAllowed') is False and
        manifest.get('trueHistoricalAirlineIssueReceiptVerified') is False,
        'WRONG_PROTECTED_CALENDAR_OR_SOURCE_CONTRACT')
    sources=manifest.get('sources')
    require(type(sources) is list and len(sources)==3 and
        [x.get('month') for x in sources]==list(MONTHS),'SOURCE_MONTH_LIST')
    frames=[]
    for source in sources:
        month=source['month']
        path=root/('bts_'+month.replace('-','_')+'.csv')
        require(path.is_file() and source.get('sampledRows')==ROWS_PER_MONTH and
            file_sha(path)==source.get('exportSha256') and
            len(source.get('sourceSha256',''))==64,
            'MONTH_EXPORT_BYTE_SHA_'+month)
        frame=pd.read_csv(path,dtype={k:str for k in CSV_COLUMNS},keep_default_na=False)
        require(tuple(frame.columns)==CSV_COLUMNS and len(frame)==ROWS_PER_MONTH and
            frame['split'].eq('comparison').all() and
            frame['date'].str.startswith(month+'-').all() and
            frame['identity'].str.fullmatch('[0-9a-f]{64}').all() and
            (frame['route']==frame['origin']+'-'+frame['dest']).all(),
            'CHANGED_OR_FINAL_TAIL_STATIC_SOURCE_'+month)
        require((frame['month']==str(int(month[5:]))).all(),
            'SERVICE_MONTH_STATIC_FEATURE')
        for head in HEADS:
            require(frame[head].isin(('', '0', '1')).all(),
                'UNKNOWN_OUTCOME_AS_NEGATIVE_'+head)
            frame[head]=pd.to_numeric(frame[head],errors='coerce')
        frames.append(frame)
    full=pd.concat(frames,ignore_index=True)
    require(full['identity'].is_unique,'DUPLICATED_ANONYMOUS_ORIGINAL_FLIGHTS')
    require(not ((full.cancellation==1)&(full.material_60!=1)).fillna(False).any(),
        'CANCELLATION_MUST_IMPLY_MATERIAL')
    return full,manifest


def frozen_train_only_matrix(frame,categories):
    """Frozen genuine 2025 sklearn onehot categories, no refitting to Q2."""
    require(set(categories)==set(FEATURES),'ORIGINAL_ENCODER_DICTIONARY')
    row_indices=[];col_indices=[];unseen={};offset=0
    critical=np.zeros(len(frame),dtype=bool)
    for field in FEATURES:
        mapping={value:offset+i for i,value in enumerate(categories[field])}
        codes=frame[field].map(mapping)
        missing=codes.isna().to_numpy()
        unseen[field]=int(missing.sum())
        if field in ('carrier','origin','dest'):critical|=missing
        known=np.flatnonzero(~missing)
        row_indices.extend(known.tolist())
        col_indices.extend(codes.iloc[known].to_numpy(dtype=np.int64).tolist())
        offset+=len(mapping)
    sparse=csr_matrix((np.ones(len(row_indices),dtype=np.float32),
        (row_indices,col_indices)),shape=(len(frame),offset))
    return sparse,critical,unseen


def original_score_vectors(files,report,frame,categories):
    """Real model-file predictions once per 2026Q2 cohort; all 9 features."""
    X,critical,unseen=frozen_train_only_matrix(frame,categories)
    cat=frame[list(FEATURES)].astype(str)
    out={}
    for head in HEADS:
        vectors={}
        for family in FAMILIES:
            record=report['heads'][head]['models'][family]
            raw=files[record['modelFile']]
            if family=='logistic_sgd':
                with np.load(BytesIO(raw),allow_pickle=False) as data:
                    weights=data['coef'];intercept=data['intercept'];classes=data['classes']
                require(weights.shape==(1,X.shape[1]) and intercept.shape==(1,) and
                    np.array_equal(classes,[0,1]),'SERIALIZED_LOGISTIC_TRAINING_ORDER')
                prob=expit(np.asarray(X.dot(weights.T)).ravel()+float(intercept[0]))
            elif family=='lightgbm':
                from lightgbm import Booster
                prob=np.asarray(Booster(model_str=raw.decode('utf-8')).predict(
                    X,num_threads=2),dtype=float)
            elif family=='catboost':
                from catboost import CatBoostClassifier
                from tempfile import TemporaryDirectory
                with TemporaryDirectory(prefix='pilot-q2-static-') as d:
                    filename=Path(d)/'saved.cbm'
                    filename.write_bytes(raw)
                    cb=CatBoostClassifier()
                    cb.load_model(str(filename))
                    prob=np.asarray(cb.predict_proba(cat,thread_count=2)[:,1],dtype=float)
            else:
                from xgboost import Booster,DMatrix
                booster=Booster()
                booster.load_model(bytearray(raw))
                prob=np.asarray(booster.predict(DMatrix(X)),dtype=float)
            require(prob.shape==(len(frame),),'MISMATCHED_REAL_MODEL_SCORE_POPULATION')
            vectors[family]=calibrated(prob,record['calibrationInterceptOnly'])
        vectors.update(fixed_fusions(vectors))
        out[head]=vectors
    return out,critical,unseen


def day_top_indices(indices,scores,identities,k):
    if not k:return np.empty(0,dtype=int)
    order=np.lexsort((identities[indices],-scores[indices]))
    return indices[order[:k]]


def actual_consensus_budget(dates,ids,labels,member_scores,eligible,
                            budget_fraction=.1):
    """Outcome-blind fixed daily top-k original model votes, NO after-label fit.

    Every score model needs an identical population and correct flight order.
    All schedules set the budget denominator; critical unknown/contradiction
    produce explicit abstention, not a fake low probability. Consensus needs
    >=2/3/4 independent trained family top-k votes per day, capped at k.
    No replacement flight is selected for an unfilled reviewer position.
    """
    d=np.asarray(dates,dtype=str);identity=np.asarray(ids,dtype=str)
    e=np.asarray(eligible)
    n=len(d)
    require(n>0 and d.shape==identity.shape==e.shape and
            e.dtype==np.dtype('bool') and len(set(identity.tolist()))==n and
            all(len(x)==64 and all(c in '0123456789abcdef' for c in x) for x in identity) and
            budget_fraction==.1,
            'ORIGINAL_ALL_SCHEDULED_FIXED_BUDGET')
    require(set(member_scores)==set(FAMILIES),
            'FOUR_ORIGINAL_MATCHED_SCORE_FAMILIES')
    # The public API intentionally accepts either numeric Python lists
    # (source-free regression fixtures) or genuine fitted numpy arrays.
    # Normalize once, *before* finite/bounds checks and vote ranking.
    member_scores={name:np.asarray(values,dtype=float)
        for name,values in member_scores.items()}
    require(all(scores.shape==(n,) and np.isfinite(scores).all() and
                ((scores>=0)&(scores<=1)).all()
                for scores in member_scores.values()),
            'FOUR_ORIGINAL_MATCHED_SCORE_VECTORS')
    y=list(labels)
    require(len(y)==n and all(x in (0,1,None) and type(x) in (int,type(None)) for x in y),
        'TRISTATE_OUTCOME_NOT_FALSE_NEGATIVE')
    group=[np.flatnonzero(d==day) for day in sorted(set(d.tolist()))]
    captured={k:[] for k in ('original_logistic_top10','two_of_four','three_of_four','four_of_four')}
    vote_hist=np.zeros(5,dtype=np.int64)
    daysWithAnyAgreement={k:0 for k in CONSENSUS_THRESHOLDS}
    for ids_in_day in group:
        budget=math.ceil(len(ids_in_day)*budget_fraction)
        possible=ids_in_day[e[ids_in_day]]
        votes=np.zeros(n if len(group)==1 else len(ids_in_day),dtype=np.int8)
        # Use a local vote vector, indices from the full cohort mapped to local order.
        local_lookup={int(row):i for i,row in enumerate(ids_in_day)}
        for family in FAMILIES:
            selected=day_top_indices(possible,np.asarray(member_scores[family]),identity,
                min(budget,len(possible)))
            for ix in selected:votes[local_lookup[int(ix)]]+=1
        vote_hist+=np.bincount(votes,minlength=5)
        base=day_top_indices(possible,np.asarray(member_scores['logistic_sgd']),
                             identity,min(budget,len(possible)))
        captured['original_logistic_top10'].extend(base.tolist())
        for minvotes,name in ((2,'two_of_four'),(3,'three_of_four'),(4,'four_of_four')):
            candidate=ids_in_day[(votes>=minvotes)&e[ids_in_day]]
            daysWithAnyAgreement[minvotes]+=int(len(candidate)>0)
            # First maximize member agreement, then predeclared logistic risk,
            # then frozen anonymous flight identity. Never see outcomes here.
            ordered=sorted(candidate.tolist(),key=lambda ix:(
                -int(votes[local_lookup[ix]]),
                -float(member_scores['logistic_sgd'][ix]),identity[ix]))
            captured[name].extend(ordered[:budget])
    totalKnownPos=sum(x==1 for x in y)
    totalUnknown=sum(x is None for x in y)
    metrics={}
    for name,indexes in captured.items():
        nReviewed=len(indexes)
        positives=sum(y[i]==1 for i in indexes)
        unknown=sum(y[i] is None for i in indexes)
        negatives=nReviewed-positives-unknown
        require(nReviewed<=sum(math.ceil(len(x)*budget_fraction) for x in group),
                'OVERCAPACITY_AFTER_VOTE')
        metrics[name]={'reviewed':nReviewed,'caughtKnownEvents':positives,
            'knownFalseReviews':negatives,'unknownOutcomeReviews':unknown,
            'missedKnownEvents':totalKnownPos-positives,
            'knownEventRecall':positives/totalKnownPos if totalKnownPos else None,
            'precisionAmongKnownReviews':positives/(nReviewed-unknown) if nReviewed>unknown else None,
            'fractionOfAllScheduledReviewed':nReviewed/n,
            'noPositiveLabelUsedForRanking':True,'customerReady':False}
    return {'schema':'travnr-pilot-genuine-q2-model-consensus-budget-v1',
        'status':'EXPOSED_RETROSPECTIVE_BTS_STATIC_RESEARCH_ONLY',
        'scheduledFlights':n,'knownPositiveEvents':totalKnownPos,
        'unknownOutcomes':totalUnknown,'criticalOrContradictoryAbstentions':int((~e).sum()),
        'dailyBudgetFraction':budget_fraction,'calendarDays':len(group),
        'reviewCapacityDerivedFromAllSchedules':True,
        'zeroToFourMemberVoteHistogram':{str(i):int(v) for i,v in enumerate(vote_hist)},
        'daysWithCandidateConsensus':{str(i):daysWithAnyAgreement[i] for i in CONSENSUS_THRESHOLDS},
        'models':metrics,
        'fixedRulesFrozenBeforeDevelopmentLabelsRead':True,
        'noComparisonOutcomeSelection':True,'noLiveT2OrT6Qualification':True,
        'customerReady':False,'modelPromotionAllowed':False}


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('original_zip',type=Path)
    ap.add_argument('exposed_q2_dir',type=Path)
    ap.add_argument('--expect-report-sha',required=True)
    ap.add_argument('--out',type=Path,required=True)
    args=ap.parse_args()
    require(not args.out.exists(),'OUTPUT_EXISTS_NO_OVERWRITE')
    files,report,categories=read_verified_bundle(args.original_zip,args.expect_report_sha)
    require(report.get('workflowHeadSha')==TRAIN_SOURCE_SHA and
        args.expect_report_sha==MODEL_REPORT_SHA,'ORIGINAL_MODEL_SOURCE_SHA_CHANGED')
    cohort,manifest=load_exact_exposed_q2(args.exposed_q2_dir,args.expect_report_sha)
    vectors,criticalUnknown,unseen=original_score_vectors(files,report,cohort,categories)
    # Two separate outcome families. Cancellation y=1 implies material60 y=1,
    # but their separately fitted probabilities may be inconsistent. The
    # advisor must know how often, and *abstain* when anything conflicts.
    contradictions=np.zeros(len(cohort),dtype=bool);contradictionsByFamily={}
    for family in FAMILIES:
        bad=vectors['cancellation'][family]>vectors['material_60'][family]+1e-10
        contradictionsByFamily[family]=int(bad.sum())
        contradictions|=bad
    eligible=~(criticalUnknown|contradictions)
    dates=cohort['date'].to_numpy(dtype=str)
    identities=cohort['identity'].to_numpy(dtype=str)
    outcomes={}
    parity={}
    for head in HEADS:
        observed=[None if pd.isna(x) else int(x) for x in cohort[head]]
        y=np.asarray([0 if z is None else z for z in observed],dtype=np.float64)
        known=np.asarray([z is not None for z in observed])
        expected=report['heads'][head]
        require(len(observed)==expected['knownRows']['comparison']+expected['unscoredUnknownLabels']['comparison'] and
            int(known.sum())==expected['knownRows']['comparison'] and
            int(y.sum())==expected['positiveEvents']['comparison'],
            'CHANGED_OFFICIAL_SOURCE_LABEL_COHORT_'+head)
        comparisons={}
        for family in FAMILIES:
            p=vectors[head][family]
            originalBrier=expected['models'][family]['calibrated']['brier']
            actualBrier=float(np.mean((p[known]-y[known])**2))
            diff=abs(originalBrier-actualBrier)
            # Fail closed if official BTS source or original score pipeline
            # cannot reproduce the published matched-source reference.
            require(diff<1e-7,
                'SOURCE_MODEL_BRIER_PARITY_'+head+'_'+family)
            comparisons[family]={'verifiedOriginalBrier':originalBrier,
                'readbackBrier':actualBrier,'absoluteDifference':diff}
        parity[head]=comparisons
        outcomes[head]=actual_consensus_budget(dates,identities,observed,
            {m:vectors[head][m] for m in FAMILIES},eligible)
    # PREDECLARED source-only mathematical nesting projection. No model heads
    # are changed in the original result and no original artifact is edited.
    # Run on exactly the same already-viewed official BTS schedule cohort.
    projection=audit_nested_projection(vectors,cohort,criticalUnknown,contradictions)
    output={'schema':'travnr-pilot-genuine-q2-model-consensus-audit-v1',
        'status':'REAL_ORIGINAL_SOURCE_AND_MODEL_DEVELOPMENT_ONLY',
        'originalReportSha256':args.expect_report_sha,
        'originalModelSourceSha':report['workflowHeadSha'],
        'currentResearchCodeSha':manifest['studyCodeSha'],
        'sourceSha256ByMonth':{x['month']:x['sourceSha256'] for x in manifest['sources']},
        'originalInputSelection':'SCHEDULE_ONLY_ALL_OUTCOMES_CAP_95238_PER_MONTH',
        'monthCalendar':list(MONTHS),'scheduledPopulation':len(cohort),
        'sourceOriginalModelMetricsReproduced':True,'sourceModelBrierParity':parity,
        'frozenTrainEncoderUnseenCategories':unseen,
        'criticalTrainingUnknownFlights':int(criticalUnknown.sum()),
        'nestedCancellationAboveMaterialByOriginalFamily':contradictionsByFamily,
        'anyNestedContradiction':int(contradictions.sum()),
        'eligibilityForResearchOnlyShortlist':int(eligible.sum()),
        'heads':outcomes,
        'nestedProbabilityProjectionResearchOnly':projection,
        'originalBtsMonthlyScheduleNotIssuedAtT2T6':True,
        'independentFutureOutcomeHoldoutNotOpened':True,
        'asOfAirlineScheduleReceiptsVerified':False,
        'newTrainedModelsCreated':False,'customerReady':False,
        'modelPromotionAllowed':False,
        'notes':['Consensus ranks may reduce reviews only by leaving slots empty; compare recall alongside burden, never compare at unequal capacity as if equal.',
          'This cohort is already exposed 2026Q2, not future independent accuracy.',
          'Unknown labels retain UNKNOWN, never silently converted into non-events.',
          'No rights or qualified original flight-source T-minus clocks established.']}
    args.out.write_text(json.dumps(output,indent=2,allow_nan=False)+'\n')
    print('PILOT_REAL_Q2_FOUR_MODEL_VOTE_CONSENSUS',json.dumps({
       'scheduled':len(cohort),'criticalUnknown':int(criticalUnknown.sum()),
       'nestedContradictions':int(contradictions.sum()),
       'heads':{h:outcomes[h]['models'] for h in HEADS},
       'originalModelParity':True,
       'projectionCrossingsFixedInDiagnosticOnly':projection['originalContradictionUnion']}),flush=True)


if __name__=='__main__':main()
