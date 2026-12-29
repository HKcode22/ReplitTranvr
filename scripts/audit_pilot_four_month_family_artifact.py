#!/usr/bin/env python3
"""Read-only checksum and admission audit for archived four-month BTS six-head study.

Does not call providers, train, open original BTS rows or inspect sealed outcomes.
A successful historical fit does NOT imply admissible scoring or model promotion.
"""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path
from zipfile import ZipFile

ARCHIVE_SHA='f0cb5f32841ed17516f18f29f87b945ac8a4fd83c6be16e47745396e08c85e9d'
WEIGHTS_SHA='ed2a7061976a7aa15ae3f4dd659eb25a76813de676fd0b742c2ac6e09879cbbf'
REPORT_SHA='942254c00278780b4f81df6040f82756aefee2b5180605f45bc91b8b94f85dce'
HEADS=('cancellation','operated_15','operated_30','operated_60','operated_120','material_60')
NAMES={'pilot-artifacts/family-research/family-models.json',
       'pilot-artifacts/family-research/family-report.json',
       'pilot-artifacts/family-research/synthetic-score.json',
       'pilot-artifacts-family-summary.json'}
SCHEDULE_ROWS=31917

def fail(msg):
    raise ValueError('PILOT_SIX_HEAD_ARTIFACT_HOLD: '+msg)

def require(ok,msg):
    if not ok:fail(msg)

def sha(data):return hashlib.sha256(data).hexdigest()

def known_int(n):return type(n) is int and n>=0

def audit_admission(admission,metrics,report,model):
    require(admission.get('status')=='RESEARCH_MODEL_FAILS_BASELINE_GATE',
            'research baseline failure status missing')
    pairs=admission.get('headComparisons')
    require(isinstance(pairs,list) and len(pairs)==6 and
            {x.get('name') for x in pairs}==set(HEADS) and
            admission.get('headsTotal')==6,'six head baseline inventory')
    improved=0
    result={}
    for x in pairs:
        name=x['name']
        m=metrics.get(name)
        r=report.get('targets',{}).get(name)
        fitted=model.get('fitted',{}).get(name)
        require(isinstance(m,dict) and isinstance(r,dict) and isinstance(fitted,dict),
                'original target/model missing')
        require(known_int(r.get('comparedOn')) and r['comparedOn']<=SCHEDULE_ROWS,
                'target retrospective denominator invalid')
        raw,baseline=x.get('brier'),x.get('constantBrier')
        require(type(raw) in (float,int) and type(baseline) in (float,int) and
                math.isfinite(raw) and math.isfinite(baseline) and
                0<=raw<=1 and 0<=baseline<=1,'nonfinite target Brier')
        require(abs(raw-m.get('brier',math.nan))<1e-12 and
                abs(raw-r.get('model',{}).get('brier',math.nan))<1e-12 and
                abs(baseline-m.get('baselineBrier',math.nan))<1e-12,
                'baseline/fit score mismatch')
        gain=baseline-raw
        require(abs(x.get('positiveGain',math.nan)-gain)<1e-12 and
                x.get('beatConstant') is (gain>0),'baseline decision arithmetic')
        weights=fitted.get('weights')
        require(isinstance(weights,list) and len(weights)==8192 and
                all(type(v) in (int,float) and math.isfinite(v) and abs(v)<1e6 for v in weights),
                'missing, nonfinite or unsafe native weights')
        improved+=int(gain>0)
        result[name]={'developmentBrier':raw,'constantBrier':baseline,
                      'improvedOnConstant':gain>0,'gain':round(gain,10)}
    require(improved==admission.get('headsBeatingConstant')==2,
            'saved baseline admission count incorrect')
    require(all(admission.get(k) is False for k in
                ('independentProspectiveValidation','operationalTMinusQualified',
                 'automaticPromotionAllowed','customerReady')),
            'an unproven release permission appeared')
    return result

