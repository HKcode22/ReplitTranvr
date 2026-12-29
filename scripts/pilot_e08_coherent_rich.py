#!/usr/bin/env python3
"""E08 coherent FAA+METAR research with exact archived FAA-only reference.
Fixed original 15-month roster and source-byte commitments. Eight new native
fits, no selection on exposed results and no real historical receipt claim.
"""
import argparse,hashlib,json,tempfile,time,zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path,PurePosixPath
import numpy as np,pandas as pd
from scipy.special import expit,logit
from lightgbm import Booster
from catboost import CatBoostClassifier
from pilot_e04_full_year_rich import (MONTHS,source_month,station_month,vectors,partition,verify,original_faa_index,
    HUBS,FIELDS,FAA,NET_FAA,COLUMNS,PEER_WX,DEST,TARGETS,write,binary_labels,metrics,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_e08_full_year_coherent import (ALGORITHMS,CONDITIONAL,JOINT,MODES,labels,probability_heads,fit_algorithm)
from pilot_joint_state_models import probability_matrix,apply_joint
from pilot_e09_artifact_diagnostics import PINS,read_report,require,sha
from pilot_e09_followup_archives import PINS as FOLLOW
from pilot_2025_calibration_study import error_slices

def archive(z,path,pin):
    require(path.stat().st_size<=30_000_000 and sha(path.read_bytes())==pin[2],'Pinned source archive mismatch')
    name,r=read_report(z,pin[4])
    require(r['sourceMonths']==list(MONTHS) and r['actualModelFitCount']==pin[3] and r['status']=='MATCHED_HISTORICAL_RESEARCH','Prior study scope')
    require(all(r[k] is False for k in ('protectedMonthsOpened','independentHoldoutEvaluated','customerReady','promotionAllowed','historicalReceiverReceiptVerified')),'Prior study boundary')
    return PurePosixPath(name).parent,r
def receipt_map(rows,keys,digest):
    result={}
    for r in rows:
        k=tuple(r[x] for x in keys);v=r[digest]
        require(k not in result and isinstance(v,str) and len(v)==64 and all(c in '0123456789abcdef' for c in v),'Duplicate or invalid source receipt')
        result[k]=v
    return result
def compare_receipt(r,keys,digest,expected):
    require(expected.get(tuple(r[x] for x in keys))==r[digest],'Original source bytes drift; no fit')
def add_mean(pred):
    pred['ALGORITHM_MEAN']={stage:{mode:{t:(pred['LightGBM'][stage][mode][t]+pred['CatBoost'][stage][mode][t])/2
        for t in TARGETS} for mode in MODES} for stage in ('RAW','CALIBRATED')}
    return pred
def check_coherence(pred):
    out={}
    for a,stages in pred.items():
        out[a]={s:{mode:int((p['material_60']+1e-12<p['cancellation']).sum()) for mode,p in modes.items()} for s,modes in stages.items()}
        require(all(v[mode]==0 for v in out[a].values() for mode in MODES[1:]),'Coherent probability violation')
    return out
def replay_faa(z,parent,r,x,d):
    m=partition(d);dev=d.loc[m['development']];good=dev[JOINT].notna().to_numpy()
    pred={}
    with tempfile.TemporaryDirectory(prefix='e08-rich-native-') as tmp:
        for a in ALGORITHMS:
            raw={};cal={}
            require(len(r['fits'][a])==4,'Archived fit census')
            for f in r['fits'][a]:
                t=f['target'];n=3 if t==JOINT else 2
                require(f['algorithm']==a and f['nativeReloadParity'] and f['features']==list(x.columns) and f['classOrder']==list(range(n)),'Archived model schema')
                filename=t+('.txt' if a=='LightGBM' else '.cbm')
                data=z.read(str(parent/a/filename));require(sha(data)==f['modelSha256'],'Archived model hash')
                xx=x.loc[m['development']].copy()
                if a=='LightGBM':
                    for k in FIELDS:xx[k]=pd.Categorical(xx[k],categories=f['trainCategories'][k])
                    p=Booster(model_str=data.decode('utf-8')).predict(xx)
                else:
                    pth=Path(tmp)/filename;pth.write_bytes(data);model=CatBoostClassifier();model.load_model(str(pth))
                    p=model.predict_proba(xx)
                    if n==2:p=p[:,1]
                if n==3:raw[t]=probability_matrix(p);cal[t]=apply_joint(p,f['calibration'])
                else:
                    require(np.isfinite(p).all() and ((p>=0)&(p<=1)).all(),'Archived probability')
                    shift=f['calibration']['januaryIntercept'];require(np.isfinite(shift) and abs(shift)<=20,'Archived intercept')
                    raw[t]=p;cal[t]=expit(logit(np.clip(p,1e-6,1-1e-6))+shift)
            pred[a]={s:probability_heads(p[TARGETS[0]],p[TARGETS[1]],p[CONDITIONAL],p[JOINT]) for s,p in [('RAW',raw),('CALIBRATED',cal)]}
    add_mean(pred);check_coherence(pred)
    for t in TARGETS:
        y=binary_labels(dev.loc[good,t].to_numpy())
        for a,stages in pred.items():
            for s,modes in stages.items():
                for mode,p in modes.items():
                    actual=metrics(y,p[t][good]);old=r['targetResults'][t]['metrics'][a+'_'+s+'_'+mode]
                    require(all(abs(actual[k]-old[k])<=1e-9 for k in ('brier','rocAuc','ece')),'Archived aggregate replay mismatch')
    return pred
def run(out,rich_zip,faa_zip):
    out.mkdir();start=time.perf_counter();source=verify()
    with zipfile.ZipFile(rich_zip) as rz,zipfile.ZipFile(faa_zip) as fz:
        rp,rr=archive(rz,rich_zip,PINS['E04']);fp,fr=archive(fz,faa_zip,FOLLOW['E08'])
        require(rr['cohortIdentitySha256']==fr['cohortIdentitySha256'] and rr['originalFaa']==fr['originalFaa']==source,'Prior source/roster commitments disagree')
        br=receipt_map(json.loads(rz.read(str(rp/'bts-receipts.json')))['records'],('month',),'csv_sha256')
        bf=receipt_map(json.loads(fz.read(str(fp/'bts-receipts.json')))['records'],('month',),'csv_sha256')
        wx=receipt_map(json.loads(rz.read(str(rp/'metar-receipts.json')))['records'],('month','airport'),'sourceSha256')
        require(br==bf and len(br)==15 and len(wx)==90,'Prior original receipt mismatch')
        idx,census=original_faa_index(pd.read_parquet(source['events']['path']),pd.read_parquet(source['plans']['path']))
        ds=[];fs=[];ws=[];bts=[];metar=[];states={}
        for month in MONTHS:
            d,rec=source_month(month);compare_receipt(rec,('month',),'csv_sha256',br);bts.append(rec);write(out/'bts-receipts.json',{'records':bts})
            weather={}
            for a in HUBS:
                weather[a],rec=station_month(month,a);compare_receipt(rec,('month','airport'),'sourceSha256',wx)
                metar.append(rec);write(out/'metar-receipts.json',{'records':metar})
            f,w,states[month]=vectors(d[['date','origin','dest','localMinute']],idx,weather,month)
            ds.append(d);fs.append(f);ws.append(w)
            print('E08_RICH_MONTH',month,len(d),flush=True)
        d=labels(pd.concat(ds,ignore_index=True));f=pd.concat(fs,ignore_index=True);w=pd.concat(ws,ignore_index=True);m=partition(d)
        identity=hashlib.sha256('\n'.join(d.identity).encode()).hexdigest();require(identity==rr['cohortIdentitySha256'],'Roster drift; no fit')
        counts={k:{'scheduled':int(v.sum()),'knownJoint':int((v&d[JOINT].notna().to_numpy()).sum()),
          'originFaaKnown':int(f.loc[v,list(FAA)].notna().any(axis=1).sum()),'peerFaaKnown':int(f.loc[v,list(NET_FAA)[2:]].notna().any(axis=1).sum()),
          'originMetarKnown':int(w.loc[v,list(COLUMNS)].notna().any(axis=1).sum()),'destMetarKnown':int(w.loc[v,list(DEST)].notna().any(axis=1).sum())} for k,v in m.items()}
        require({k:v['knownJoint'] for k,v in counts.items()}==fr['knownJointRowsByRole'],'Common label support changed')
        x=pd.concat([d[list(FIELDS)],f],axis=1);rich=pd.concat([x,w],axis=1)
        require(list(rich.columns)==list(FIELDS)+list(FAA)+list(NET_FAA)+list(COLUMNS)+list(PEER_WX)+list(DEST) and rich.index.equals(d.index),'Rich schema')
        report={'schema':'travnr-e08-coherent-rich-v1','status':'PREFIT','sourceMonths':list(MONTHS),
            'cohortIdentitySha256':identity,'exactOriginalBtsAndMetarBytesVerified':True,'originalFaa':source,'faaCensus':census,'coverage':counts,
            'historicalReceiverReceiptVerified':False,'historicalScheduleAsOfVerified':False,'protectedMonthsOpened':False,
            'independentHoldoutEvaluated':False,'developmentUsedForSelection':False,'customerReady':False,'promotionAllowed':False,'actualModelFitCount':0}
        write(out/'report.json',report)
        reference=replay_faa(fz,fp,fr,x,d)
        report['originalFaaAggregateMetricsReproduced']=True;write(out/'report.json',report)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={a:pool.submit(fit_algorithm,d,rich,a,out/a) for a in ALGORITHMS};res={a:j.result() for a,j in jobs.items()}
    pred=add_mean({a:v[1] for a,v in res.items()});violations=check_coherence(pred);dev=d.loc[m['development']];good=dev[JOINT].notna().to_numpy();results={}
    for t in TARGETS:
        y=binary_labels(dev.loc[good,t].to_numpy())
        candidates={prefix+'_'+a+'_'+mode:p[t] for prefix,models in [('FAA',reference),('FAA_METAR',pred)] for a,stages in models.items() for mode,p in stages['CALIBRATED'].items()}
        results[t]={'metrics':{k:metrics(y,p[good]) for k,p in candidates.items()},
            'pairedRichMinusFaa':{a+'_'+mode:paired_day_ci(dev.date.to_numpy()[good],y,reference[a]['CALIBRATED'][mode][t][good],pred[a]['CALIBRATED'][mode][t][good]) for a in pred for mode in MODES},
            'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),[None if pd.isna(v) else int(v) for v in dev[t]],candidates),
            'errorSlices':error_slices(dev,t,candidates)}
    report.update(status='MATCHED_HISTORICAL_RESEARCH',actualModelFitCount=sum(len(v[0]) for v in res.values()),fits={a:v[0] for a,v in res.items()},
        nestedProbabilityViolations=violations,targets=results,totalSeconds=time.perf_counter()-start)
    write(out/'report.json',report)
    print('E08_RICH_COMPLETE',json.dumps({'fits':report['actualModelFitCount'],'violations':violations,'targets':{t:{'metrics':{k:{m:v[m] for m in ('brier','rocAuc','ece')} for k,v in r['metrics'].items()},'paired':r['pairedRichMinusFaa']} for t,r in results.items()}},allow_nan=False),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);p.add_argument('rich_zip',type=Path);p.add_argument('faa_zip',type=Path);a=p.parse_args();run(a.out,a.rich_zip,a.faa_zip)
