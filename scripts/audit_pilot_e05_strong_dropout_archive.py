#!/usr/bin/env python3
"""Immutable E05 12-fit archive scientific readback; no training, sources or promotion."""
import argparse,hashlib,json,math,re,zipfile
from pathlib import Path

EXPECTED_ARTIFACT_ID=18212466468
EXPECTED_RUN_SHA='cb7f65e7c01b6179c4ea64ff4f5702b92bf2f1af'
TARGETS=('cancellation','material_60')
CANDIDATES=('CLEAN_FULL','DROPOUT_FULL','ORIGIN_SPECIALIST','PEER_SPECIALIST','STATIC','STRESS_DROPOUT_FULL')
SCENARIOS=('NOMINAL','ORIGIN_UNAVAILABLE','PEER_UNAVAILABLE','ALL_FAA_UNAVAILABLE')
ROLES={'train':314050,'calibration':26126,'development':51878}
BUDGETS=('0.05','0.1','0.2')
MONTHS=tuple(f'2025-{i:02d}' for i in range(1,13))+('2026-01','2026-02','2026-03')

def require(ok,message):
    if not ok:raise ValueError('E05_STRONG_ARCHIVE_REFUSED: '+message)

def num(x):
    return type(x) in (int,float) and math.isfinite(x)

