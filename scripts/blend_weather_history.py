#!/usr/bin/env python3
"""No-refit, previously trained CatBoost weather/history blend.
Select fixed grid + slope calibrator on Jan-Feb ONLY; check March, evaluate Apr-Jun.
Archived IEM observation times do NOT prove real issued weather receipts.
"""
import argparse,hashlib,json,os,time
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from calibration_blend import blend,choose_blend_on_calibration
from compare_family_catboost import FIELDS,metrics,paired_day_ci
from compare_history_weather import read_reference,historical_features
from metar_history_study import SEASONAL_MONTHS,NETWORKS,WX,fetch,select_observation,local_schedule_utc
from priority_calibration import fit_slope,apply_slope
from review_budget import evaluate_review_budget

ORIGINAL='13c507a29cf771599fbbacbf8669e294dec56df4'
NAMES=('weather','history_weather')
def require(ok,why):
    if not ok:raise ValueError('FROZEN_WEATHER_BLEND_REFUSED: '+why)
def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''):h.update(chunk)
    return h.hexdigest()
def source_proof(old,cohort,reference):
    require(old.get('codeSha')==ORIGINAL and old.get('status')=='HISTORICAL_FACTORIAL_RESEARCH_ONLY' and
      all(old.get(k) is False for k in ['holdoutEvaluated','customerReady','promotionAllowed','asOfQualified']),
      'prior model authority')
    require(cohort.get('status')=='RETROSPECTIVE_WEATHER_STUDY_ONLY' and
      cohort.get('variant')=='seasonal_trends' and cohort.get('months')==SEASONAL_MONTHS and
      cohort.get('codeSha')==os.environ.get('GITHUB_SHA') and
      cohort.get('holdoutExported') is False and cohort.get('receiptVerified') is False,
      'new cohort authority')
    require(reference.get('codeSha')==os.environ.get('GITHUB_SHA') and
      reference.get('months')==['2024-01','2024-02','2024-03'] and
      reference.get('referenceOnly') is True and reference.get('holdoutExported') is False,
      'earlier reference-only authority')
    def equal_sources(a,b,keys,size):
        return len(a)==len(b)==size and all(
          all(s.get(k)==t.get(k) for k in keys) for s,t in zip(a,b))
    require(equal_sources(old['cohort']['sources'],cohort['sources'],
      ['month','sha256','rawRows','sampledRows','airportRows'],10),
      'BTS cohort source/members changed')
    require(equal_sources(old['reference']['sources'],reference['sources'],
      ['month','sourceSha256','rawRows','rows'],3),
      'historical source/members changed')
