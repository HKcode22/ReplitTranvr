#!/usr/bin/env python3
"""Evidence-only scientific readback for pinned original joint BTS/FAA/METAR.

No model fitting, passenger data or provider requests. Validate aggregate
role counts, source claims, metrics and full daily advisor denominator before
reporting any improvement. Development metrics are NOT untouched holdout.
"""
import argparse
import json
import math
import re
from pathlib import Path

HEADS=('cancellation','material_60')
MODELS=('LightGBM_UNWEIGHTED','LightGBM_EVENT_WEIGHTED',
        'CatBoost_UNWEIGHTED','CatBoost_EVENT_WEIGHTED')
ENSEMBLES=('MEAN_UNWEIGHTED','MEAN_EVENT_WEIGHTED')
SPLITS=('train','calibration','development')
RATES=('0.05','0.1','0.2')
SHA=re.compile(r'^[0-9a-f]{64}$')
# Pinned original 8-fit source artifact #17722952063, run #51471475828.
# These historical feature hashes are NOT independent live source receipts.
PINNED_ORIGINAL_DIGESTS={
 'sourceCohortSha256':'0da6160aa1bcbd1bb7902236c5b8091fb231c8a882de0ce351321a352b7e9cac',
 'sourceFaaVectorSha256':'1273f1920e30a45f57546af9ddd9b31777405580c9e66b3ec1fd1e81d2bbebef',
 'sourceMetarVectorSha256':'7decf69786d6a81047783b5bfeb177fdbdf6526f2c5453763ba345ccea6eacd6'}


def insist(ok,why):
    if not ok:raise ValueError('PILOT_AGGREGATE_SCIENCE_REFUSED: '+why)

def finite(x):
    return type(x) in (int,float) and math.isfinite(x)

def close(a,b,eps=1e-9):
    return finite(a) and finite(b) and abs(a-b)<=eps

def validate_metrics(m,rows,events,where):
    insist(isinstance(m,dict),where+' missing metrics')
    insist(m.get('rows')==rows and m.get('positives')==events,where+' wrong population')
    insist(close(m.get('prevalence'),events/rows),where+' prevalence mismatch')
    for name in ('brier','ece','logLoss'):
        v=m.get(name)
        insist(finite(v) and 0<=v and (v<=1 if name!='logLoss' else True),
               where+' invalid '+name)
    for name in ('rocAuc','averagePrecision'):
        v=m.get(name)
        insist(v is None or finite(v) and 0<=v<=1,where+' invalid '+name)
    bins=m.get('reliabilityBins')
    insist(isinstance(bins,list),where+' reliability bins absent')
    total=0;forecast=0.0;observed=0.0
    for b in bins:
        n=b.get('rows')
        insist(type(n) is int and n>0 and
               finite(b.get('predicted')) and 0<=b['predicted']<=1 and
               finite(b.get('observed')) and 0<=b['observed']<=1,
               where+' malformed reliability bin')
        total+=n;forecast+=n*b['predicted'];observed+=n*b['observed']
    insist(total==rows and close(observed,events,eps=1e-5),
           where+' reliability support/positives mismatch')
    return forecast/rows

def review_capacity(cap,scheduled,known,events,where):
    insist(cap.get('scheduledFlights')==scheduled and
           cap.get('knownPositiveEvents')==events and
           cap.get('unknownOutcomes')==scheduled-known and
           cap.get('dailySlotsFromAllSchedules') is True,
           where+' scheduled reviewer denominator drift')
    slots=cap.get('reviewSlots')
    insist(type(slots) is int and 0<slots<=scheduled,where+' invalid slots')
    insist(finite(cap.get('expectedUniformRandomKnownCaptures')) and
           0<=cap['expectedUniformRandomKnownCaptures']<=events,
           where+' invalid random comparator')
    for name,c in cap.get('models',{}).items():
        caught=c.get('caughtKnownEvents');false=c.get('knownFalseReviews')
        unknown=c.get('unknownOutcomeReviews')
        insist(all(type(v) is int and v>=0 for v in (caught,false,unknown)) and
               caught+false+unknown==slots and caught<=events,
               where+' reviewer accounting drift for '+name)
        insist(c.get('missedKnownEvents')==events-caught,
               where+' wrong missed event count '+name)
        recall=c.get('knownEventRecall')
        insist(close(recall,caught/events) if events else recall is None,
               where+' invalid event recall '+name)
        bounds=c.get('precisionAcrossAllReviewsBounds',{})
        insist(close(bounds.get('lower'),caught/slots) and
               close(bounds.get('upper'),(caught+unknown)/slots) and
               bounds.get('notStatisticalConfidenceInterval') is True,
               where+' invalid review precision bounds '+name)
    return cap['models']

