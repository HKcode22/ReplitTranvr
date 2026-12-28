#!/usr/bin/env python3
"""E09: verify immutable completed research ZIPs and extract aggregate diagnostics.
No model fitting, aviation downloads, per-flight predictions or model promotion.
"""
import argparse,hashlib,json,math,zipfile
from pathlib import Path,PurePosixPath
PINS={
 'E04':(52305517831,18057627527,'eeb001db536d2bc4fd8f19b5f2ef0befc24f3b5eaf3bfd4ad679e2f0516da05f',8,'travnr-pilot-e04-all-2025-rich-v1'),
 'E04_TAF':(52308811014,18056962641,'e129d3c6af87d37c9cc05b44370d2d50c8734cd00f14152505558a73044ae38f',4,'travnr-pilot-e04-full-year-taf-ablation-v1'),
 'E05':(52311462902,18058531708,'3f903b0562b0e004e249f8db61fd277c4a067ee8d1127d7c0d77fb14713ab777',10,'travnr-pilot-e05-full-year-faa-robustness-v1'),
 'E07':(52261875964,18036763141,'d92aa8172e3a972bb49910351d0a646e8573b512e1a74907faa8bd1a3bd3e4f3',4,'travnr-pilot-e07-2025-calibration-v1')}
MONTHS=[f'2025-{m:02d}' for m in range(1,13)]+['2026-01','2026-02','2026-03']
TARGETS=('cancellation','material_60')
def require(ok,msg):
    if not ok:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def read_report(z,schema):
    entries=z.infolist();names=[v.filename for v in entries]
    require(len(entries)<=200 and len(names)==len(set(names)) and sum(v.file_size for v in entries)<=150_000_000,'ZIP inventory refused')
    for v in entries:
        p=PurePosixPath(v.filename)
        require(not p.is_absolute() and '..' not in p.parts and '\\' not in v.filename and v.file_size<=30_000_000,'ZIP path/size refused')
    matches=[]
    for name in names:
        if PurePosixPath(name).name=='report.json':
            r=json.loads(z.read(name))
            if r.get('schema')==schema:matches.append((name,r))
    require(len(matches)==1,'Exact root report missing/ambiguous')
    return matches[0]
def capacity(r):
    require(r['denominator']=='ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS' and r['selectedUsingLabels'] is False,'Capacity denominator mismatch')
    x=r['capacities']['0.1'];n=x['scheduledFlights'];slots=x['reviewSlots'];events=x['knownPositiveEvents'];unknown=x['unknownOutcomes']
    require(type(n) is int and 0<slots<=n and 0<=events<=n-unknown and 0<=unknown<=n,'Invalid capacity census')
    result={}
    for name,v in x['models'].items():
        a,b,c=(v[k] for k in ('caughtKnownEvents','knownFalseReviews','unknownOutcomeReviews'))
        require(all(type(q) is int and q>=0 for q in (a,b,c)) and a+b+c==slots and a<=events and c<=unknown and v['missedKnownEvents']==events-a,'Capacity accounting mismatch')
        result[name]={'caught':a,'knownFalseReviews':b,'unknownReviews':c,'missed':events-a}
    return {'scheduledFlights':n,'slots':slots,'knownEvents':events,'unknownOutcomes':unknown,'models':result}
def paired(r):
    out={}
    for k,v in r.items():
        p=v['catboostMinusNodeBrierPoint'];lo,hi=v['interval95']
        require(v['notProspective'] is True and v['noPromotion'] is True and v['dateBlocks']>=7 and all(math.isfinite(q) for q in (lo,hi,p)) and lo<=hi,'Paired interval refused')
        out[k]={'candidateMinusReferenceBrier':p,'interval95':[lo,hi],'descriptiveDirection':'LOWER' if hi<0 else 'HIGHER' if lo>0 else 'CROSSES_ZERO','dateBlocks':v['dateBlocks']}
    return out
def slices(r,reference,candidates):
    out={}
    for family,groups in r.items():
        records={}
        for name in candidates:
            a=[]
            for key,g in groups.items():
                if g['status']=='SPARSE':continue
                if reference not in g['metrics'] or name not in g['metrics']:continue
                ref=g['metrics'][reference]['brier'];val=g['metrics'][name]['brier']
                require(math.isfinite(ref) and math.isfinite(val) and 0<=ref<=1 and 0<=val<=1,'Invalid subgroup loss')
                a.append({'group':key,'known':g['known'],'events':g['events'],'brierDelta':val-ref})
            records[name]={'qualifiedGroups':len(a),'lowerBrierGroups':sum(x['brierDelta']<0 for x in a),
                'higherBrierGroups':sum(x['brierDelta']>0 for x in a),'largestDegradations':sorted(a,key=lambda x:(-x['brierDelta'],x['group']))[:5]}
        out[family]=records
    return out
