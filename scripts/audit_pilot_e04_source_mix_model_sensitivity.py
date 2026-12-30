#!/usr/bin/env python3
"""E09 retrospective model Brier sensitivity to the *original BTS source mix*.

Source-only readback from one SHA-pinned E04 training ZIP and the independently
pinned six-origin pre-sampling census. Uses already EXPOSED Feb-Mar 2026
aggregate model error slices; reads no labels, rows, original protected month,
live airline source or customer data. Standardizes the six-origin margin and
the two-month margin separately, NEVER their unknown joint cross-tabulation.
"""
import argparse
import json
import math
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

from audit_pilot_e04_sample_transport import (
    RICH_ZIP_SHA256, HUBS, MONTHS, audit_archives, pinned
)

TARGETS = ('cancellation', 'material_60')
MODELS = ('STATIC', 'FAA', 'METAR', 'JOINT')
DEV_MONTHS = ('2026-02', '2026-03')
COMPARE = (('JOINT','FAA'), ('JOINT','STATIC'), ('FAA','STATIC'))
STATUS = 'E04_EXPOSED_DEVELOPMENT_ONE_AXIS_BTS_SOURCE_MIX_SENSITIVITY_ONLY'

def need(cond, message):
    if not cond:
        raise ValueError('E04_EXPOSED_SOURCE_MIX_HOLD: ' + message)

def finite_float(value):
    return type(value) in (int, float) and math.isfinite(value)

def validate_frame(frame):
    cells = frame.get('perStratum')
    need(frame.get('status')=='E04_BTS_HISTORICAL_SOURCE_SAMPLE_TRANSPORT_DESCRIPTIVE_ONLY'
         and frame.get('originMonthStrata')==90 and isinstance(cells,list)
         and len(cells)==90 and frame.get('originalEligible')==1892037
         and frame.get('retained')==392054
         and frame.get('customerReady') is False
         and frame.get('independentProspectiveValidation') is False
         and frame.get('promotionAllowed') is False,
         'pinned 90-stratum source/frame identity or authority')
    # A source-free caller can pass a previously parsed aggregate frame
    # without calling audit_archives. Keep even the earlier training months
    # tamper-evident, not just the twelve development cells used below.
    expected={(month,hub) for month in MONTHS for hub in HUBS}
    observed={(row.get('month'),row.get('origin')) for row in cells}
    need(observed==expected and len(observed)==len(cells),
         'missing, duplicate or unexpected original source month/origin')
    roles={month:('train' if month<'2026-01' else
                 'calibration' if month=='2026-01' else 'development')
           for month in MONTHS}
    for row in cells:
        month=row['month']
        n=row.get('originalEligible');k=row.get('retained')
        share=row.get('retainedShare');weight=row.get('descriptiveExpansionWeight')
        need(row.get('role')==roles[month] and type(n) is int
             and type(k) is int and 0<k<=n<=1000000
             and finite_float(share) and finite_float(weight)
             and math.isclose(share,k/n,rel_tol=0,abs_tol=1e-12)
             and math.isclose(weight,n/k,rel_tol=0,abs_tol=1e-12),
             'source original 90-cell roles, counts or descriptive receipts')
    need(sum(r['retained'] for r in cells)==392054 and
         sum(r['originalEligible'] for r in cells)==1892037,
         'whole 15-month source sample and original population conservation')
    selected=[row for row in cells if row.get('role')=='development']
    need(len(selected)==len(HUBS)*len(DEV_MONTHS) and
         {(r.get('month'),r.get('origin')) for r in selected} ==
          {(m,h) for m in DEV_MONTHS for h in HUBS},
         'one each of twelve original development month×origin cells')
    counts={}
    for dim,keys,get in (
        ('origin', HUBS, lambda x:x['origin']),
        ('month', DEV_MONTHS, lambda x:x['month'])):
        counted={key:{'retained':0,'originalEligible':0} for key in keys}
        for row in selected:
            c=counted[get(row)]
            for label in ('retained','originalEligible'):
                n=row.get(label)
                need(type(n) is int and 0<n<=1000000,'nonnegative original source sample count')
                c[label]+=n
        need(sum(v['retained'] for v in counted.values())==51878 and
             sum(v['originalEligible'] for v in counted.values())==244425,
             'real frozen exposed development source/sample denominator')
        counts[dim]=counted
    return counts

