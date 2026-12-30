#!/usr/bin/env python3
"""E04 source-population origin-mix sensitivity of existing matched model Brier.

Read ONLY two previously verified, pinned 15-month E04 aggregate artifacts:
rich-source model receipts and the full original BTS hub-origin source census.
No original flight rows, weather downloads, model fitting, or customer scores.
The result is an airport-mix descriptive reweighting of the already-exposed
Feb-Mar 2026 *sampled* group losses. NOT a generalization guarantee.
"""
import argparse,hashlib,json,math
from pathlib import Path
from zipfile import ZipFile
from audit_pilot_e04_artifact import audit_zip
from audit_pilot_e04_sample_transport import (
 audit_archives,RICH_ZIP_SHA256,HUBS,MONTHS,require as transport_require)
TARGETS=('cancellation','material_60')
MODELS=('STATIC','FAA','METAR','JOINT')
CENSUS='reports/PILOT_E04_ORIGINAL_BTS_SIX_HUB_CENSUS_15M_2026_12_29.json'

def need(ok,msg):
    if not ok:raise ValueError('E04_ORIGIN_LOSS_TRANSPORT_HOLD: '+msg)
def whole(v):return type(v) is int and v>=0
def number(v):return type(v) in (int,float) and math.isfinite(v)

def origin_weights(transport):
    """Use only original-source published schedule identity count by origin."""
    cells=transport.get('perStratum')
    need(transport.get('status')=='E04_BTS_HISTORICAL_SOURCE_SAMPLE_TRANSPORT_DESCRIPTIVE_ONLY'
         and transport.get('originMonthStrata')==90 and isinstance(cells,list) and len(cells)==90
         and transport.get('source')=='ORIGINAL_BTS_SIX_ORIGIN_SCHEDULE_IDENTITIES_ONLY'
         and all(transport.get(k) is False for k in (
           'weightsAppliedToModel','asIssuedScheduleVerified','sourceReceiptClockVerified',
           'originalOutcomeGeneralizationEstablished','independentProspectiveValidation',
           'customerReady','promotionAllowed')),'original count evidence or no-release flag')
    origin={a:{'retained':0,'originalEligible':0} for a in HUBS}
    selected=[c for c in cells if c.get('role')=='development']
    need(len(selected)==12 and
         {c.get('month') for c in selected}=={'2026-02','2026-03'},
         'exposed development month census mismatch')
    for c in selected:
        name=c.get('origin')
        need(name in origin and whole(c.get('retained')) and whole(c.get('originalEligible'))
             and 0<c['retained']<=c['originalEligible'],
             'original selected population count missing')
        origin[name]['retained']+=c['retained']
        origin[name]['originalEligible']+=c['originalEligible']
    sn=sum(v['retained'] for v in origin.values())
    nn=sum(v['originalEligible'] for v in origin.values())
    need(sn==51878 and nn==244425,'exposed source cohort denominator changed')
    for a,v in origin.items():
        v['sampleShare']=v['retained']/sn
        v['originalSourceShare']=v['originalEligible']/nn
        v['sourceRetention']=v['retained']/v['originalEligible']
        v['expansionRatio']=v['originalSourceShare']/v['sampleShare']
    return origin

def reweight_target(detail,origin,target):
    """Compare identical model predictions under two ORIGIN-only mixtures.

    Exact row-weighted original metrics must reconstruct before any transport.
    A missing/sparse airport does not acquire a fabricated Brier estimate.
    """
    groups=detail.get('errorSlices',{}).get('origin')
    need(detail.get('target')==target and detail.get('actualModelFitCount')==4
         and detail.get('customerReady') is False and detail.get('promotionAllowed') is False
         and isinstance(groups,dict) and set(groups)==set(origin),
         'original target/hub model report incomplete')
    scored=detail.get('metrics')
    need(isinstance(scored,dict) and set(scored)==set(MODELS),
         'matched original model variants changed')
    total_events=0
    for a,g in groups.items():
        n,e=g.get('known'),g.get('events')
        need(whole(n) and n==origin[a]['retained'] and whole(e) and
             20<=e<=n-20 and g.get('status')=='DESCRIPTIVE',
             'exposed model origin outcome/support census changed '+a)
        total_events+=e
        gm=g.get('metrics')
        need(isinstance(gm,dict) and all(name in gm for name in MODELS),
             'origin model loss metric missing '+a)
        for name in MODELS:
            m=gm[name]
            need(isinstance(m,dict) and number(m.get('brier')) and
                 0<=m['brier']<=1,'origin Brier invalid '+a)
    need(total_events=={'cancellation':1124,'material_60':5584}[target],
         'original exposed event census changed')
    out={}
    for name in MODELS:
        original=scored[name].get('calibrated',{})
        need(original.get('rows')==51878 and original.get('positives')==total_events
             and number(original.get('brier')),'original global Brier not qualified')
        unweighted=math.fsum(origin[a]['sampleShare']*groups[a]['metrics'][name]['brier'] for a in HUBS)
        need(abs(unweighted-original['brier'])<=1e-10,
             'sample by-origin Brier does not reconstruct original matched model '+name)
        mixed=math.fsum(origin[a]['originalSourceShare']*groups[a]['metrics'][name]['brier'] for a in HUBS)
        out[name]={'sampleBrier':unweighted,'originalOriginMixBrierProxy':mixed,
                   'mixOnlyBrierShift':mixed-unweighted,'alreadyExposedDevelopment':True}
    pair={}
    for name in ('FAA','METAR','JOINT'):
        s=out[name]['sampleBrier']-out['STATIC']['sampleBrier']
        w=out[name]['originalOriginMixBrierProxy']-out['STATIC']['originalOriginMixBrierProxy']
        pair[name]={'sampleMinusStaticBrier':s,'originMixMinusStaticBrierProxy':w,
                    'deltaOfDifferences':w-s,
                    'originalSourceMixReversesDirectionalBrier':(s<0)!=(w<0)}
    compare=out['JOINT']['originalOriginMixBrierProxy']-out['FAA']['originalOriginMixBrierProxy']
    return {'knownScheduledRows':51878,'knownEvents':total_events,
            'originMixCandidateBrier':out,'pairedToStatic':pair,
            'jointMinusFaaOriginMixBrierProxy':compare,
            'originOnlyWeighting':True,'withinOriginRepresentationVerified':False,
            'sourcePublicationClocksVerified':False,'modelPromotionAllowed':False}