def analyze(key,path):
    run,aid,digest,count,schema=PINS[key]
    require(path.stat().st_size<=30_000_000,'Archive too large')
    require(sha(path.read_bytes())==digest,'Pinned archive digest mismatch')
    with zipfile.ZipFile(path) as z:
        name,r=read_report(z,schema);parent=PurePosixPath(name).parent
        require(r['status']=='MATCHED_HISTORICAL_RESEARCH' and r['sourceMonths']==MONTHS and r['actualModelFitCount']==count and all(r[k] is False for k in ('protectedMonthsOpened','independentHoldoutEvaluated','customerReady','promotionAllowed')),'Research report scope or receipt count mismatch')
        require(set(r['targets'])==set(TARGETS),'Target inventory mismatch')
        result={};weights=[]
        for target,t in r['targets'].items():
            require(t['target']==target and t['actualModelFitCount']==len(t['fits']) and t['actualModelFitCount']==count//2,'Target receipt census mismatch')
            for f in t['fits']:
                require(f['nativeReloadParity'] is True and f['target']==target,'Native receipt mismatch')
                file=f['modelFile'] if key=='E07' else (f['candidate'] if key=='E05' else f['variant'])+'.txt'
                require(PurePosixPath(file).name==file,'Weight filename refused')
                member=str(parent/target/file);actual=sha(z.read(member))
                require(actual==f['modelSha256'],'Native weight hash mismatch')
                weights.append({'target':target,'file':file,'sha256':actual})
            if key=='E05':
                result[target]={'scenarios':{s:{'metrics':v['metrics'],'capacity10':capacity(v['allScheduledCapacity']),
                    'pairedVsClean':paired(v['pairedMinusCleanGlobalBrier']),'compatibleCandidate':v['compatibleCandidate']} for s,v in t['scenarios'].items()}}
            else:
                reference='W1_RAW' if key=='E07' else 'STATIC'
                p=t['pairedBrierMinusUnweightedRaw'] if key=='E07' else t['pairedMinusStatic']
                c=capacity(t['capacity'])
                result[target]={'capacity10':c,'paired':paired(p),'subgroups':slices(t['errorSlices'],reference,list(c['models'])),
                    'calibrationSelected':{'W'+str(f['positiveWeight']):json.loads(z.read(str(parent/target/('weight-'+str(f['positiveWeight'])+'-calibration.json'))))['calibrationSelection']['selected'] for f in t['fits']} if key=='E07' else None}
        require(len(weights)==count and len({(v['target'],v['file']) for v in weights})==count,'Weight inventory mismatch')
        return {'runId':run,'artifactId':aid,'zipSha256':digest,'actualFitReceiptsVerified':count,'weights':weights,
            'cohortIdentitySha256':r.get('cohortIdentitySha256',r.get('developmentIdentitySha256')),'targets':result}
def run(directory,out):
    records={k:analyze(k,directory/(k+'.zip')) for k in PINS}
    require(records['E04']['cohortIdentitySha256'] and records['E04']['cohortIdentitySha256']==records['E05']['cohortIdentitySha256'],'E04/E05 same-roster identity not proven')
    report={'schema':'travnr-e09-pinned-artifact-diagnostics-v1','verifiedFitReceipts':sum(v['actualFitReceiptsVerified'] for v in records.values()),
        'newNativeFits':0,'studies':records,'sameE04E05CohortVerified':True,'independentHoldoutEvaluated':False,'customerReady':False,'promotionAllowed':False}
    out.write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    for key,r in records.items():
        for target,t in r['targets'].items():
            if key=='E05':
                for scenario,s in t['scenarios'].items():
                    print('E09_CAPACITY',key,target,scenario,json.dumps(s['capacity10'],allow_nan=False),flush=True)
                    print('E09_PAIRED',key,target,scenario,json.dumps(s['pairedVsClean'],allow_nan=False),flush=True)
            else:
                print('E09_CAPACITY',key,target,json.dumps(t['capacity10'],allow_nan=False),flush=True)
                print('E09_PAIRED',key,target,json.dumps(t['paired'],allow_nan=False),flush=True)
                print('E09_SUBGROUPS',key,target,json.dumps(t['subgroups'],allow_nan=False),flush=True)
    print('E09_COMPLETE',report['verifiedFitReceipts'],flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('directory',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.directory,a.out)