def audit(report):
    insist(type(report) is dict and
           report.get('schema')=='travnr-pilot-original-t2-event-weighting-v1',
           'unexpected report schema')
    for key in ('sourceCohortSha256','sourceFaaVectorSha256','sourceMetarVectorSha256'):
        insist(isinstance(report.get(key),str) and SHA.fullmatch(report[key]) and
               report[key]==PINNED_ORIGINAL_DIGESTS[key],
               'unexpected pinned original-source digest '+key)
    insist(report.get('sourceHorizonMinutes')==120 and report.get('featureCount')==39 and
           report.get('actualModelFitCount')==8 and report.get('parallelTargetProcesses')==2,
           'different original fit population or algorithm scope')
    insist(report.get('trainingMonths')==['2025-01','2025-04','2025-07','2025-10'] and
           report.get('calibrationMonths')==['2026-01'] and
           report.get('developmentMonths')==['2026-02','2026-03'],
           'nonidentical chronological roles')
    for claim in ('customerReady','independentHoldoutEvaluated',
                  'q2OutcomesUsedForFitOrEvaluation','historicalReceiverReceiptVerified',
                  'selectionOnDevelopment'):
        insist(report.get(claim) is False,'unproven original scope claim '+claim)
    insist(report.get('fixedPositiveWeights')=={'cancellation':4.0,'material_60':2.0},
           'nonprespecified original weight scope')
    targets=report.get('targets')
    insist(type(targets) is dict and set(targets)==set(HEADS),'targets mismatch')
    result={'status':'ORIGINAL_AGGREGATE_CONTRACT_VERIFIED_NOT_PROSPECTIVE',
        'sourceCohortSha256':report['sourceCohortSha256'],
        'historicalReceiverReceiptVerified':False,'independentHoldoutEvaluated':False,
        'customerReady':False,'targets':{}}
    for head in HEADS:
        p=targets[head]
        scheduled=p.get('scheduledRowsByRole',{})
        known=p.get('knownRowsByRole',{})
        events=p.get('eventsByRole',{})
        for split in SPLITS:
            n=scheduled.get(split);k=known.get(split);e=events.get(split)
            insist(all(type(v) is int for v in (n,k,e)) and n>=k>0 and k>=e>=0,
                   head+' invalid chronological role counts')
        insist(known['train']+known['calibration']+known['development']<=report.get('allOriginalSourceRows',0),
               head+' population exceeds original')
        models=p.get('models',{})
        insist(type(models) is dict and set(models)==set(MODELS),head+' models mismatch')
        prior=p.get('predeclaredIncumbent')
        insist(prior==('CatBoost_UNWEIGHTED' if head=='cancellation' else 'MEAN_UNWEIGHTED'),
               head+' changed predeclared original incumbent')
        baseline=p.get('trainPrevalenceBaseline')
        validate_metrics(baseline,known['development'],events['development'],head+' baseline')
        calc={}
        for name,m in models.items():
            insist(m.get('fitRows')==known['train'] and m.get('calibrationRows')==known['calibration'] and
                   m.get('developmentKnownRows')==known['development'] and
                   m.get('developmentScheduledRows')==scheduled['development'] and
                   len(m.get('inputFeatures',[]))==39 and
                   m.get('weightAppliedToTrainingOnly') is True,
                   head+' '+name+' fit/source cohort mismatch')
            expectedWeight=report['fixedPositiveWeights'][head] if name.endswith('EVENT_WEIGHTED') else 1.0
            insist(close(m.get('positiveWeight'),expectedWeight),head+' '+name+' weight mismatch')
            for split,key in [('train','trainMetrics'),('calibration','calibrationRaw')]:
                validate_metrics(m.get(key),known[split],events[split],
                                 head+' '+name+' '+split)
            raw=validate_metrics(m.get('developmentRaw'),known['development'],events['development'],
                                 head+' '+name+' development raw')
            cal=validate_metrics(m.get('developmentCalibrated'),known['development'],events['development'],
                                 head+' '+name+' development calibrated')
            for group in ('byAirport','byMonth','byCarrier'):
                parts=m.get(group,{})
                insist(type(parts) is dict and parts,head+' '+name+' '+group+' absent')
                rows=sum(v.get('rows',0) for v in parts.values())
                es=sum(v.get('positives',0) for v in parts.values())
                insist(rows==known['development'] and es==events['development'],
                       head+' '+name+' '+group+' incomplete population')
                for g,metrics in parts.items():
                    validate_metrics(metrics,metrics.get('rows'),metrics.get('positives'),
                                     head+' '+name+' '+group+' '+str(g))
            calc[name]={'rawBrier':m['developmentRaw']['brier'],
                'calibratedBrier':m['developmentCalibrated']['brier'],
                'rawMeanForecast':raw,'calibratedMeanForecast':cal,
                'observedRate':events['development']/known['development'],
                'calibrationWorsenedBrier':m['developmentCalibrated']['brier']>m['developmentRaw']['brier'],
                'calibrationWorsenedECE':m['developmentCalibrated']['ece']>m['developmentRaw']['ece'],
                'brierSkillVsTrainPrevalence':1-m['developmentCalibrated']['brier']/baseline['brier']}
        ens=p.get('fixedEnsembles',{})
        insist(type(ens) is dict and set(ens)==set(ENSEMBLES),head+' ensemble mismatch')
        ensembleCalc={}
        for name,m in ens.items():
            insist(m.get('weights')==[.5,.5] and m.get('weightsLearnedFromDevelopment') is False,
                   head+' wrong fixed ensemble')
            validate_metrics(m.get('developmentCalibrated'),known['development'],events['development'],
                             head+' '+name)
            ensembleCalc[name]={
                'calibratedBrier':m['developmentCalibrated']['brier'],
                'brierSkillVsTrainPrevalence':1-m['developmentCalibrated']['brier']/baseline['brier']}
        caps=p.get('allScheduledAdvisorCapacity',{})
        insist(caps.get('denominator')=='ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS' and
               caps.get('selectedUsingLabels') is False and
               caps.get('noAutomaticModelPromotion') is True,
               head+' misleading reviewer population/selection')
        capmap=caps.get('capacities',{})
        insist(type(capmap) is dict and set(capmap)==set(RATES),head+' capacity set mismatch')
        for frac in RATES:
            names=review_capacity(capmap[frac],scheduled['development'],
                 known['development'],events['development'],head+' '+frac)
            insist(set(names)==set(MODELS)|set(ENSEMBLES)|{'TRAIN_PREVALENCE'},
                   head+' missing comparable model reviewer')
        expectedDelta=p.get('weightedVsIncumbent',{})
        insist(type(expectedDelta) is dict and set(expectedDelta)=={
          'LightGBM_EVENT_WEIGHTED','CatBoost_EVENT_WEIGHTED','MEAN_EVENT_WEIGHTED'},
          head+' changed original comparison set')
        for candidate,q in expectedDelta.items():
            brier=(models[candidate]['developmentCalibrated']['brier']
                   if candidate in models else ens[candidate]['developmentCalibrated']['brier'])
            incumbent=(models[prior]['developmentCalibrated']['brier']
                       if prior in models else ens[prior]['developmentCalibrated']['brier'])
            insist(close(q.get('brierDelta'),brier-incumbent),
                   head+' '+candidate+' incorrect Brier comparison')
            for frac in RATES:
                selected=capmap[frac]['models']
                expected=selected[candidate]['caughtKnownEvents']-selected[prior]['caughtKnownEvents']
                insist(q['knownCaptureDeltaByDailyCapacity'].get(frac)==expected,
                       head+' '+candidate+' reviewer capture delta mismatch')
        features=p.get('sourceFeaturePresentByRole',{})
        insist(set(features)==set(SPLITS),head+' missing source coverage by role')
        for split in SPLITS:
            counts=features[split]
            insist(type(counts) is dict and len(counts)==30 and all(
                type(v) is int and 0<=v<=scheduled[split] for v in counts.values()),
                head+' '+split+' source presence invalid')
        january=None
        if 'januaryGuardDevelopmentComparison' in p:
            insist(report.get('januaryGuardMethodPredeclared') is True and
                   report.get('januaryGuardUsesDevelopmentLabelsForSelection') is False and
                   report.get('januaryGuardIndependentHoldout') is False and
                   close(report.get('januaryGuardMargin'),.00005),
                   head+' unqualified January guard promotion')
            comp=p['januaryGuardDevelopmentComparison']
            insist(set(comp)==set(MODELS)|set(ENSEMBLES),
                   head+' incomplete January guard model comparison')
            guard=p.get('januaryGuardAllScheduledAdvisorCapacity',{}).get('capacities',{})
            insist(set(guard)==set(RATES),head+' January guard reviewer not matched')
            names={key+'_'+variant for key in (*MODELS,*ENSEMBLES)
                   for variant in ('RAW','EARLY_GUARDED')}
            names.add('PREDECLARED_INCUMBENT_FULL_CALIBRATION')
            for frac in RATES:
                model_scores=review_capacity(guard[frac],scheduled['development'],
                                  known['development'],events['development'],head+' guard '+frac)
                insist(set(model_scores)==names,head+' guard ranking variants mismatch')
            orig10=capmap['0.1']['models'][prior]['caughtKnownEvents']
            guard10=guard['0.1']['models']
            insist(guard10['PREDECLARED_INCUMBENT_FULL_CALIBRATION']['caughtKnownEvents']==orig10,
                   head+' incumbent source comparison changed')
            january={'originalIncumbentTenPercentCaptures':orig10,'models':{}}
            for key in MODELS:
                model=models[key]
                g=model.get('januaryTemporalGuard',{})
                early=g.get('earlyJanRows');late=g.get('lateJanRows')
                earlyEvents=g.get('earlyJanEvents');lateEvents=g.get('lateJanEvents')
                insist(all(type(x) is int and x>=0 for x in
                       (early,late,earlyEvents,lateEvents)) and
                       early+late==known['calibration'] and
                       earlyEvents+lateEvents==events['calibration'] and
                       min(earlyEvents,lateEvents)>=20 and
                       early-earlyEvents>=20 and late-lateEvents>=20,
                       head+' '+key+' January partition mismatch')
                insist(g.get('developmentOutcomesUsedForSelection') is False and
                       g.get('promotionAllowed') is False and
                       close(g.get('marginFixedBeforeDevelopment'),.00005),
                       head+' '+key+' January guard selector leakage')
                raw=g.get('lateJanRawBrier');shifted=g.get('lateJanInterceptBrier')
                insist(finite(raw) and finite(shifted) and
                       0<=raw<=1 and 0<=shifted<=1,
                       head+' '+key+' invalid January selection Brier')
                method=('EARLY_JAN_INTERCEPT' if shifted<raw-.00005 else 'RAW')
                insist(g.get('selectedMethod')==method,
                       head+' '+key+' changed predeclared January selection')
                v=comp[key]
                for label,expected in (('raw',model['developmentRaw']),
                         ('fullJanuaryIntercept',model['developmentCalibrated']),
                         ('earlyJanuaryGuarded',model['developmentEarlyGuarded'])):
                    validate_metrics(v.get(label),known['development'],
                          events['development'],head+' '+key+' '+label)
                    insist(close(v[label]['brier'],expected['brier']) and
                           close(v[label]['ece'],expected['ece']),
                           head+' '+key+' '+label+' false development metric')
                if method=='RAW':
                    insist(close(v['raw']['brier'],v['earlyJanuaryGuarded']['brier']),
                           head+' '+key+' RAW default not preserved')
                c=v['tenPercentKnownCaptures']
                insist(c['predeclaredIncumbentFull']==orig10 and
                       all(c[field]==guard10[key+'_'+variant]['caughtKnownEvents']
                           for field,variant in [('raw','RAW'),
                                                 ('earlyGuarded','EARLY_GUARDED')]),
                       head+' '+key+' January review capture mismatch')
                january['models'][key]={
                    'selectedMethod':method,
                    'rawBrier':v['raw']['brier'],
                    'fullJanuaryBrier':v['fullJanuaryIntercept']['brier'],
                    'earlyGuardedBrier':v['earlyJanuaryGuarded']['brier'],
                    'earlyGuardedTenPercentCaptures':c['earlyGuarded']}
                january['earlyJanRows']=early
                january['lateJanRows']=late
                january['earlyJanEvents']=earlyEvents
                january['lateJanEvents']=lateEvents
            # The earlier/full-January mean Brier has a second independently
            # recorded aggregate copy. The NEW guarded-mean Brier has only
            # this single aggregate and no uploaded raw component predictions:
            # do not pretend it can be independently recomputed here. The
            # workflow instead verifies the exact original report SHA256.
            for key in ENSEMBLES:
                v=comp[key]
                insist(close(v['fullJanuaryIntercept']['brier'],
                        ens[key]['developmentCalibrated']['brier']),
                       head+' '+key+' original mean changed')
                for label in ('raw','fullJanuaryIntercept','earlyJanuaryGuarded'):
                    validate_metrics(v[label],known['development'],
                          events['development'],head+' '+key+' '+label)
                c=v['tenPercentKnownCaptures']
                insist(c['predeclaredIncumbentFull']==orig10 and
                       all(c[field]==guard10[key+'_'+variant]['caughtKnownEvents']
                           for field,variant in [('raw','RAW'),
                                                 ('earlyGuarded','EARLY_GUARDED')]),
                       head+' '+key+' January mean capacity mismatch')
                january['models'][key]={
                    'selectedMethod':'FIXED_50_50_MEAN',
                    'rawBrier':v['raw']['brier'],
                    'fullJanuaryBrier':v['fullJanuaryIntercept']['brier'],
                    'earlyGuardedBrier':v['earlyJanuaryGuarded']['brier'],
                    'earlyGuardedTenPercentCaptures':c['earlyGuarded']}
        result['targets'][head]={'scheduled':scheduled,'known':known,'events':events,
            'baselineBrier':baseline['brier'],'models':calc,'fixedEnsembles':ensembleCalc,
            'predeclaredIncumbent':prior,
            'tenPercentCaptures':{k:v['caughtKnownEvents'] for k,v in capmap['0.1']['models'].items()},
            'sourceFeatureCoverageDev':{
                k:round(v/scheduled['development'],4)
                for k,v in features['development'].items()},
            **({'januaryGuard':january} if january is not None else {})}
    return result