def summarize(transport,by_target):
    weights=origin_weights(transport)
    need(isinstance(by_target,dict) and set(by_target)==set(TARGETS),
         'two independent binary target groups required')
    result={t:reweight_target(by_target[t],weights,t) for t in TARGETS}
    tv=math.fsum(abs(v['sampleShare']-v['originalSourceShare']) for v in weights.values())/2
    ess=1/math.fsum(v['originalSourceShare']**2/v['retained'] for v in weights.values())
    need(0<=tv<=1 and 0<ess<=51878 and
         all(0<v['expansionRatio']<100 for v in weights.values()),
         'origin distribution numeric conservation')
    return {'schema':'travnr-e04-origin-mix-matched-brier-sensitivity-v1',
      'status':'PINNED_HISTORICAL_ORIGIN_MIX_SENSITIVITY_ONLY',
      'sourceMonths':list(MONTHS),'sourcePopulationIsSampled':True,
      'completeSixHubOriginalBtsSourceCensus':True,
      'completeAllAirlineAndAgencySchedules':False,
      'originalSourceDevelopmentRows':244425,'selectedDevelopmentRows':51878,
      'sourcePopulationTransportScope':'SIX_ORIGIN_BTS_SOURCE_SCHEDULE_IDENTITY_ONLY',
      'developmentMonths':['2026-02','2026-03'],
      'originShares':weights,'sampleVsOriginPopulationTotalVariation':tv,
      'originOnlyNominalEffectiveSampleN':ess,'targets':result,
      'originalReceiverReceiptVerified':False,'originalAsIssuedScheduleVerified':False,
      'withinOriginSelectionExchangeabilityProven':False,
      'independentBlindValidation':False,'developmentUsedForModelSelection':False,
      'customerReady':False,'promotionAllowed':False,'newModelFits':0}

def audit(rich_zip,census_json):
    # Both existing independent pinned verifiers must pass: this includes
    # all E04 native model weight SHA receipts and 90 origin-month sample cells.
    audited=audit_zip(rich_zip,RICH_ZIP_SHA256)
    transport=audit_archives(rich_zip,census_json)
    need(audited['status']=='PINNED_E04_EIGHT_MODEL_ARTIFACT_VERIFIED'
         and audited['artifactSha256']==RICH_ZIP_SHA256
         and audited['totalSampledHubRows']==392054
         and transport['retained']==392054 and transport['originalEligible']==1892037,
         'combined authentic original source/model archive receipt')
    with ZipFile(rich_zip) as z:
        reports={target:json.loads(z.read(target+'/report.json')) for target in TARGETS}
    report=summarize(transport,reports)
    report['pinnedRichArtifactId']=18148758218
    report['pinnedRichZipSha256']=RICH_ZIP_SHA256
    report['pinnedOriginalCensusArtifactId']=18154180525
    report['pinnedSourceTransportVerified']=True
    report['pinnedNativeWeightShaReceiptsVerified']=True
    return report

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('rich_zip',type=Path)
    ap.add_argument('census_json',type=Path)
    ap.add_argument('--output',type=Path,required=True)
    args=ap.parse_args()
    result=audit(args.rich_zip,args.census_json)
    args.output.write_text(json.dumps(result,indent=2,sort_keys=True,allow_nan=False)+'\n')
    print('E04_ORIGIN_MIX_BRIER_DIAGNOSTIC',json.dumps({
      'sourceTotalVariation':result['sampleVsOriginPopulationTotalVariation'],
      'nominalOriginESS':result['originOnlyNominalEffectiveSampleN'],
      'targets':{t:{'jointMinusFaa':v['jointMinusFaaOriginMixBrierProxy'],
          'brier':v['originMixCandidateBrier']}
           for t,v in result['targets'].items()},
      'promotionAllowed':False},allow_nan=False),flush=True)
