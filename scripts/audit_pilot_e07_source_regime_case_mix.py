#!/usr/bin/env python3
"""E09 source-only E07 FAA-support case-mix and calibration harm audit.

Consumes ONE exact SHA-pinned already-completed E07 aggregate JSON ZIP, not
raw flights/outcomes, model predictions, customer data or live paid feeds.
Uses the SAME 51,878 exposed Feb–Mar scheduled flights for both targets.
This is descriptive source-support selection, not a source availability policy.
"""
import argparse, hashlib, json, math
from pathlib import Path
from zipfile import ZipFile

ZIP_SHA='1beee535c8246f9c1b898ef9d3c44f0b42b903d0ab6a9908fd85eb62618c776f'
TARGETS={'cancellation':1124,'material_60':5584}
REGIMES=('NEITHER','ORIGIN_ONLY','PEER_ONLY','BOTH')
METHODS=('GLOBAL','PLATT_LOGIT','BETA_MONOTONE','REGIME_SHRUNK')
ROSTER=51878
IDENTITY='563c1c7da4496722749bfd5e623ab8881b4e51f28f5b542a504f7f8df12fc086'

def check(ok,msg):
    if not ok:raise ValueError('E09_REGIME_AUDIT_REFUSED: '+msg)

def finite_unit(v):
    return type(v) in (int,float) and math.isfinite(v) and 0<=v<=1