def audit_archive(path,expected=ARCHIVE_SHA):
    require(re.fullmatch(r'[0-9a-f]{64}',expected or '') is not None,'SHA-256 pin required')
    file=Path(path)
    require(file.is_file() and 0<file.stat().st_size<8_000_000,'archive unavailable/oversized')
    require(sha(file.read_bytes())==expected==ARCHIVE_SHA,'archive SHA mismatch')
    with ZipFile(file) as z:
        entries=z.infolist()
        require(len(entries)==4 and {x.filename for x in entries}==NAMES and
                all(0<x.file_size<2_000_000 and not x.is_dir() for x in entries),
                'unexpected, duplicate or oversized archive members')
        def load(name):
            value=json.loads(z.read(name))
            require(type(value) is dict,'invalid JSON document')
            return value
        model_raw=z.read('pilot-artifacts/family-research/family-models.json')
        report_raw=z.read('pilot-artifacts/family-research/family-report.json')
        require(sha(model_raw)==WEIGHTS_SHA and sha(report_raw)==REPORT_SHA,
                'saved model or report digest does not match pinned source')
        model=load('pilot-artifacts/family-research/family-models.json')
        report=load('pilot-artifacts/family-research/family-report.json')
        summary=load('pilot-artifacts-family-summary.json')
        sample=load('pilot-artifacts/family-research/synthetic-score.json')
    require(summary.get('modelSha256')==WEIGHTS_SHA and
            summary.get('reportSha256')==REPORT_SHA and
            summary.get('sourceFileCount')==4 and
            summary.get('sourceRows')==2240444 and
            summary.get('sourceSelectionMode')=='SCHEDULE_ONLY_ALL_OUTCOMES',
            'archived four-month original source receipt')
    require(model.get('status')==report.get('status')==
            'HISTORICAL_DEVELOPMENT_ONLY_NOT_PROMOTED' and
            report.get('codeSha')=='330a167753c324e488b8e8f72c677d461d3a32bd',
            'historical code/fit role')
    require(model.get('trainThrough')=='2024-02-29' and
            model.get('validationThrough')=='2024-03-31' and
            report.get('boundaries',{}).get('testStart')=='2024-04-01' and
            report.get('boundaries',{}).get('testEnd')=='2024-04-30',
            'sealed April 2024 role changed')
    require(report.get('cohort',{}).get('holdout')==
            {'rows':31001,'outcomes':'SEALED'} and
            report.get('sourceAudit',{}).get('sourceOutcomeAudit',{}).get('auditedThrough')=='2024-03-31' and
            report['sourceAudit']['sourceOutcomeAudit'].get('protectedHoldoutOutcomesAudited') is False,
            'protected April holdout publication changed')
    require(model.get('trainRows')==report.get('cohort',{}).get('train')==29428 and
            model.get('calibrationRows')==report.get('cohort',{}).get('calibration')==27654 and
            model.get('developmentRows')==report.get('cohort',{}).get('comparison')==SCHEDULE_ROWS and
            model.get('holdoutRows')==31001,
            'original schedule-role denominators changed')
    coverage=report.get('fullSixScheduleCoverage',{})
    require(coverage.get('scheduledDevelopmentRows')==SCHEDULE_ROWS and
            coverage.get('allSixSupportQualifiedRows')==14877 and
            coverage.get('sixFamilyScoreAbstentions')==17040 and
            coverage['allSixSupportQualifiedRows']+coverage['sixFamilyScoreAbstentions']==SCHEDULE_ROWS and
            coverage.get('noOutcomeFieldsInspected') is True and
            coverage.get('protectedTestNotInspected') is True and
            coverage.get('customerReady') is False,
            'six-family support or holdout inspection count changed')
    budget=report.get('supportConstrainedAdvisorCapacity',{})
    require(budget.get('scheduledDevelopmentRows')==SCHEDULE_ROWS and
            budget.get('supportQualifiedScheduledRows')==14877 and
            budget.get('supportAbstainedScheduledRows')==17040 and
            budget.get('supportAbstainedKnownEvents')==1215 and
            budget.get('knownMaterialEvents')==2492 and
            budget.get('holdoutEvaluated') is False and
            budget.get('customerReady') is False,
            'advisor support abstention/event accounting')
    for obj in (model,summary,sample):
        require(obj.get('customerReady') is False,'unexpected customer authorization')
    require(all(model.get(k) is False for k in ('decisionReady','asOfHorizonQualified','holdoutEvaluated','sourceReceiptProven')),
            'research permission or received-at evidence invented')
    require(summary.get('holdoutEvaluated') is False and
            summary.get('liveForecast') is False and
            report.get('materialPolicySensitivity',{}).get('promotionAllowed') is False,
            'promoted model or retrospective policy')
    sources=report.get('sourceSha256')
    require(isinstance(sources,list) and len(sources)==4 and
            [x.get('filename','').split('/')[-1] for x in sources]==
            ['bts_2024_01.csv','bts_2024_02.csv','bts_2024_03.csv','bts_2024_04.csv'] and
            all(re.fullmatch('[a-f0-9]{64}',x.get('sha256','')) for x in sources) and
            sum(x.get('rawRows',0) for x in sources)==2240444,
            'original source month hashes or raw counters')
    outcome=audit_admission(summary.get('admission',{}),summary.get('metrics',{}),report,model)
    return {'status':'PINNED_SIX_HEAD_RESEARCH_HOLD_CERTIFIED',
            'zipSha256':ARCHIVE_SHA,'modelSha256':WEIGHTS_SHA,'reportSha256':REPORT_SHA,
            'fourMonthRawRows':2240444,'matchedDevelopmentSchedules':SCHEDULE_ROWS,
            'heads':outcome,'headsBeatingConstant':2,'headsFailingConstant':4,
            'qualifiedSixFamilySchedules':14877,'unsupportedSchedules':17040,
            'unsupportedKnownMaterialEvents':1215,'holdoutOutcomes':'SEALED',
            'sourceReceiptProven':False,'independentProspectiveValidation':False,
            'customerReady':False,'promotionAllowed':False}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('archive',type=Path)
    p.add_argument('--sha256',required=True)
    args=p.parse_args()
    print(json.dumps(audit_archive(args.archive,args.sha256),indent=2,sort_keys=True))