def inspect_zip(path):
    with zipfile.ZipFile(path) as z:
        names=z.namelist()
        require(len(names)<100 and len(names)==len(set(names)),'duplicate or oversized listing')
        require(all(not n.startswith('/') and '..' not in n.split('/') and '\\' not in n for n in names),'unsafe zip path')
        require(sum(z.getinfo(n).file_size for n in names)<70_000_000,'excessive expanded archive')
        roots=[]
        for n in names:
            if n.endswith('report.json') and n.count('/')<=1:
                try:r=json.loads(z.read(n))
                except (ValueError,UnicodeDecodeError):continue
                if r.get('schema')=='travnr-pilot-e05-full-year-faa-robustness-v2':roots.append((n,r))
        require(len(roots)==1,'unique versioned original report')
        root,report=roots[0];prefix=root[:-len('report.json')]
        def get(name):
            filename=prefix+name
            require(filename in names,'missing '+name)
            return json.loads(z.read(filename))
        require(report.get('status')=='MATCHED_HISTORICAL_RESEARCH','not completed original-source experiment')
        require(report.get('sourceMonths')==list(MONTHS),'protected or omitted source month')
        require(report.get('actualModelFitCount')==12,'expected twelve real native fits')
        require(report.get('strongDropoutTrainOnly') is True,'training-only mask not attested')
        require(report.get('simulatedSourceOutages') is True,'simulated outage boundary')
        require(report.get('strongOutageBucketWeights')=={
          'NOMINAL':.25,'ORIGIN_UNAVAILABLE':.125,
          'PEER_UNAVAILABLE':.125,'ALL_FAA_UNAVAILABLE':.5},'prespecified synthetic stress weights')
        for key in ('protectedMonthsOpened','independentHoldoutEvaluated','developmentUsedForSelection',
          'customerReady','promotionAllowed','historicalReceiverReceiptVerified','outageAssignmentUsesLabels',
          'faaPlansUsedAsFeatures','stressDropoutRealOutageFrequencyMeasured',
          'stressDropoutDevelopmentUsedForModelSelection'):
            require(report.get(key) is False,key+' must remain false')
        require(isinstance(report.get('cohortIdentitySha256'),str) and
          re.fullmatch('[a-f0-9]{64}',report['cohortIdentitySha256']),'source identity hash')
        coverage=report.get('sourceCoverage',{})
        require(set(coverage)==set(ROLES),'role coverage')
        for role,rows in ROLES.items():
            v=coverage[role]
            require(v.get('scheduled')==rows,'exact historical '+role+' cohort size')
            for field in ('originKnown','peerKnown'):
                require(type(v.get(field)) is int and 100<=v[field]<=rows,'invalid FAA source support')
        require(set(report.get('targets',{}))==set(TARGETS),'both independent fitted targets')
        scorecard={}
        for target in TARGETS:
            t=report['targets'][target]
            require(t.get('target')==target and t.get('actualModelFitCount')==6,'six native fits per target')
            require(set(t.get('knownRowsByRole',{}))==set(ROLES),'target roles')
            require(all(type(t['knownRowsByRole'][role]) is int and 100<t['knownRowsByRole'][role]<=n
                for role,n in ROLES.items()),'known outcome role limits')
            fits=t.get('fits',[])
            require(len(fits)==6 and set(x.get('candidate') for x in fits)==set(CANDIDATES),'unique six candidate files')
            for x in fits:
                c=x['candidate']
                require(x.get('target')==target and x.get('nativeReloadParity') is True,'native load parity')
                require(x.get('fitRows')==t['knownRowsByRole']['train'] and
                  type(x.get('fitEvents')) is int and 100<=x['fitEvents']<x['fitRows'],'original fit count')
                require(num(x.get('fitSeconds')) and x['fitSeconds']>0,'actual fit duration')
                require(set(x.get('trainOutageCensus',{}))==set(SCENARIOS),'training outage census')
                census=x['trainOutageCensus']
                require(all(type(census[k]) is int and census[k]>=0 for k in SCENARIOS)
                    and sum(census.values())==x['fitRows'],'outage rows conservation')
                if c=='STRESS_DROPOUT_FULL':
                    require(census['ALL_FAA_UNAVAILABLE']>census['NOMINAL']>0,
                      'actual correlated stress dropout not applied')
                native=prefix+target+'/'+c+'.txt'
                require(native in names,'missing archived native model '+native)
                data=z.read(native)
                require(len(data)>100 and hashlib.sha256(data).hexdigest()==x.get('modelSha256'),
                    'original native model bytes do not match trained weight SHA')
            scenarios=t.get('scenarios',{})
            require(set(scenarios)==set(SCENARIOS),'four source scenarios')
            scorecard[target]={}
            for scenario in SCENARIOS:
                s=scenarios[scenario]
                mm=s.get('metrics',{})
                required=('CLEAN_FULL_GLOBAL','DROPOUT_FULL_GLOBAL','STRESS_DROPOUT_FULL_GLOBAL','FIXED_SOURCE_COMPATIBLE','STATIC')
                require(all(k in mm for k in required),'missing calibrated control')
                for k in required:
                    v=mm[k]
                    require(v.get('rows')==t['knownRowsByRole']['development'] and
                        0<v.get('positives',0)<v['rows'] and num(v.get('brier')) and
                        0<=v['brier']<=1,'invalid original matched Brier')
                std=mm['DROPOUT_FULL_GLOBAL']['brier']
                strong=mm['STRESS_DROPOUT_FULL_GLOBAL']['brier']
                diff=strong-std
                pair=s.get('pairedStrongMinusStandardGlobalBrier',{})
                bounds=pair.get('interval95',[])
                require(pair.get('status')=='PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE' and
                    pair.get('dateBlocks')==59 and pair.get('replicates')==320 and
                    pair.get('notProspective') is True and pair.get('noPromotion') is True,'invalid paired uncertainty scope')
                require(num(pair.get('catboostMinusNodeBrierPoint')) and
                    abs(pair['catboostMinusNodeBrierPoint']-diff)<1e-10,'Brier/paired comparison disagree')
                require(isinstance(bounds,list) and len(bounds)==2 and all(num(b) for b in bounds)
                    and bounds[0]<=bounds[1],'invalid paired interval')
                capacity=s.get('allScheduledCapacity',{})
                require(capacity.get('status')=='RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY'
                    and capacity.get('selectedUsingLabels') is False
                    and capacity.get('noAutomaticModelPromotion') is True,'false customer utility')
                caps=capacity.get('capacities',{})
                require(set(caps)==set(BUDGETS),'review budgets not complete')
                for f in BUDGETS:
                    q=caps[f]
                    require(q.get('scheduledFlights')==ROLES['development']
                        and q.get('dailyDates')==59 and q.get('dailySlotsFromAllSchedules') is True,
                      'reviewed only known-label flights')
                    slots=q.get('reviewSlots')
                    require(type(slots) is int and 0<slots<=ROLES['development'],'invalid review slots')
                    mods=q.get('models',{})
                    require('DROPOUT_FULL_GLOBAL' in mods and
                      'STRESS_DROPOUT_FULL_GLOBAL' in mods,'missing matched reviewer comparison')
                    for key in ('DROPOUT_FULL_GLOBAL','STRESS_DROPOUT_FULL_GLOBAL'):
                        c=mods[key]
                        require(all(type(c.get(z)) is int and c[z]>=0 for z in
                            ('caughtKnownEvents','knownFalseReviews','unknownOutcomeReviews')) and
                            sum(c[z] for z in ('caughtKnownEvents','knownFalseReviews','unknownOutcomeReviews'))==slots,
                            'unconserved advisor capacity')
                scorecard[target][scenario]={
                  'standardDropoutBrier':std,'strongDropoutBrier':strong,
                  'strongMinusStandardBrier':diff,'pairedDay95Interval':bounds,
                  'intervalExcludesZero':bounds[0]>0 or bounds[1]<0,
                  'tenPctReviewSlots':caps['0.1']['reviewSlots'],
                  'tenPctCapturedStandard':caps['0.1']['models']['DROPOUT_FULL_GLOBAL']['caughtKnownEvents'],
                  'tenPctCapturedStrong':caps['0.1']['models']['STRESS_DROPOUT_FULL_GLOBAL']['caughtKnownEvents']
                }
        return {'schema':'travnr-pilot-e05-strong-dropout-immutable-archive-audit-v1',
          'status':'VERIFIED_ARCHIVED_TWELVE_NATIVE_FITS_NO_PROMOTION',
          'originalSourceCommit':EXPECTED_RUN_SHA,'originalArtifactId':EXPECTED_ARTIFACT_ID,
          'modelFitsTotal':12,'newTrainingDesigns':2,'comparatorRefits':10,
          'cohort':ROLES,'historicalScorecard':scorecard,
          'historicalSourceReceiverVerified':False,'independentProspectiveValidation':False,
          'canSelectOrPromoteFromExposedDevelopment':False,'customerReady':False,
          'liveCustomerHold':True,
          'interpretation':'Synthetic missing-FAA stress on historical source proxies; no model promotion or actual outage-rate estimate.'}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('zip',type=Path)
    p.add_argument('--out',type=Path,required=True)
    args=p.parse_args()
    out=inspect_zip(args.zip)
    args.out.write_text(json.dumps(out,indent=2,sort_keys=True,allow_nan=False)+'\n')
    print('E05_STRONG_DROPOUT_ORIGINAL_NATIVE_ARCHIVE_AUDIT_PASS',json.dumps({
      t:{k:{'strongMinusStandardBrier':v['strongMinusStandardBrier'],
      'pairedDay95Interval':v['pairedDay95Interval'],'tenPctCapturedStrong':v['tenPctCapturedStrong'],
      'tenPctCapturedStandard':v['tenPctCapturedStandard']}
      for k,v in rows.items()} for t,rows in out['historicalScorecard'].items()},allow_nan=False))