def main():
    p=argparse.ArgumentParser()
    for key in ('cohort','reference','frozen','output'):p.add_argument(key,type=Path)
    a=p.parse_args()
    a.output.mkdir()
    started=time.perf_counter()
    old=json.loads((a.frozen/'report.json').read_text())
    ref,ref_manifest=read_reference(a.reference)
    manifest=json.loads((a.cohort/'manifest.json').read_text())
    source_proof(old,manifest,ref_manifest)
    df=pd.read_csv(a.cohort/'flights.csv',
      dtype={k:str for k in ['split','date','identity',*FIELDS]},keep_default_na=False)
    require(list(df.columns)==['split','date','identity',*FIELDS,'cancellation','material_60','localMinute'],
      'unexpected schedule feature or outcome')
    require(not df.identity.duplicated().any() and df.identity.str.fullmatch('[0-9a-f]{64}').all() and
      df.groupby('split').size().to_dict()==manifest['parts'] and df.origin.isin(NETWORKS).all(),
      'duplicate IDs or mismatched schedule counts')
    roles={mo:('train' if mo.startswith('2025') else 'calibration' if mo<='2026-03' else 'comparison')
      for mo in SEASONAL_MONTHS}
    require(df.date.str.slice(0,7).map(roles).eq(df.split).all() and
      df.localMinute.between(0,1439).all() and
      df.material_60.astype(str).isin(['','0','1']).all(),'wrong date/label semantics')
    df.material_60=pd.to_numeric(df.material_60,errors='coerce')
    historical,_=historical_features(ref,df)
    del ref
    prior={(p['month'],p['station']):p for p in old.get('weatherSources',[])}
    require(len(prior)==len(SEASONAL_MONTHS)*len(NETWORKS),'prior weather source count')
    observed={}
    for mo in SEASONAL_MONTHS:
        for airport in NETWORKS:
            index,src=fetch(airport,mo);previous=prior.get((mo,airport))
            require(previous and src['sha256']==previous['sha256'] and
              src['bytes']==previous['bytes'],'weather archive changed, refuse evaluation')
            observed[mo,airport]=index
    values=[]
    for row in df.itertuples(index=False):
        hhmm=f'{row.localMinute//60:02d}{row.localMinute%60:02d}'
        issued=local_schedule_utc(row.date,hhmm,row.origin)
        v,_=select_observation(observed[row.date[:7],row.origin],issued) if issued else (None,'INVALID_CLOCK')
        values.append([v.get(k) if v else None for k in [*WX,'age_minutes']])
    static=df[list(FIELDS)].copy();static['scheduled_local_minute']=df.localMinute
    weather=pd.DataFrame(values,columns=['wx_'+k for k in [*WX,'age_minutes']],dtype=float)
    frame=pd.concat([static,historical,weather],axis=1)
    columns={'weather':list(static.columns)+list(weather.columns),
      'history_weather':list(frame.columns)}
    cal=df.split.eq('calibration') & df.date.str[:7].isin(['2026-01','2026-02']) & df.material_60.notna()
    march=df.split.eq('calibration') & df.date.str[:7].eq('2026-03') & df.material_60.notna()
    dev=df.split.eq('comparison') & df.material_60.notna()
    masks={'early':cal,'march':march,'development':dev}
    labels={k:df.loc[m,'material_60'].to_numpy(dtype=np.int8) for k,m in masks.items()}
    require(all(len(y)>=100 and 20<=y.sum()<=len(y)-20 for y in labels.values()),
      'insufficient split class support')
    require(len(labels['early'])+len(labels['march'])==old['knownRows']['calibration'] and
      len(labels['development'])==old['knownRows']['comparison'] and
      labels['early'].sum()+labels['march'].sum()==old['events']['calibration'] and
      labels['development'].sum()==old['events']['comparison'],'original label counts differ')
    raw={};fingerprints={}
    for name in NAMES:
        info=old['models'][name];path=a.frozen/(name+'.cbm')
        require(path.is_file() and not path.is_symlink() and
          digest(path)==info['modelSha256'] and info['columns']==columns[name],
          'missing original model file/feature identity '+name)
        cb=CatBoostClassifier();cb.load_model(str(path))
        require(cb.feature_names_==columns[name],name+' CatBoost feature order')
        raw[name]={k:cb.predict_proba(frame.loc[mask,columns[name]])[:,1] for k,mask in masks.items()}
        check=metrics(labels['development'],raw[name]['development'])
        require(all(abs(check[k]-info['raw'][k])<2e-8 for k in ['brier','rocAuc','averagePrecision']),
          name+' model/raw source parity')
        fingerprints[name]=info['modelSha256']
    choice=choose_blend_on_calibration(raw['weather']['early'],raw['history_weather']['early'],labels['early'])
    weight=choice['blendWeightOnCombined']
    raw['selected_blend']={k:blend(raw['weather'][k],raw['history_weather'][k],weight) for k in masks}
    calibrated_params={k:fit_slope(v['early'],labels['early']) for k,v in raw.items()}
    probs={k:{part:apply_slope(arr,calibrated_params[k]) for part,arr in chunks.items()}
      for k,chunks in raw.items()}
    scores={part:{k:metrics(labels[part],x[part]) for k,x in probs.items()}
      for part in ['march','development']}
    dates=df.loc[dev,'date'].to_numpy();ids=df.loc[dev,'identity'].to_numpy()
    order=np.lexsort((ids,dates))
    review=evaluate_review_budget(dates[order],labels['development'][order],
      {k:v['development'][order] for k,v in probs.items()})
    month={}
    for mo in ['2026-04','2026-05','2026-06']:
        m=df.loc[dev,'date'].str[:7].to_numpy()==mo
        require(m.sum()>=100,'missing development month')
        month[mo]={k:metrics(labels['development'][m],v['development'][m])
          for k,v in probs.items()}
    by_airport={}
    for airport in NETWORKS:
        m=df.loc[dev,'origin'].to_numpy()==airport
        require(m.sum()>=100,'unrepresented airport')
        by_airport[airport]={k:metrics(labels['development'][m],v['development'][m])
          for k,v in probs.items()}
    paired=paired_day_ci(dates,labels['development'],probs['weather']['development'],
      probs['selected_blend']['development'])
    report={'status':'FROZEN_WEATHER_HISTORY_BLEND_DEVELOPMENT_NO_RELEASE',
      'sourceCodeSha':ORIGINAL,'currentCodeSha':os.environ.get('GITHUB_SHA'),
      'originalTrainingRun':50575579019,'originalBtsSourceVerified':True,
      'originalWeatherBytesVerified':True,'originalFittedWeightsSha256':fingerprints,
      'selectedWeightCalibrationOnly':choice,'calibratorJanuaryFebruaryOnly':calibrated_params,
      'split':{k:{'rows':len(v),'events':int(v.sum())} for k,v in labels.items()},
      'marchGuard':scores['march'],'exposedDevelopment':scores['development'],
      'byDevelopmentMonth':month,'byOrigin':by_airport,
      'pairedBlendMinusWeather':paired,'reviewBudget':review,
      'runtimeSeconds':time.perf_counter()-started,
      'retrained':False,'holdoutEvaluated':False,'customerReady':False,
      'automaticPromotion':False,'providerSourceReceiptsQualified':False,
      'limitations':['IEM archived weather is not issue-time receipt evidence',
       'Three airports, already-exposed retrospective development',
       'No waiver, itinerary, licensed fare availability or customer workflow outcomes',
       'Calibration-only blending cannot improve absent source information']}
    (a.output/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('FROZEN_WEATHER_HISTORY_BLEND_COMPLETE_NO_RELEASE',json.dumps({
      'weight':choice,'march':scores['march'],'development':scores['development'],
      'paired':paired,'review10':review['rates'].get('0.1'),
      'customerReady':False}),flush=True)
if __name__=='__main__':main()