def axis_audit(target,axis,groups,counted,global_brier):
    keys=tuple(counted)
    need(type(groups) is dict and set(groups)==set(keys),
         'error subgroup missing or added ' + target + '/' + axis)
    selected=sum(x['retained'] for x in counted.values())
    original=sum(x['originalEligible'] for x in counted.values())
    known=events=0
    for key,cell in groups.items():
        n=cell.get('known');e=cell.get('events')
        need(cell.get('status')=='DESCRIPTIVE' and type(n) is int
             and type(e) is int and n==counted[key]['retained']
             and 0<=e<=n and type(cell.get('metrics')) is dict
             and set(cell['metrics'])==set((*MODELS,'TRAIN_PREVALENCE')),
             'frozen source subgroup support or metrics '+target+'/'+axis+'/'+key)
        known+=n;events+=e
        for model in MODELS:
            m=cell['metrics'][model];b=m.get('brier')
            need(finite_float(b) and 0<=b<=1,
                 'invalid bounded subgroup Brier '+target+'/'+axis+'/'+key+'/'+model)
    need(known==selected==51878 and
         events==(1124 if target=='cancellation' else 5584),
         'frozen known development events/schedules '+target+'/'+axis)
    result={}
    for model in MODELS:
        sample_brier=sum(groups[k]['metrics'][model]['brier']*
                         counted[k]['retained'] for k in keys)/selected
        source_mix=sum(groups[k]['metrics'][model]['brier']*
                       counted[k]['originalEligible'] for k in keys)/original
        need(finite_float(global_brier[model]) and
             math.isclose(sample_brier,global_brier[model],rel_tol=0,abs_tol=1e-11),
             'group reconstruction MUST equal original model aggregate '+target+'/'+axis+'/'+model)
        result[model]={
          'originalSampleBrier':sample_brier,
          'sourceCountStandardizedBrier':source_mix,
          'standardizationMinusSample':source_mix-sample_brier,
        }
    pairs={}
    for a,b in COMPARE:
        orig=result[a]['originalSampleBrier']-result[b]['originalSampleBrier']
        mix=result[a]['sourceCountStandardizedBrier']-result[b]['sourceCountStandardizedBrier']
        pairs[a+'_MINUS_'+b]={
          'originalSampleBrierDifference':orig,
          'sourceMixBrierDifference':mix,
          'sourceMixMinusSampleDifference':mix-orig,
          'sourceMixAdvantagePresent':mix<0,
        }
    return {
        'basis':axis.upper()+'_ONE_AXIS_ONLY',
        'knownExposedDevelopmentSchedules':known,
        'knownExposedEvents':events,
        'originalBtsSourceScheduleIdentities':original,
        'models':result,'comparisons':pairs,
        'groupDetails':{key:{
          'sampledKnown':groups[key]['known'],
          'events':groups[key]['events'],
          'originalSourceEligible':counted[key]['originalEligible'],
          'modelBrier':{model:groups[key]['metrics'][model]['brier'] for model in MODELS},
          'JOINTMinusFAA':groups[key]['metrics']['JOINT']['brier'] -
                           groups[key]['metrics']['FAA']['brier'],
        } for key in keys},
    }

