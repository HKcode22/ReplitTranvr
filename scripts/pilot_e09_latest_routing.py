#!/usr/bin/env python3
"""E09 archive readback and E03 post-hoc geographic routing diagnostic.
No model fits or calibrator refits. Never deserialize the MLP pickle.
Reconstruct only two previously exposed development months, compare saved
model predictions to original aggregate metrics, then test fixed origin routing.
This hypothesis was motivated by exposed results, not independent validation.
"""
import argparse,json,tempfile,zipfile
from pathlib import Path,PurePosixPath
import numpy as np,pandas as pd
from lightgbm import Booster
from scipy.special import expit,logit
from pilot_e09_artifact_diagnostics import require,sha,read_report,capacity,paired,MONTHS,TARGETS
from pilot_e09_followup_archives import verify_weight
from pilot_review_displacement import paired_review_displacement
from pilot_e03_airport_transfer import HUBS,HELD,select_month,FIELDS,build_month,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget,error_slices,write
PINS={
 'E10':(52421951935,18103464955,'123c2507ba072889db03851ef26205d6de14bcf479813313bb8ec29e297db748',4,'travnr-e10-bounded-cpu-mlp-v1'),
 'BANK':(52431616105,18107553301,'0c52c380c8ffb0cbe20defabebad0630e9094c6d23ff0b872df639817851c74e',8,'travnr-e04-sampled-schedule-bank-v1'),
 'TRANSFER':(52432693903,18108517669,'cc5300917b4ae54b4ed082299aef165f340c94374a689ea2efe0df4e3b226a13',4,'travnr-e03-equal-size-airport-transfer-v1')}
