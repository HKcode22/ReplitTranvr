#!/usr/bin/env python3
"""Re-evaluate original 2m CatBoost weights with calibration-only changes.
No retraining, no April 2024 or July-Oct 2026 labels, no deployment.
"""
import argparse,hashlib,json,os
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from compare_large_priority import rate_features,HEADS
from compare_family_catboost import FIELDS,metrics,calibrate,paired_day_ci
from priority_calibration import fit_slope,apply_slope
from early_calibration_selection import choose_early_calibration
PRIOR='15776940159adfbd49e8b3b8c7e70b18c58ec111'
MONTHS=['2024-01','2024-02','2024-03','2026-01','2026-02','2026-03','2026-04','2026-05','2026-06']
def require(ok,msg):
    if not ok:raise ValueError('LARGE_RECALIBRATION_REFUSED: '+msg)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser();p.add_argument('cohort',type=Path);p.add_argument('original',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir()
    src=json.loads((a.cohort/'manifest.json').read_text());old=json.loads((a.original/'report.json').read_text())
    require(src['status']=='FROZEN_LARGE_MODEL_CALIBRATION_ONLY' and src['months']==MONTHS and src['trainingOrHoldoutRowsExported'] is False and src['codeSha']==os.environ.get('GITHUB_SHA') and src['originalModelCodeSha']==PRIOR,'cohort provenance')
    require(old['source']['codeSha']==PRIOR and old['holdoutEvaluated'] is False and old['customerReady'] is False and old['promotionAllowed'] is False,'original model provenance')
    require([s['month'] for s in src['sources']]==MONTHS,'changed source month list')
    parts=[]
    for s in src['sources']:
        path=a.cohort/('bts_'+s['month'].replace('-','_')+'.csv')
        require(sha(path)==s['exportSha256'],'tampered export '+s['month'])
        x=pd.read_csv(path,dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
        require(list(x.columns)==['split','date','identity',*FIELDS,*HEADS] and len(x)==s['sampledRows'] and x.date.str.startswith(s['month']+'-').all() and x.split.eq(s['role']).all(),'schema or date/role mismatch')
        require(x.identity.str.fullmatch('[0-9a-f]{64}').all(),'invalid identity hash')
        for head in HEADS:
            require(x[head].astype(str).isin(['','0','1']).all(),'unknown label encoding '+head)
            x[head]=pd.to_numeric(x[head],errors='coerce')
        parts.append(x)
    df=pd.concat(parts,ignore_index=True)
    require(not df.identity.duplicated().any() and df.groupby('split').size().to_dict()==src['parts'],'duplicate flight identity or wrong parts')
    ref=df[df.split=='history']
    frame=df[df.split!='history'].reset_index(drop=True)
    report={'status':'FROZEN_2M_CATS_CALIBRATION_DIAGNOSTIC_NO_PROMOTION',
     'originalCodeSha':PRIOR,'diagnosticCodeSha':os.environ['GITHUB_SHA'],
     'source':src,'originalRunId':50572726947,'heads':{},'retrained':False,
     'trainingOutcomesRead':False,'futureHoldoutEvaluated':False,'customerReady':False,
     'promotionAllowed':False,'asOfQualified':False,
     'caveats':['2026 Jan-Mar event prevalence differs materially from Apr-Jun exposed development',
      '2026 Apr-Jun is already exposed, not an independent untouched evaluation',
      'Original BTS final schedule and historical reference have no original issue/receipt evidence',
      'Calibration changes cannot improve intrinsic model ranking'] }
    for head in HEADS:
        h,_=rate_features(ref,frame,head)
        masks={s:frame.split.eq(s)&frame[head].notna() for s in ['calibration','comparison']}
        caly=frame.loc[masks['calibration'],head].to_numpy(dtype=np.int8)
        devy=frame.loc[masks['comparison'],head].to_numpy(dtype=np.int8)
        prev=old['heads'][head]
        for scope,labels in [('calibration',caly),('comparison',devy)]:
            require(len(labels)==prev['knownRows'][scope] and int(labels.sum())==prev['events'][scope],
                head+' '+scope+' original source/label readback mismatch')
        dates=frame.loc[masks['comparison'],'date'].to_numpy()
        janfeb=masks['calibration'] & frame.date.le('2026-02-28')
        march=masks['calibration'] & frame.date.ge('2026-03-01')
        require(int(janfeb.sum())>=100 and int(march.sum())>=100,
          head+' missing chronological early calibration partitions')
        out={'calibrationRows':len(caly),'calibrationEvents':int(caly.sum()),
             'developmentRows':len(devy),'developmentEvents':int(devy.sum()),
             'calibrationPrevalence':float(caly.mean()),'developmentPrevalence':float(devy.mean()),'models':{},
             'trainConstant':prev['baselines']['train_constant']}
        for name,cols in [('static',list(FIELDS)),('frozen_history',list(h.columns))]:
            m=prev['variants'][name];path=a.original/(head+'-'+name+'.cbm')
            require(path.is_file() and not path.is_symlink() and sha(path)==m['modelSha256'],
                head+' '+name+' immutable CBM SHA mismatch')
            clf=CatBoostClassifier();clf.load_model(str(path))
            require(clf.feature_names_==cols and m['featureColumns']==cols,'feature schema drift')
            cal=clf.predict_proba(h.loc[masks['calibration'],cols])[:,1]
            dev=clf.predict_proba(h.loc[masks['comparison'],cols])[:,1]
            raw=metrics(devy,dev)
            intercept,shift=calibrate(cal,caly,dev)
            interceptMetrics=metrics(devy,intercept)
            require(abs(raw['brier']-m['raw']['brier'])<1e-8 and
                abs(interceptMetrics['brier']-m['calibrated']['brier'])<1e-8 and
                abs(shift-m['calibrationIntercept'])<1e-8,
                head+' '+name+' exact original raw/intercept model readback failed')
            pars=fit_slope(cal,caly);slope=apply_slope(dev,pars)
            sm=metrics(devy,slope)
            earlier=choose_early_calibration(
                clf.predict_proba(h.loc[janfeb,cols])[:,1],
                frame.loc[janfeb,head].to_numpy(dtype=np.int8),
                clf.predict_proba(h.loc[march,cols])[:,1],
                frame.loc[march,head].to_numpy(dtype=np.int8),
                dev)
            selected=metrics(devy,earlier.pop('aprilJuneSelectedScores'))
            selectedRaw=earlier.pop('aprilJuneRawScores')
            require(abs(metrics(devy,selectedRaw)['brier']-raw['brier'])<1e-8,
              head+' original raw prediction identity changed')
            out['models'][name]={'modelSha256':m['modelSha256'],'originalRaw':raw,
                'originalIntercept':interceptMetrics,'slopeAndIntercept':sm,'calibrator':pars,
                'slopeMinusOriginalBrier':sm['brier']-interceptMetrics['brier'],
                'janFebFitMarchSelectNoAprilJuneModelChoice':{
                  **earlier,'aprilJuneSelectedMetric':selected,
                  'aprilJuneSelectedMinusOriginalRawBrier':selected['brier']-raw['brier'],
                  'aprilJuneSelectedMinusJanMarInterceptBrier':selected['brier']-interceptMetrics['brier'],
                  'aprilJuneSelectedMinusTrainConstantBrier':selected['brier']-out['trainConstant']['brier']},
                'slopeMinusTrainingConstantBrier':sm['brier']-out['trainConstant']['brier'],
                'pairedSlopeMinusOriginalIntercept':paired_day_ci(dates,devy,intercept,slope),
                'noModelRefit':True,'developmentLabelsUsedToFitCalibrator':False}
        report['heads'][head]=out
        print('FROZEN_LARGE_RECALIBRATION',head,json.dumps(out),flush=True)
    (a.out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('LARGE_RECALIBRATION_COMPLETE_NO_PROMOTION',flush=True)
if __name__=='__main__':main()
