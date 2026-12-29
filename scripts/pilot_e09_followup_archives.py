#!/usr/bin/env python3
"""E09 follow-up: independently check three completed exact archives and 32 weights.
Only aggregate reports/weight bytes, no loading models, fitting or source acquisition.
"""
import argparse,json,zipfile
from pathlib import Path,PurePosixPath
from pilot_e09_artifact_diagnostics import require,sha,read_report,capacity,paired,MONTHS,TARGETS
PINS={
 'E06':(52318362852,18061402008,'e77a5df7880552be9d9f98583b9d9f40a5a71f72164659221c3e267f2ed7f947',16,'travnr-pilot-e06-bounded-chronological-tuning-v1'),
 'E08':(52316733097,18059472925,'9440f9ed998eaa83a3f1eefce6b4f774f3768a91981040d87f463ead69031dae',8,'travnr-pilot-e08-full-year-coherent-v1'),
 'INTEGRATED_TAF':(52322741559,18064098427,'c3f89176dd7ee2d82ebd623e9d6fc6df1bb03c38863b0e8843822fd0423e5b7e',8,'travnr-pilot-e04-integrated-taf-increment-v1')}
def scope(r,count):
    require(r['status']=='MATCHED_HISTORICAL_RESEARCH' and r['sourceMonths']==MONTHS and r['actualModelFitCount']==count,'Root report census or roles mismatch')
    require(all(r[k] is False for k in ('protectedMonthsOpened','independentHoldoutEvaluated','developmentUsedForSelection','customerReady','promotionAllowed','historicalReceiverReceiptVerified')),'Scientific scope mismatch')
def verify_weight(z,parent,group,name,f):
    require(PurePosixPath(name).name==name and f['nativeReloadParity'] is True,'Weight name or replay receipt mismatch')
    member=str(parent/group/name);digest=sha(z.read(member))
    require(digest==f['modelSha256'],'Weight digest mismatch')
    return {'member':member,'sha256':digest}
def analyze(key,path):
    run,aid,digest,count,schema=PINS[key]
    require(path.stat().st_size<=30_000_000 and sha(path.read_bytes())==digest,'Pinned ZIP digest/size mismatch')
    with zipfile.ZipFile(path) as z:
        name,r=read_report(z,schema);parent=PurePosixPath(name).parent;scope(r,count)
        weights=[];results={}
        if key=='E08':
            require(set(r['fits'])=={'LightGBM','CatBoost'} and set(r['targetResults'])==set(TARGETS),'E08 inventory mismatch')
            for a,fs in r['fits'].items():
                require(len(fs)==4 and {f['target'] for f in fs}=={'cancellation','material_60','operated_60_conditional','joint_state'},'E08 head inventory mismatch')
                for f in fs:
                    require(f['algorithm']==a,'Algorithm mismatch')
                    weights.append(verify_weight(z,parent,a,f['target']+('.txt' if a=='LightGBM' else '.cbm'),f))
            require(r['conditionalFitExcludesCancelledAndUnknown'] is True and r['ensembleWeightsFixedBeforeDevelopment']==[.5,.5],'E08 composition mismatch')
            for a,v in r['nestedProbabilityViolations'].items():
                require(all(x[k]==0 for x in v.values() for k in ('CONDITIONAL','JOINT','COHERENT_MEAN')),'Coherence violation')
            for t,v in r['targetResults'].items():
                results[t]={'capacity10':capacity(v['allScheduledCapacity']),
                    'paired':{a:paired(p) for a,p in v['pairedMinusCalibratedDirectBrier'].items()}}
        else:
            require(set(r['targets'])==set(TARGETS),'Target inventory mismatch')
            for t,v in r['targets'].items():
                require(v['actualModelFitCount']==len(v['fits'])==count//2,'Per-target fit census mismatch')
                for f in v['fits']:
                    require(f['target']==t,'Target mismatch')
                    weights.append(verify_weight(z,parent,t,f['artifact'] if key=='E06' else f['variant']+'.txt',f))
                if key=='E06':
                    require(v['selection']['selectionUsedJanuaryOrDevelopment'] is False and v['selection']['selected']=='COMPACT','Selection receipt mismatch')
                    require(all(f['lastFitDate']<='2025-12-31' for f in v['fits']),'Fit role violation')
                    results[t]={'selection':v['selection'],'capacity10':capacity(v['capacity']),
                        'paired':paired({'COMPACT_MINUS_BASELINE':v['pairedSelectedMinusBaselineBrier']})}
                else:
                    require(r['previousTafRosterVerified'] is True,'TAF cohort mismatch')
                    results[t]={'capacity10':capacity(v['capacity']),
                        'paired':paired({'JOINT_TAF_MINUS_JOINT':v['pairedTafIncrementOverJoint']})}
        require(len(weights)==count and len({x['member'] for x in weights})==count,'Weight census mismatch')
        return {'runId':run,'artifactId':aid,'zipSha256':digest,'weights':weights,
          'verifiedFitReceipts':count,'cohortIdentitySha256':r['cohortIdentitySha256'],'targets':results}
def run(directory,out):
    records={k:analyze(k,directory/(k+'.zip')) for k in PINS}
    require(records['E06']['cohortIdentitySha256']==records['E08']['cohortIdentitySha256'],'Six-hub roster drift')
    report={'schema':'travnr-e09-followup-archive-audit-v1','studies':records,
        'verifiedFitReceipts':sum(x['verifiedFitReceipts'] for x in records.values()),'newFits':0,
        'sameE06E08Roster':True,'promotionAllowed':False,'customerReady':False}
    out.write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    for k,r in records.items():
        for t,v in r['targets'].items():
            print('E09_FOLLOWUP',k,t,json.dumps(v,allow_nan=False),flush=True)
    print('E09_FOLLOWUP_COMPLETE',report['verifiedFitReceipts'],flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('directory',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.directory,a.out)