def reconcile(root,frame):
    need(type(root) is dict and
         root.get('schema')=='travnr-pilot-e04-all-2025-rich-v1' and
         root.get('status')=='MATCHED_HISTORICAL_RESEARCH' and
         root.get('actualModelFitCount')==8 and
         root.get('selectedSixHubSchedules')==392054 and
         root.get('samplingFrame')=='CAPPED_NATIONAL_RESERVOIR_BEFORE_SIX_HUB_FILTER' and
         root.get('sourcePopulationIsSampled') is True and
         root.get('historicalReceiverReceiptVerified') is False and
         root.get('historicalScheduleAsOfVerified') is False and
         root.get('protectedMonthsOpened') is False and
         root.get('independentHoldoutEvaluated') is False and
         root.get('customerReady') is False and
         root.get('promotionAllowed') is False and
         type(root.get('targets')) is dict and set(root['targets'])==set(TARGETS),
         'original full-year archived model source or authority drift')
    counted=validate_frame(frame)
    output={}
    for target in TARGETS:
        model=root['targets'][target]
        need(model.get('target')==target and
             model.get('actualModelFitCount')==4 and
             model.get('knownRowsByRole')=={
               'train':314050,'calibration':26126,'development':51878} and
             model.get('customerReady') is False and
             model.get('promotionAllowed') is False and
             type(model.get('metrics')) is dict and set(model['metrics'])==set(MODELS) and
             type(model.get('errorSlices')) is dict and
             set(model['errorSlices'])=={'origin','month','carrier'},
             'frozen model and role identities '+target)
        global_brier={}
        for variant in MODELS:
            metrics=model['metrics'][variant]['calibrated']
            b=metrics['brier']
            need(finite_float(b) and 0<=b<=1,
                 'frozen model global Brier invalid '+target+'/'+variant)
            global_brier[variant]=b
        axes={axis:axis_audit(target,axis,model['errorSlices'][axis],
                               counted[axis],global_brier)
             for axis in ('origin','month')}
        need(axes['origin']['knownExposedEvents']==axes['month']['knownExposedEvents'],
             'origin/month exposed development event conservation')
        output[target]={'sampledAggregateBrier':global_brier,
                        'oneAxisSourceMixSensitivity':axes}
    return {
        'schema':'travnr-e04-exposed-dev-original-source-mix-sensitivity-v1',
        'status':STATUS,
        'inputArchiveSha256':RICH_ZIP_SHA256,
        'exposedDevelopmentMonths':list(DEV_MONTHS),
        'sourceOriginMonthStrataValidated':90,
        'retainedKnownDevelopmentSchedules':51878,
        'originalEligibleDevelopmentSourceIdentities':244425,
        'targets':output,
        'originalSourceOutcomeRatesMeasured':False,
        'twoAxisJointOutcomeAdjustmentAvailable':False,
        'sourceMixEstimatesAreObservedOriginalPopulationMetrics':False,
        'pairedRowOrDateUncertaintyComputed':False,
        'developmentLabelsUsedForSelection':False,
        'newBaseModelFits':0,
        'modelWeightsChanged':False,
        'historicalSourceIssuedAtCutoffVerified':False,
        'independentProspectiveValidation':False,
        'customerReady':False,
        'promotionAllowed':False,
    }

def run(source_zip,census_json):
    frame=audit_archives(source_zip,census_json)
    z=pinned(source_zip,RICH_ZIP_SHA256,max_bytes=18000000)
    with ZipFile(z) as archive:
        need('report.json' in archive.namelist() and len(archive.namelist())==15,
             'frozen E04 rich archive member list')
        root=json.loads(archive.read('report.json'))
        for target in TARGETS:
            need(root['targets'][target] ==
                 json.loads(archive.read(target+'/report.json')),
                 'root and native-target subgroup report disagree '+target)
    return reconcile(root,frame)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('pinned_rich_zip',type=Path)
    parser.add_argument('pinned_durable_original_census_json',type=Path)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    result=run(args.pinned_rich_zip,args.pinned_durable_original_census_json)
    content=json.dumps(result,sort_keys=True,indent=2,allow_nan=False)+'\n'
    if args.output:args.output.write_text(content)
    else:print(content,end='')
