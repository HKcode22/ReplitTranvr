#!/usr/bin/env python3
"""Audit immutable E04 CI artifact ZIP without a source download or model fit."""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path
from zipfile import ZipFile

MONTHS=[f'2025-{i:02d}' for i in range(1,13)]+['2026-01','2026-02','2026-03']
HUBS={'STL','ORD','ATL','DEN','DFW','LAX'}
TARGETS=('cancellation','material_60')
VARIANTS=('STATIC','FAA','METAR','JOINT')
ROLES=('train','calibration','development')
NAMES={'report.json','bts-receipts.json','metar-receipts.json'}|{
    f'{t}/{p}' for t in TARGETS for p in (
        'report.json','partial-fit-receipts.json',*(v+'.txt' for v in VARIANTS))}
SCOPE_FALSE=('historicalReceiverReceiptVerified','historicalScheduleAsOfVerified',
    'protectedMonthsOpened','independentHoldoutEvaluated','customerReady',
    'promotionAllowed','tafUsedAsFeatures','faaPlansUsedAsFeatures')

def ensure(condition,message):
    if not condition: raise ValueError('E04_ARTIFACT_REFUSED: '+message)

def digest(data): return hashlib.sha256(data).hexdigest()
def count(x): return type(x) is int and x>=0

def audit_capacity(detail, known_development):
    """Conserve fixed reviewer slots and event denominators; NEVER choose serving models."""
    cap = detail.get('capacity', {})
    ensure(cap.get('selectedUsingLabels') is False and
           cap.get('unverifiedSourceClocks') is True and
           cap.get('noAutomaticModelPromotion') is True,
           'review budget is not historical-only')
    buckets = cap.get('capacities')
    ensure(isinstance(buckets, dict) and set(buckets) == {'0.05', '0.1', '0.2'},
           'review capacity grid changed')
    result = {}
    variants = set(VARIANTS) | {'TRAIN_PREVALENCE'}
    for share in ('0.05', '0.1', '0.2'):
        d = buckets[share]
        budget, events = d.get('reviewSlots'), d.get('knownPositiveEvents')
        ensure(count(budget) and 0 < budget <= known_development and
               count(events) and events <= known_development and
               d.get('scheduledFlights') == known_development and
               abs(d.get('fraction', -1) - float(share)) < 1e-12,
               'review denominator or selected capacity mismatch')
        models = d.get('models')
        ensure(isinstance(models, dict) and set(models) == variants,
               'review model roster changed')
        verified = {}
        for name, receipt in models.items():
            got, false, unknown, missed = (
                receipt.get('caughtKnownEvents'), receipt.get('knownFalseReviews'),
                receipt.get('unknownOutcomeReviews'), receipt.get('missedKnownEvents'))
            ensure(all(count(x) for x in (got, false, unknown, missed)) and
                   got + false + unknown == budget and
                   got + missed == events,
                   'review slots/event conservation: '+name)
            verified[name] = {'caught':got,'knownFalseReviews':false,
                              'unknownOutcomeReviews':unknown}
        result[share] = {'reviewSlots':budget,'knownPositiveEvents':events,
                         'models':verified}
    return result

def audit_subgroups(detail, development_rows, development_events):
    """Verify original descriptive slice conservation and sparse-cell refusal.

    Month, origin and carrier are three separate complete partitions of the
    SAME selected exposed-development cohort. Their counts must each conserve
    known rows/events, but subgroup metrics are never an independent holdout.
    """
    groups=detail.get('errorSlices')
    ensure(isinstance(groups,dict) and set(groups)=={'month','origin','carrier'},
           'subgroup category inventory missing')
    summaries={}
    metric_variants=set(VARIANTS)|{'TRAIN_PREVALENCE'}
    keys={'brier','logLoss','averagePrecision','rocAuc','ece'}
    for family, table in groups.items():
        ensure(isinstance(table,dict) and bool(table),'missing subgroup records')
        if family=='month':
            ensure(set(table)=={'2026-02','2026-03'},'exposed month subgroup changed')
        elif family=='origin':
            ensure(set(table)==HUBS,'six-origin subgroup support changed')
        else:
            ensure(all(re.fullmatch('[A-Z0-9]{2,3}',str(k)) for k in table),
                   'carrier subgroup identifier invalid')
        observed_rows=0
        observed_events=0
        sparse=[]
        for group, record in table.items():
            ensure(isinstance(record,dict),'subgroup receipt not object')
            n,e=record.get('known'),record.get('events')
            ensure(count(n) and n>0 and count(e) and e<=n,'subgroup row/event mismatch')
            observed_rows+=n
            observed_events+=e
            status='DESCRIPTIVE' if min(e,n-e)>=20 else 'SPARSE'
            ensure(record.get('status')==status,'sparse subgroup status mismatch')
            m=record.get('metrics')
            if status=='SPARSE':
                ensure(m is None,'sparse subgroup must not publish numeric metrics')
                sparse.append(group)
                continue
            ensure(isinstance(m,dict) and set(m)==metric_variants,
                   'subgroup metric candidate roster changed')
            for model,scores in m.items():
                ensure(isinstance(scores,dict) and set(scores)==keys,
                       'subgroup metric schema changed')
                for key,value in scores.items():
                    ensure(type(value) in (float,int) and math.isfinite(value)
                           and value>=0 and (key=='logLoss' or value<=1),
                           'nonfinite or out-of-range subgroup metric')
        ensure(observed_rows==development_rows and observed_events==development_events,
               'subgroup population/event conservation '+family)
        summaries[family]={'groups':len(table),'knownRows':observed_rows,
                           'knownEvents':observed_events,'sparseGroups':sorted(sparse),
                           'usableForModelPromotion':False}
    return summaries

