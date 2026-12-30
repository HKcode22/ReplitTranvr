#!/usr/bin/env python3
"""E07 retrospective calibration of two pinned E06 final compact weights.
Natural retained FAA notice support, not simulated outage or live feed health.
January-only calibration; no new base fits or development selection."""
import argparse,hashlib,json,zipfile
from pathlib import Path
import numpy as np,pandas as pd
from scipy.special import expit,logit
from lightgbm import Booster
from pilot_e05_full_year_faa_robustness import (source_month,source_vectors,verify,original_faa_index,
    FIELDS,FAA,NET_FAA,TARGETS,write,binary_labels,metrics,calibrate,paired_day_ci,evaluate_all_scheduled_review_budget)
from pilot_e08_coherent_rich import archive,receipt_map,compare_receipt
from pilot_e09_followup_archives import PINS
from pilot_e09_artifact_diagnostics import require,sha
from compare_family_catboost import probability_vector
from pilot_e07_calibrator_challenge import fit_january_calibrators,apply_calibrator,FAMILIES
from pilot_e07_january_subfold import january_chronological_diagnostic
MONTHS=('2026-01','2026-02','2026-03')
REGIMES=('NEITHER','ORIGIN_ONLY','PEER_ONLY','BOTH')
JANUARY_DATES=frozenset(f'2026-01-{day:02d}' for day in range(1,32))
MIN_CLASS=100
SHRINK=100

def regimes(f):
    require(list(f.columns)==list(FAA)+list(NET_FAA) and f.index.is_unique and not np.isinf(f.to_numpy(dtype=float)).any(),'Invalid FAA feature schema')
    a=f[list(FAA)].notna().any(axis=1).to_numpy();b=f[list(NET_FAA)[2:]].notna().any(axis=1).to_numpy()
    return np.asarray(REGIMES)[a.astype(int)+2*b.astype(int)]

def fit_maps(p,y,group,dates):
    p=probability_vector(p);y=binary_labels(y);g=np.asarray(group);d=np.asarray(dates,dtype=str)
    require(p.shape==y.shape==g.shape==d.shape and np.isin(g,REGIMES).all() and
        all(str(x) in JANUARY_DATES for x in d) and
        min(int(y.sum()),len(y)-int(y.sum()))>=MIN_CLASS,'Only supported known January calibration rows')
    _,global_shift=calibrate(p,y,p);maps={}
    for k in REGIMES:
        ix=g==k;n=int(ix.sum());events=int(y[ix].sum());support=min(events,n-events)
        eligible=support>=MIN_CLASS
        local=calibrate(p[ix],y[ix],p[ix])[1] if eligible else None
        w=support/(support+SHRINK) if eligible else 0.
        maps[k]={'rows':n,'events':events,'localShift':local,'weight':w,
            'appliedShift':global_shift+w*(local-global_shift) if eligible else global_shift,
            'status':'SHRUNK_LOCAL' if eligible else 'GLOBAL_FALLBACK'}
    return {'globalShift':global_shift,'groups':maps,'minimumEachClass':MIN_CLASS,'shrinkConstant':SHRINK,
        'developmentLabelsUsed':False,'sourceHealthVerified':False}

def apply_maps(p,group,m):
    p=probability_vector(p);g=np.asarray(group)
    require(g.shape==p.shape and np.isin(g,REGIMES).all() and set(m['groups'])==set(REGIMES),'Invalid regime application')
    shifts=np.array([m['groups'][k]['appliedShift'] for k in g])
    require(np.isfinite(shifts).all() and (np.abs(shifts)<=20).all(),'Invalid map')
    return expit(logit(np.clip(p,1e-6,1-1e-6))+shifts)