def markdown(receipt):
    lines=['# Pinned original BTS + FAA + IEM ML aggregate evidence verification','',
      '**State:** VERIFIED ORIGINAL AGGREGATE CONTRACT, not independently qualified T-minus receiver evidence or TravelPlex customer readiness.','',
      '**Source original BTS cohort digest:** '+receipt['sourceCohortSha256'],'',
      '| Target | Original incumbent | Train / Cal / Development known | Development events | Calibrated Brier | Train-prevalence baseline Brier | Brier skill vs baseline |',
      '|---|---|---|---:|---:|---:|---:|']
    for head,p in receipt['targets'].items():
        m=p['models'].get(p['predeclaredIncumbent'],
            p['fixedEnsembles'].get(p['predeclaredIncumbent'],{}))
        value=m.get('calibratedBrier')
        lines.append('| '+head+' | '+p['predeclaredIncumbent']+
          ' | '+ '/'.join(str(p['known'][k]) for k in SPLITS)+
          ' | '+str(p['events']['development'])+
          ' | '+(f'{value:.6f}' if value is not None else 'See original fixed mean report')+
          ' | '+f"{p['baselineBrier']:.6f}"+
          ' | '+(f"{m['brierSkillVsTrainPrevalence']:.2%}" if m else 'See original fixed mean report')+' |')
    lines+=['','## Raw-vs-calibrated development scores, not selected on this exposed period','',
      '| Target | Model | Raw Brier | Calibrated Brier | Calibrated mean forecast | Observed rate | Calibration worsened Brier? |',
      '|---|---|---:|---:|---:|---:|---|']
    for head,p in receipt['targets'].items():
        for name,m in p['models'].items():
            lines.append(f"| {head} | {name} | {m['rawBrier']:.6f} | {m['calibratedBrier']:.6f} | {m['calibratedMeanForecast']:.2%} | {m['observedRate']:.2%} | {m['calibrationWorsenedBrier']} |")
    if any('januaryGuard' in v for v in receipt['targets'].values()):
        lines+=['','## January guard: prespecified late-January selection, Feb-Mar description only','',
          '| Target | Early-Jan prevalence | Late-Jan prevalence | Model | Selection | Raw Brier | Full-Jan Brier | Guarded Brier | Guarded 10% catches |',
          '|---|---:|---:|---|---|---:|---:|---:|---:|']
        for target,q in receipt['targets'].items():
            g=q['januaryGuard']
            early=g['earlyJanEvents']/g['earlyJanRows']
            late=g['lateJanEvents']/g['lateJanRows']
            for model,metrics in g['models'].items():
                lines.append(f"| {target} | {early:.2%} | {late:.2%} | {model} | "+
                  f"{metrics['selectedMethod']} | {metrics['rawBrier']:.6f} | "+
                  f"{metrics['fullJanuaryBrier']:.6f} | "+
                  f"{metrics['earlyGuardedBrier']:.6f} | "+
                  str(metrics['earlyGuardedTenPercentCaptures'])+" |")
        lines+=['','Large January within-month event-rate shift is a real calibration-stability warning, not a new independent generalization result. A Brier improvement that loses fixed advisor captures is MIXED, not a customer-ready model.']
    lines+=['','## Scientific scope and claims limits','',
      '- This verifies internal aggregate arithmetic, subgroup completeness, original time-role separation and fixed all-scheduled advisor capacity using a pinned GitHub artifact.',
      '- It does not independently verify source HTTP authenticity, source-issued/received-at timestamps, airplane assignment at actual cutoff, or legal provider use.',
      '- The February–March period is previously exposed development. This is not a fresh holdout; there is no automatic model promotion, partner-authorized alert or traveler action.']
    return '\n'.join(lines)+'\n'

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('report',type=Path)
    ap.add_argument('--out',type=Path,default=None)
    a=ap.parse_args()
    if a.report.stat().st_size>5*1024*1024:raise ValueError('Unbounded aggregate report')
    receipt=audit(json.loads(a.report.read_text()))
    if a.out:
        if a.out.exists():raise ValueError('Do not overwrite existing science readback')
        a.out.write_text(markdown(receipt))
    print(json.dumps({'status':receipt['status'],'sourceCohortSha256':receipt['sourceCohortSha256'],
        'customerReady':False,'targets':{
          k:{'developmentKnown':v['known']['development'],'events':v['events']['development'],
             'calibrationWorseBrier':[m for m,q in v['models'].items() if q['calibrationWorsenedBrier']]}
          for k,v in receipt['targets'].items()}},indent=2))
if __name__=='__main__':main()