def audit_zip(path,expected_sha):
    ensure(re.fullmatch('[a-f0-9]{64}',expected_sha or '') is not None,'pinned SHA required')
    path=Path(path)
    ensure(path.is_file() and path.stat().st_size<=50_000_000,'ZIP unavailable or oversized')
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''): h.update(chunk)
    ensure(h.hexdigest()==expected_sha,'archive SHA mismatch')
    with ZipFile(path) as z:
        members=z.infolist()
        ensure(len(members)==len(NAMES) and {m.filename for m in members}==NAMES,
               'missing, duplicate or unexpected archive entries')
        ensure(all(not m.is_dir() and 0<m.file_size<8_000_000 for m in members),
               'empty or oversized artifact member')
        def load(name):
            data=json.loads(z.read(name))
            ensure(isinstance(data,dict),'JSON object missing: '+name)
            return data
        top=load('report.json')
        ensure(top.get('status')=='MATCHED_HISTORICAL_RESEARCH' and
               top.get('actualModelFitCount')==8,'eight source fits not established')
        ensure(top.get('sourceMonths')==MONTHS and top.get('sourceRequests')==90,
               'unexpected source months or count')
        ensure(top.get('sourcePopulationIsSampled') is True and
               top.get('sixHubEligibleCensusEstablished') is False and
               top.get('samplingFrame')=='CAPPED_NATIONAL_RESERVOIR_BEFORE_SIX_HUB_FILTER' and
               top.get('nationalMonthlySampleCap')==120000,'false full-cohort assertion')
        ensure(all(top.get(x) is False for x in SCOPE_FALSE),'source/serving HOLD missing')
        bts=load('bts-receipts.json')
        rows=bts.get('records')
        ensure(bts.get('completed')==bts.get('expected')==15 and
               isinstance(rows,list) and len(rows)==15 and
               [r.get('month') for r in rows]==MONTHS,'BTS source receipt completeness')
        metar=load('metar-receipts.json')
        obs=metar.get('records')
        ensure(metar.get('completed')==metar.get('expected')==90 and
               isinstance(obs,list) and len(obs)==90 and
               {(r.get('month'),r.get('airport')) for r in obs}==
               {(m,h) for m in MONTHS for h in HUBS},'90 METAR station-month receipts')
        ensure(all(r.get('historicalReceiverTimeQualified') is False and
                   count(r.get('bytes')) and r['bytes']>0 and
                   re.fullmatch('[a-f0-9]{64}',str(r.get('sourceSha256')))
                   for r in obs),'METAR source/receiver evidence')
        for r in rows:
            role='train' if r['month'].startswith('2025-') else (
                'calibration' if r['month']=='2026-01' else 'development')
            ensure(r.get('split')==role and r.get('sourceSha256')==r.get('csv_sha256'),
                   'BTS source SHA or time-role error')
            ensure(r.get('sourcePopulationIsSampled') is True and
                   r.get('sixHubEligibleCensusEstablished') is False and
                   r.get('samplingFrame')==top['samplingFrame'],'BTS sample-frame disclosure')
            eligible=r.get('nationalEligibleScheduleRows')
            sampled=r.get('sampledNationalSchedules')
            selected=r.get('selectedSixHubSchedules')
            ensure(all(count(x) for x in (eligible,sampled,selected)) and
                   0<selected<=sampled<=min(eligible,120000),
                   'monthly national/sample/hub conservation')
            counts=r.get('hubCounts')
            ensure(isinstance(counts,dict) and set(counts)==HUBS and
                   all(count(x) for x in counts.values()) and sum(counts.values())==selected,
                   'sampled hub count mismatch')
        for name in ('nationalEligibleScheduleRows','sampledNationalSchedules',
                     'selectedSixHubSchedules'):
            ensure(count(top.get(name)) and top[name]==sum(r[name] for r in rows),
                   'aggregate population denominator: '+name)
        coverage=top.get('sourceCoverage')
        ensure(isinstance(coverage,dict) and set(coverage)==set(ROLES),'split coverage')
        for role in ROLES:
            c=coverage[role]
            ensure(isinstance(c,dict) and count(c.get('scheduled')) and
                   c['scheduled']==sum(r['selectedSixHubSchedules'] for r in rows
                                       if r['split']==role),'per-role sampled roster')
            for key in ('originFaaKnown','peerFaaKnown','originMetarKnown','destMetarKnown'):
                ensure(count(c.get(key)) and c[key]<=c['scheduled'],'source support count')
        ensure(sum(coverage[k]['scheduled'] for k in ROLES)==top['selectedSixHubSchedules'],
               'scheduled split totals not conserved')
        label=top.get('labelIntegrity')
        ensure(isinstance(label,dict) and label.get('nestedViolations')==0 and
               all(count(v) for v in label.values()) and
               label['bothKnown']+label['unknownEither']==top['selectedSixHubSchedules'] and
               label=={k:sum(r['labelIntegrity'][k] for r in rows) for k in label},
               'target nesting, unknowns or per-month label totals')
        ensure(set(top.get('targets',{}))==set(TARGETS),'target report omission')
        metrics={}
        review_capacity={}
        subgroup_receipts={}
        for target in TARGETS:
            detail=load(f'{target}/report.json')
            partial=load(f'{target}/partial-fit-receipts.json')
            ensure(top['targets'][target]==detail and detail.get('target')==target,
                   'aggregate target report mismatch')
            fits=detail.get('fits')
            ensure(detail.get('actualModelFitCount')==partial.get('actualModelFitCount')==4 and
                   isinstance(fits,list) and len(fits)==4 and
                   partial.get('fits')==fits and
                   {f.get('variant') for f in fits}==set(VARIANTS),
                   'actual fit partial/source report mismatch')
            known=detail.get('knownRowsByRole',{})
            ensure(set(known)==set(ROLES) and all(count(known[k]) and
                   0<known[k]<=coverage[k]['scheduled'] for k in ROLES),
                   'known training/development counts')
            ensure(detail.get('customerReady') is False and detail.get('promotionAllowed') is False,
                   'target release boundary')
            scores=detail.get('metrics',{})
            ensure(set(scores)==set(VARIANTS),'incomplete model comparison')
            metrics[target]={}
            for f in fits:
                name=f['variant']
                ensure(f.get('target')==target and f.get('nativeReloadParity') is True and
                       f.get('actualFitRows')==known['train'] and
                       count(f.get('fitEvents')) and f['fitEvents']>0 and
                       isinstance(f.get('fitSeconds'),(int,float)) and
                       math.isfinite(f['fitSeconds']) and f['fitSeconds']>0,
                       'native fit provenance missing')
                ensure(digest(z.read(f'{target}/{name}.txt'))==f.get('modelSha256'),
                       'saved model weight SHA mismatch')
                m=scores[name].get('calibrated',{})
                ensure(m.get('rows')==known['development'] and
                       count(m.get('positives')) and m['positives']<=known['development'],
                       'metric cohort or events mismatch')
                for key in ('brier','rocAuc','averagePrecision','ece'):
                    value=m.get(key)
                    ensure(type(value) in (int,float) and math.isfinite(value) and
                           0<=value<=1,'metric out of probability range: '+key)
                metrics[target][name]={k:round(m[k],7) for k in
                                       ('brier','rocAuc','averagePrecision','ece')}
            ensure(all(scores[v]['calibrated']['positives']==
                       scores['STATIC']['calibrated']['positives'] for v in VARIANTS),
                   'models compared different outcomes')
            subgroup_receipts[target]=audit_subgroups(detail,known['development'],
                scores['STATIC']['calibrated']['positives'])
            review_capacity[target]=audit_capacity(detail,known['development'])
            ensure(all(review_capacity[target][share]['knownPositiveEvents']==
                       scores['STATIC']['calibrated']['positives'] for share in ('0.05','0.1','0.2')),
                   'review budget event denominator differs from model metric roster')
        return {'status':'PINNED_E04_EIGHT_MODEL_ARTIFACT_VERIFIED',
                'artifactSha256':expected_sha,'models':metrics,
                'reviewCapacity':review_capacity,'subgroupReceipts':subgroup_receipts,
                'modelPromotionAllowed':False,
                'totalSampledHubRows':top['selectedSixHubSchedules'],
                'nationalEligibleRows':top['nationalEligibleScheduleRows'],
                'nationalSampleRows':top['sampledNationalSchedules'],
                'roles':{r:coverage[r]['scheduled'] for r in ROLES},
                'sourceAsOfVerified':False,'fullSixHubCensus':False,
                'independentEvaluation':False,'customerReady':False,
                'promotionAllowed':False}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('zip',type=Path)
    p.add_argument('--sha256',required=True)
    args=p.parse_args()
    print(json.dumps(audit_zip(args.zip,args.sha256),sort_keys=True,indent=2,allow_nan=False))