def run(path,out):
    out.mkdir();src=verify()
    with zipfile.ZipFile(path) as z:
        pin=PINS['E06'];parent,r=archive(z,path,pin)
        require(r['originalFaa']==src,'Pinned FAA source drift')
        original=json.loads(z.read(str(parent/'bts-receipts.json')))['records']
        expected=receipt_map(original,('month',),'csv_sha256')
        derived=receipt_map(original,('month',),'privateCohortSha256')
        require(len(expected)==len(derived)==15,'Original receipt census')
        idx,census=original_faa_index(pd.read_parquet(src['events']['path']),pd.read_parquet(src['plans']['path']))
        require(census==r['faaCensus'],'FAA census drift')
        ds=[];fs=[];receipts=[]
        for month in MONTHS:
            d,rec=source_month(month)
            compare_receipt(rec,('month',),'csv_sha256',expected)
            compare_receipt(rec,('month',),'privateCohortSha256',derived)
            f,states=source_vectors(d[['date','origin','localMinute']],idx,month)
            require(states==r['sourceStatusByMonth'][month],'Original source state drift')
            ds.append(d);fs.append(f);receipts.append(rec)
            print('E07_REGIME_MONTH',month,len(d),flush=True)
        d=pd.concat(ds,ignore_index=True);f=pd.concat(fs,ignore_index=True)
        require(d.identity.is_unique and d.date.str[:7].isin(MONTHS).all(),'Evaluation role or identity drift')
        ca=d.split.eq('calibration').to_numpy();dv=d.split.eq('development').to_numpy()
        require(np.all(ca|dv) and ca.any() and dv.any() and d.loc[ca,'date'].str[:7].eq('2026-01').all() and
            d.loc[dv,'date'].str[:7].isin(MONTHS[1:]).all(),'Time role mismatch')
        g=regimes(f);x=pd.concat([d[list(FIELDS)],f],axis=1);dev=d.loc[dv]
        for role,mask in [('calibration',ca),('development',dv)]:
            c={'scheduled':int(mask.sum()),'originKnown':int(f.loc[mask,list(FAA)].notna().any(axis=1).sum()),
                'peerKnown':int(f.loc[mask,list(NET_FAA)[2:]].notna().any(axis=1).sum())}
            require(c==r['sourceCoverage'][role],'Original coverage drift')
        results={}
        for t in TARGETS:
            old=r['targets'][t]
            require(old['selection']['selected']=='COMPACT' and old['selection']['selectionUsedJanuaryOrDevelopment'] is False,'Reference selection drift')
            fits=[v for v in old['fits'] if v['stage']=='FINAL' and v['config']=='COMPACT']
            require(len(fits)==1,'Reference fit missing')
            fit=fits[0];require(fit['nativeReloadParity'] is True and fit['features']==list(x.columns) and fit['lastFitDate']<='2025-12-31' and fit['artifact']=='FINAL_COMPACT.txt','Reference schema or role')
            data=z.read(str(parent/t/fit['artifact']));require(sha(data)==fit['modelSha256'],'Weight mismatch')
            xx=x.copy()
            for k in FIELDS:xx[k]=pd.Categorical(xx[k],categories=fit['trainCategories'][k])
            raw=Booster(model_str=data.decode('utf8')).predict(xx);known=d[t].notna().to_numpy()
            ck=ca&known;dk=dv&known;yc=binary_labels(d.loc[ck,t].to_numpy());yd=binary_labels(d.loc[dk,t].to_numpy());good=known[dv]
            ref,shift=calibrate(raw[ck],yc,raw[dv]);orig=old['finalMetrics']['COMPACT']
            require(len(dev)==old['scheduledDevelopmentRows'] and len(yd)==old['knownDevelopmentRows'] and abs(shift-orig['januaryIntercept'])<=1e-9,'Reference support/intercept mismatch')
            for k,p in [('raw',raw[dv]),('calibrated',ref)]:
                observed=metrics(yd,p[good]);require(all(abs(observed[j]-orig[k][j])<=1e-9 for j in ('brier','rocAuc','ece','logLoss','averagePrecision')),'Original metric replay mismatch')
            m=fit_maps(raw[ck],yc,g[ck],d.loc[ck,'date'].to_numpy());q=apply_maps(raw[dv],g[dv],m)
            require(abs(m['globalShift']-shift)<=1e-12,'Global reference drift')
            # Four new, prespecified JANUARY-ONLY calibration fits total:
            # Platt-logit and monotone beta per existing unchanged native head.
            # Feb/Mar exposed labels are diagnostic only; never select/publish.
            calibration_dates=d.loc[ck,'date'].to_numpy()
            calibrators=fit_january_calibrators(raw[ck],yc,calibration_dates)
            # Independent within-January chronological diagnostic: fit only
            # Jan 1–20, evaluate Jan 21–31, with no February/March outcomes.
            # Two extra optimizer fits per head; no live label-clock claim.
            subfold=january_chronological_diagnostic(raw[ck],yc,calibration_dates)
            pred={'GLOBAL':ref,'REGIME_SHRUNK':q}
            for family in FAMILIES:
                pred[family]=apply_calibrator(raw[dv],calibrators[family])
            slices={}
            for k in REGIMES:
                sel=g[dv]==k;mask=sel&good;y=dev.loc[mask,t].to_numpy(dtype=float);events=int(y.sum());n=len(y)
                slices[k]={'scheduled':int(sel.sum()),'known':n,'events':events,
                    'unknown':int(sel.sum())-n,'metrics':{key:metrics(binary_labels(y),v[mask]) for key,v in pred.items()}
                    if min(events,n-events)>=20 else None}
            results[t]={'modelSha256':fit['modelSha256'],'originalMetricsReproduced':True,'maps':m,
                'metrics':{k:metrics(yd,v[good]) for k,v in pred.items()},'sourceRegimeSlices':slices,
                'pairedRegimeMinusGlobal':paired_day_ci(dev.date.to_numpy()[good],yd,ref[good],q[good]),
                'calibrationFits':calibrators,'januarySubfold':subfold,
                'pairedNewCalibrationMinusGlobal':{
                    family:paired_day_ci(dev.date.to_numpy()[good],yd,ref[good],pred[family][good])
                    for family in FAMILIES},
                'capacity':evaluate_all_scheduled_review_budget(dev.date.to_numpy(),dev.identity.to_numpy(),
                    [None if pd.isna(v) else int(v) for v in dev[t]],pred)}
    subfold_fits=sum(t['januarySubfold']['newCalibrationOptimizerFits'] for t in results.values())
    report={'schema':'travnr-e07-faa-regime-calibration-v1','sourceMonths':list(MONTHS),
        'referenceArtifactId':pin[1],'referenceZipSha256':pin[2],'exactOriginalSourceAndDerivedCsvVerified':True,
        'developmentIdentitySha256':hashlib.sha256('\n'.join(dev.identity).encode()).hexdigest(),
        'historicalFullRosterHashIndependentlyRecomputed':False,'reusedModelWeights':2,'newBaseModelFits':0,
        'newJanuaryCalibrationFits':2*len(FAMILIES),
        'newJanuarySubfoldCalibrationFits':subfold_fits,
        'totalNewJanuaryCalibrationOptimizerFits':2*len(FAMILIES)+subfold_fits,
        'calibrationCandidateSelectionUsedDevelopment':False,
        'regimeDefinition':'RETAINED_NOTICE_FEATURE_SUPPORT_NOT_OPERATIONAL_SOURCE_HEALTH','protectedMonthsOpened':False,
        'developmentUsedForSelection':False,'independentHoldoutEvaluated':False,'customerReady':False,'promotionAllowed':False,'targets':results}
    write(out/'source-receipts.json',{'records':receipts});write(out/'report.json',report)
    print('E07_JANUARY_SUBFOLD_SUPPORT',json.dumps({
        t:{k:a['januarySubfold'][k] for k in ('status','trainRows','trainEvents',
             'validationRows','validationEvents','validationDayCount','holdReasons',
             'newCalibrationOptimizerFits')}
        for t,a in results.items()},allow_nan=False),flush=True)
    print('E07_REGIME_COMPLETE',json.dumps({t:{'metrics':{k:{m:v[m] for m in ('brier','rocAuc','ece')} for k,v in a['metrics'].items()},'paired':a['pairedRegimeMinusGlobal'],'maps':a['maps']} for t,a in results.items()},allow_nan=False),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.archive,a.out)