def audit(key,path):
    run,aid,digest,n,schema=PINS[key]
    require(path.stat().st_size<=30_000_000 and sha(path.read_bytes())==digest,'Pinned archive mismatch')
    with zipfile.ZipFile(path) as z:
        name,r=read_report(z,schema);parent=PurePosixPath(name).parent
        require(r['sourceMonths']==MONTHS and r['status']=='MATCHED_HISTORICAL_RESEARCH' and r['actualModelFitCount']==n,'Receipt census/role mismatch')
        require(all(r[k] is False for k in ('protectedMonthsOpened','independentHoldoutEvaluated','developmentUsedForSelection','customerReady','promotionAllowed')),'Research boundary mismatch')
        require(set(r['targets'])==set(TARGETS),'Target mismatch')
        weights=[];results={}
        for t,v in r['targets'].items():
            require(v['target']==t and len(v['fits'])==v['actualModelFitCount']==n//2,'Fit inventory mismatch')
            names=set()
            for f in v['fits']:
                require(f['target']==t,'Fit target mismatch')
                filename=f['artifact'];names.add(filename)
                weights.append(verify_weight(z,parent,t,filename,f))
            expected={'COMPACT_LGBM.txt','CPU_MLP.joblib'} if key=='E10' else {'STATIC.txt','STATIC_BANK.txt','FAA.txt','FAA_BANK.txt'} if key=='BANK' else {'SIX_HUB.txt','BROAD.txt'}
            require(names==expected,'Unexpected model files')
            if key=='E10':
                results[t]={'capacity':capacity(v['capacity']),'paired':paired({'MLP_MINUS_TREE':v['pairedMlpMinusLgbm']})}
            elif key=='BANK':
                results[t]={'capacity':capacity(v['capacity']),'paired':paired(v['pairedBankIncrement'])}
            else:
                results[t]={g:{'capacity':capacity(a['capacity']),'paired':paired({'BROAD_MINUS_HUB':a['pairedBroadMinusSixHub']})} for g,a in v['groups'].items()}
        require(len(weights)==n and len({v['member'] for v in weights})==n,'Unique weight inventory')
        return {'runId':run,'artifactId':aid,'zipSha256':digest,'weightReceipts':weights,'verifiedFitReceipts':n,'targets':results}
def route(origins,a,b):
    a=np.asarray(a,dtype=float);b=np.asarray(b,dtype=float);origins=np.asarray(origins)
    require(a.ndim==1 and a.shape==b.shape==origins.shape and np.isin(origins,HUBS+HELD).all(),'Outside fixed research routing scope')
    require(np.isfinite(a).all() and np.isfinite(b).all() and ((a>=0)&(a<=1)&(b>=0)&(b<=1)).all(),'Invalid probability')
    return np.where(np.isin(origins,HUBS),a,b)
def reconstruct(z,parent,r,out):
    src=json.loads(z.read(str(parent/'source-receipts.json')))['records']
    expected={v['month']:v['csv_sha256'] for v in src}
    require(len(src)==len(expected)==15,'Original source inventory mismatch')
    parts={'DEV_HUB':[],'DEV_HELD':[]};receipts=[]
    with tempfile.TemporaryDirectory(prefix='e03-replay-') as tmp:
        local=Path(tmp)
        for m in ('2026-02','2026-03'):
            rec=build_month(m,out,local)
            require(rec['csv_sha256']==expected[m],'Original source bytes changed')
            receipts.append(rec)
            for k,v in select_month(pd.read_parquet(local/(m+'.parquet')),m).items():parts[k].append(v)
    dev=pd.concat(parts['DEV_HUB']+parts['DEV_HELD'],ignore_index=True)
    require(len(dev)==32000 and dev.identity.is_unique and sha('\n'.join(dev.identity).encode())==r['developmentIdentitySha256'],'Development roster drift')
    write(out/'replay-source-receipts.json',{'records':receipts})
    return dev
def replay_transfer(path,out):
    # audit() must have succeeded; independently recheck ZIP digest before loading native tree text.
    require(sha(path.read_bytes())==PINS['TRANSFER'][2],'Transfer ZIP changed')
    with zipfile.ZipFile(path) as z:
        name,r=read_report(z,PINS['TRANSFER'][4]);parent=PurePosixPath(name).parent
        require(r['heldOriginsExcludedFromFitAndCalibration'] is True and r['heldOrigins']==list(HELD) and r['hubOrigins']==list(HUBS),'Scope mismatch')
        dev=reconstruct(z,parent,r,out);results={}
        for t,v in r['targets'].items():
            known=dev[t].notna().to_numpy();y=binary_labels(dev.loc[known,t].to_numpy());pred={}
            for f in v['fits']:
                name=f['variant'];require(name in ('SIX_HUB','BROAD') and f['features']==list(FIELDS),'Feature schema mismatch')
                member=str(parent/t/f['artifact']);data=z.read(member)
                require(sha(data)==f['modelSha256'],'Replay weight digest mismatch')
                x=dev[list(FIELDS)].copy()
                for k in FIELDS:x[k]=pd.Categorical(x[k],categories=f['trainCategories'][k])
                raw=Booster(model_str=data.decode('utf-8')).predict(x)
                shift=v['groups']['ALL']['metrics'][name]['januaryIntercept']
                require(np.isfinite(shift) and abs(shift)<=20,'Invalid saved calibration')
                q=expit(logit(np.clip(raw,1e-6,1-1e-6))+shift)
                # Reproduce original aggregate loss and ranking before examining routing.
                for group,mask in [('ALL',known),('HUB',known&dev.origin.isin(HUBS).to_numpy()),('HELD_ORIGIN',known&dev.origin.isin(HELD).to_numpy())]:
                    actual=metrics(binary_labels(dev.loc[mask,t].to_numpy()),q[mask])
                    old=v['groups'][group]['metrics'][name]['calibrated']
                    require(all(abs(actual[k]-old[k])<=1e-9 for k in ('brier','rocAuc','ece')),'Original metric replay mismatch')
                pred[name]=q
            pred['ORIGIN_ROUTED']=route(dev.origin,pred['SIX_HUB'],pred['BROAD'])
            pred['FIXED_MEAN']=(pred['SIX_HUB']+pred['BROAD'])/2
            labels=[None if pd.isna(x) else int(x) for x in dev[t]]
            results[t]={'metrics':{k:metrics(y,p[known]) for k,p in pred.items()},
                'pairedVsSixHub':{k:paired_day_ci(dev.date.to_numpy()[known],y,pred['SIX_HUB'][known],p[known]) for k,p in pred.items() if k!='SIX_HUB'},
                'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),labels,pred),
                'errorSlices':error_slices(dev,t,pred),
                'pairedReviewDisplacement':{k:paired_review_displacement(dev.date.to_numpy(),dev.identity.to_numpy(),labels,
                    pred['SIX_HUB'],pred[k],{'origin':dev.origin.to_numpy(),'carrier':dev.carrier.to_numpy(),
                    'month':dev.date.str[:7].to_numpy()}) for k in ('BROAD','ORIGIN_ROUTED','FIXED_MEAN')}}
        return {'developmentIdentitySha256':r['developmentIdentitySha256'],'originalAggregateMetricsReproduced':True,
            'newFits':0,'calibratorRefits':0,'postHocExposedHypothesis':True,'independentHoldoutEvaluated':False,'promotionAllowed':False,'targets':results}
def run(directory,out):
    out.mkdir()
    records={k:audit(k,directory/(k+'.zip')) for k in PINS}
    report={'schema':'travnr-e09-latest-audit-v1','verifiedFitReceipts':sum(x['verifiedFitReceipts'] for x in records.values()),
        'newFits':0,'promotionAllowed':False,'customerReady':False,'studies':records}
    write(out/'audit.json',report)
    print('E09_LATEST_AUDIT_COMPLETE',report['verifiedFitReceipts'],flush=True)
    routing=replay_transfer(directory/'TRANSFER.zip',out);write(out/'routing.json',routing)
    print('E03_ROUTING_COMPLETE',json.dumps({k:{'metrics':{n:{m:v[m] for m in ('brier','rocAuc','ece')} for n,v in r['metrics'].items()},'paired':r['pairedVsSixHub'],'capacity10':capacity(r['capacity'])} for k,r in routing['targets'].items()},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('directory',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.directory,a.out)