def summarize(report):
    check(isinstance(report,dict) and
          report.get('schema')=='travnr-e07-faa-regime-calibration-v1' and
          report.get('referenceArtifactId')==18061402008 and
          report.get('sourceMonths')==['2026-01','2026-02','2026-03'] and
          report.get('developmentIdentitySha256')==IDENTITY and
          report.get('exactOriginalSourceAndDerivedCsvVerified') is True and
          report.get('historicalFullRosterHashIndependentlyRecomputed') is False and
          report.get('reusedModelWeights')==2 and
          report.get('newBaseModelFits')==0 and
          report.get('newJanuaryCalibrationFits')==4 and
          report.get('calibrationCandidateSelectionUsedDevelopment') is False and
          report.get('regimeDefinition')=='RETAINED_NOTICE_FEATURE_SUPPORT_NOT_OPERATIONAL_SOURCE_HEALTH' and
          all(report.get(x) is False for x in ('protectedMonthsOpened','developmentUsedForSelection',
                'independentHoldoutEvaluated','customerReady','promotionAllowed')),
          'source, population, evidence role or promotion guard')
    targets=report.get('targets')
    check(isinstance(targets,dict) and set(targets)==set(TARGETS),'target roster')
    output={}
    reference_counts=None
    for target,total_events in TARGETS.items():
        t=targets[target]
        groups=t.get('sourceRegimeSlices')
        baseline=t.get('metrics')
        check(isinstance(groups,dict) and set(groups)==set(REGIMES) and
              isinstance(baseline,dict) and set(baseline)==set(METHODS) and
              t.get('originalMetricsReproduced') is True,
              'missing source regime or matched baseline metrics')
        total_rows=total_known=events=0
        count_map={}
        derived={}
        for regime in REGIMES:
            a=groups[regime];n=a.get('scheduled');known=a.get('known')
            e=a.get('events');unknown=a.get('unknown')
            check(all(type(v) is int and v>=0 for v in (n,known,e,unknown)) and
                  n==known+unknown and e<=known and n>0 and unknown==0 and
                  isinstance(a.get('metrics'),dict) and set(a['metrics'])==set(METHODS),
                  'regime support, unknown or method roster '+target+'/'+regime)
            total_rows+=n;total_known+=known;events+=e;count_map[regime]=n
            per={}
            for method in METHODS:
                m=a['metrics'][method]
                check(isinstance(m,dict) and m.get('rows')==known and m.get('positives')==e and
                      finite_unit(m.get('brier')) and finite_unit(m.get('ece')) and
                      finite_unit(m.get('rocAuc')) and
                      math.isclose(m.get('prevalence'),e/known,abs_tol=1e-12,rel_tol=0),
                      'per-regime metrics/population '+target+'/'+regime+'/'+method)
                per[method]=m
            derived[regime]={'scheduled':n,'knownEvents':e,
                'prevalence':e/known,'scheduledShare':n/ROSTER,
                'eventShare':e/total_events,
                'brierByMethod':{method:per[method]['brier'] for method in METHODS},
                'brierDeltaVersusGlobal':{method:per[method]['brier']-per['GLOBAL']['brier']
                     for method in METHODS if method!='GLOBAL'},
                'methodSelectedFromDevelopment':False,
                'sourceHealthOperationallyQualified':False}
        check(total_rows==total_known==ROSTER and events==total_events,
              'matched scheduled cohort and target event conservation '+target)
        for method in METHODS:
            aggregate=baseline[method]
            check(aggregate.get('rows')==ROSTER and aggregate.get('positives')==total_events and
                  finite_unit(aggregate.get('brier')) and
                  math.isclose(sum(derived[k]['brierByMethod'][method]*derived[k]['scheduled']
                                   for k in REGIMES)/ROSTER,aggregate['brier'],
                                   abs_tol=1e-11,rel_tol=0),
                  'weighted Brier fails to reconstruct original aggregate '+target+'/'+method)
        if reference_counts is None:reference_counts=count_map
        check(count_map==reference_counts,'both targets must use identical roster by source regime')
        output[target]={'scheduled':ROSTER,'events':total_events,'regimes':derived,
            'globalBrier':{k:baseline[k]['brier'] for k in METHODS}}
    both=reference_counts['BOTH']
    return {'schema':'travnr-e09-e07-regime-case-mix-descriptive-v1',
      'status':'PINNED_E07_EXPOSED_SOURCE_SUPPORT_CASE_MIX_ONLY',
      'originalRun':52656048587,'originalArtifact':18200559187,
      'sourceZipSha256':ZIP_SHA,'developmentIdentitySha256':IDENTITY,
      'scheduled':ROSTER,'bothFaaSupportScheduled':both,
      'bothFaaSupportScheduledShare':both/ROSTER,
      'bothFaaSupportCancellationEventShare':output['cancellation']['regimes']['BOTH']['eventShare'],
      'bothFaaSupportMaterial60EventShare':output['material_60']['regimes']['BOTH']['eventShare'],
      'targets':output,'dataRole':'ALREADY_EXPOSED_FEB_MAR_2026_HISTORICAL',
      'originalAsOfClocksQualified':False,
      'sourceSupportIsCausalTreatment':False,
      'independentProspectiveValidation':False,
      'modelSelectedOrPromoted':False,
      'customerReady':False,
      'disposition':'SOURCE_SELECTION_DIAGNOSTIC_ONLY_NO_ROUTING_OR_MODEL_PROMOTION'}

def run(path,out):
    path=Path(path)
    check(path.is_file() and 0<path.stat().st_size<4_000_000,'archive missing/size')
    check(hashlib.sha256(path.read_bytes()).hexdigest()==ZIP_SHA,'exact original artifact digest')
    with ZipFile(path) as z:
        check(set(z.namelist())=={'report.json','source-receipts.json'},
              'unexpected artifact member inventory')
        check(all(0<x.file_size<2_000_000 for x in z.infolist()),'invalid artifact size')
        r=json.loads(z.read('report.json'))
    result=summarize(r)
    Path(out).write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    print('E09_SOURCE_CASE_MIX_COMPLETE',json.dumps({
       k:result[k] for k in ('scheduled','bothFaaSupportScheduled',
           'bothFaaSupportScheduledShare','bothFaaSupportCancellationEventShare',
           'bothFaaSupportMaterial60EventShare')},allow_nan=False))

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('zip');ap.add_argument('--output',required=True)
    a=ap.parse_args();run(a.zip,a.output)
