#!/usr/bin/env python3
"""Expand original/public IEM ASOS to six US BTS origins, independently audited.

Returns retrospectively observed pre-cutoff weather proxies, NOT certified
receiver-custody or verified live predictions. Original 3-airport study remains
unchanged; 60 bounded public IEM station/month original requests and SHA readback.
"""
import argparse,hashlib,json,math,time
from collections import Counter,defaultdict
from datetime import datetime,date,timedelta,timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request
from zoneinfo import ZoneInfo
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from metar_history_study import (
 WX,TREND_COLUMNS,parse_observations,select_observation,recent_trends)
from weather_archive_probe import retrieve
from compare_family_catboost import binary_labels,FIELDS,metrics,calibrate,paired_day_ci
from review_budget import evaluate_review_budget
HUBS={
 'STL':('MO_ASOS','America/Chicago'),
 'ORD':('IL_ASOS','America/Chicago'),
 'ATL':('GA_ASOS','America/New_York'),
 'DEN':('CO_ASOS','America/Denver'),
 'DFW':('TX_ASOS','America/Chicago'),
 'LAX':('CA_ASOS','America/Los_Angeles')}
MONTHS=('2025-01','2025-04','2025-07','2025-10',
        '2026-01','2026-02','2026-03','2026-04','2026-05','2026-06')
HORIZONS=(360,120)
# 5 original IEM observations + age, 8 existing trend statistics, 4
# source-only threshold/humidity interactions (UNKNOWN stays nan).
COLUMNS=tuple('wx_'+k for k in WX)+('wx_age_minutes',)+tuple(
 'trend_'+k for k in TREND_COLUMNS)+(
 'wx_temp_dew_spread','wx_gust_excess',
 'wx_visibility_under_1mi','wx_wind_at_least_25kt')
assert len(COLUMNS)==18
def need(cond,reason):
 if not cond:raise ValueError('PILOT_SIX_HUB_METAR_REFUSED: '+reason)
def source_local_to_utc(service_date,departure_hhmm,airport):
 need(airport in HUBS,'Only six approved original-source airports')
 try:
  local=datetime.strptime(service_date+' '+str(departure_hhmm).zfill(4),
    '%Y-%m-%d %H%M')
  zone=ZoneInfo(HUBS[airport][1])
  options={local.replace(tzinfo=zone,fold=x).astimezone(timezone.utc)
   for x in (0,1)}
  options={x for x in options
   if x.astimezone(zone).replace(tzinfo=None)==local}
  return next(iter(options)) if len(options)==1 else None
 except ValueError:return None
def original_station(month,airport):
 need(month in MONTHS and airport in HUBS,'Unknown original IEM station/month')
 start=date.fromisoformat(month+'-01')-timedelta(days=1)
 first=date.fromisoformat(month+'-01')
 end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=1)
 params=[('network',HUBS[airport][0]),('station',airport),
  *[('data',x) for x in WX],
  ('year1',start.year),('month1',start.month),('day1',start.day),
  ('year2',end.year),('month2',end.month),('day2',end.day),
  ('tz','Etc/UTC'),('format','onlycomma'),('latlon','no'),('elev','no'),
  ('missing','M'),('trace','T'),('direct','no'),
  ('report_type','3'),('report_type','4')]
 url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?'+urlencode(params)
 data=retrieve(Request(url,headers={
  'User-Agent':'Travnr pilot bounded six-hub retrospective public METAR study'}))
 idx,stats=parse_observations(data,airport)
 need(stats['timestamps']>0 and len(data)>100,'Empty original airport METAR source')
 return idx,{'airport':airport,'month':month,'network':HUBS[airport][0],
  'url':url,'sourceSha256':hashlib.sha256(data).hexdigest(),
  'originalBytes':len(data),**stats,
  'providerRetrospectiveArchiveOnly':True,
  'historicalReceiverTimeQualified':False}
def maybe(v):
 return float(v) if v is not None and math.isfinite(float(v)) else math.nan
def weather_features(index,scheduled,horizon):
 need(horizon in HORIZONS,'Only T6 and T2 weather proxies')
 if scheduled is None:return [math.nan]*len(COLUMNS),'INVALID_OR_AMBIGUOUS_LOCAL_SCHEDULE'
 obs,status=select_observation(index,scheduled,horizon)
 if obs is None:return [math.nan]*len(COLUMNS),status
 trends=recent_trends(index,scheduled,horizon)
 vals=[maybe(obs.get(k)) for k in WX]+[maybe(obs.get('age_minutes'))]
 vals += [maybe(trends.get(k)) if trends else math.nan for k in TREND_COLUMNS]
 def derived(k):
  x=obs.get(k)
  return float(x) if x is not None else None
 a,b=derived('tmpf'),derived('dwpf');w,g=derived('sknt'),derived('gust')
 vis=derived('vsby')
 vals += [
  a-b if a is not None and b is not None else math.nan,
  g-w if g is not None and w is not None else math.nan,
  float(vis<1) if vis is not None else math.nan,
  float(w>=25) if w is not None else math.nan]
 need(len(vals)==18,'Original weather representation columns')
 return vals,status
def cohort(root):
 manifest=json.loads((root/'manifest.json').read_text())
 need(manifest.get('status')=='SIX_HUB_ORIGINAL_BTS_SCHEDULE_OUTCOME_BLIND_RESEARCH_ONLY' and
  manifest.get('airports')==list(HUBS) and
  manifest.get('sourceMonths')==list(MONTHS) and
  manifest.get('codeSha')==__import__('os').environ.get('GITHUB_SHA') and
  manifest.get('noProtectedJulOct2026Dates') is True and
  manifest.get('customerReady') is False,
  'Original exact six-hub cohort + code SHA')
 file=root/'flights.csv'
 need(hashlib.sha256(file.read_bytes()).hexdigest()==
  manifest['originalFlightCohortSha256'],'Original BTS cohort fingerprint')
 d=pd.read_csv(file,dtype={k:str for k in ('split','date','identity',*FIELDS)},
   keep_default_na=False)
 need(list(d.columns)==['split','date','identity',*FIELDS,
  'cancellation','material_60','localMinute'],
  'Original cohort contains unknown/leaky predictor')
 need(len(d)==sum(manifest['parts'].values()) and
  len(d)>1000 and d.identity.str.fullmatch('[a-f0-9]{64}').all() and
  not d.identity.duplicated().any(),'Duplicate/missing actual flight source')
 need(d.origin.isin(HUBS).all(),'Other airport not approved original source')
 roles={m:('train' if m.startswith('2025') else
  'calibration' if m<='2026-03' else 'comparison') for m in MONTHS}
 need(d.date.str[:7].map(roles).eq(d.split).all(),
  'Train/calibration/comparison time partition leakage')
 need(d.localMinute.between(0,1439).all() and
  d['cancellation'].astype(str).isin(['','0','1']).all() and
  d['material_60'].astype(str).isin(['','0','1']).all(),
  'Invalid local schedule minute or binary outcome label')
 for k in ('cancellation','material_60'):
  d[k]=pd.to_numeric(d[k],errors='coerce')
 for airport,count in manifest['airportTotals'].items():
  need(int(d.origin.eq(airport).sum())==count,'Airport census mismatch')
 return d,manifest
def destination_weather(indexes, service_month, dest, scheduled_departure, horizon):
 # Destination observations are selected at the ORIGIN departure cutoff,
 # never at actual or scheduled destination arrival. Unsupported airports
 # remain unknown and the same 60 original station-months are reused.
 idx=indexes.get((service_month,dest))
 if idx is None:
  return [math.nan]*len(COLUMNS),'DESTINATION_SOURCE_UNAVAILABLE'
 return weather_features(idx,scheduled_departure,horizon)

def audit_source(df,manifest,out,*,include_destination=False):
 need(not out.exists(),'Original feature output must be fresh')
 out.mkdir()
 indexes={};receipts=[]
 for mo in MONTHS:
  for airport in HUBS:
   indexes[mo,airport],record=original_station(mo,airport)
   receipts.append(record)
  print('SIX_HUB_ORIGINAL_WEATHER_ARCHIVE_MONTH',mo,flush=True)
 values={h:np.full((len(df),len(COLUMNS)),np.nan,dtype=np.float32)
  for h in HORIZONS}
 destination=np.full((len(df),len(COLUMNS)),np.nan,dtype=np.float32) if include_destination else None
 destination_counts={k:Counter() for k in manifest['parts']}
 cover={str(h):{'roles':{k:Counter() for k in manifest['parts']},
  'airports':{k:Counter() for k in HUBS}} for h in HORIZONS}
 for i,row in enumerate(df.itertuples(index=False)):
  minute=int(row.localMinute)
  schedule=source_local_to_utc(row.date,f'{minute//60:02d}{minute%60:02d}',row.origin)
  idx=indexes[row.date[:7],row.origin]
  if include_destination:
   dv,ds=destination_weather(indexes,row.date[:7],row.dest,schedule,120)
   destination[i,:]=dv
   destination_counts[row.split][ds]+=1
  for h in HORIZONS:
   v,status=weather_features(idx,schedule,h)
   values[h][i,:]=v
   cover[str(h)]['roles'][row.split][status]+=1
   cover[str(h)]['airports'][row.origin][status]+=1
 npz=out/'source-weather-private.npz'
 np.savez_compressed(npz,**{str(k):v for k,v in values.items()})
 data_sha=hashlib.sha256(npz.read_bytes()).hexdigest()
 safe_counts={h:{field:{k:dict(v) for k,v in group.items()}
   for field,group in x.items()} for h,x in cover.items()}
 for h in HORIZONS:
  for airport in HUBS:
   need(sum(safe_counts[str(h)]['airports'][airport].values())==
    manifest['airportTotals'][airport],'Actual weather source airport matches every original flight')
  for role in manifest['parts']:
   need(sum(safe_counts[str(h)]['roles'][role].values())==
    manifest['parts'][role],'Actual weather source matches every original train/validation/comparison flight')
 source_audit={'schema':'travnr-pilot-six-hub-iem-metar-original-source-audit-v1',
  'sourceShaOfJoinedOriginalBts':manifest['originalFlightCohortSha256'],
  'codeSha':manifest['codeSha'],
  'airports':list(HUBS),'sourceMonths':list(MONTHS),'sourceRecords':receipts,
  'originalObservedAirportMonths':len(receipts),
  'knownBtsFlightPopulation':len(df),
  'sourceFeatures':list(COLUMNS),'sourceFeatureCount':len(COLUMNS),
  'horizonsMinutes':list(HORIZONS),
  'coverage':safe_counts,
  'privateInRunnerWeatherVectorsSha256':data_sha,
  'weatherObservationBufferMinutes':30,'maximumAgeHours':3,
  'realOriginalProviderObservedIssuedTimeReceiptVerified':False,
  'actualAirlineOriginalScheduleVersionVerified':False,
  '2026JulOctProtectedHoldoutRead':False,
  'noOutputFlightIdentitiesOrRawWeatherRecords':True,
  'modelTrainedAtAuditStage':False,
  'customerReady':False}
 if include_destination:
  dp=out/'destination-weather-private.npz'
  np.savez_compressed(dp,**{'120':destination})
  need(all(sum(destination_counts[k].values())==n for k,n in manifest['parts'].items()),'Destination coverage denominator drift')
  source_audit['destinationT2']={'columns':['dest_'+k for k in COLUMNS],
   'privateVectorSha256':hashlib.sha256(dp.read_bytes()).hexdigest(),
   'coverageByOriginalRole':{k:dict(v) for k,v in destination_counts.items()},
   'sameOriginalStationMonthSources':True,'cutoffRelativeToOriginScheduledDeparture':True,
   'additionalSourceRequests':0}
 (out/'source-feature-audit.json').write_text(json.dumps(
  source_audit,indent=2,sort_keys=True,allow_nan=False)+'\n')
 print('PILOT_SIX_HUB_ORIGINAL_METAR_SAME_FLIGHT_SOURCE_COVERAGE_PASS',
  json.dumps({'sourceRecords':len(receipts),'flights':len(df),
    'byHorizon':{k:dict(v['roles']['comparison']) for k,v in cover.items()},
    'customerReady':False}),flush=True)
 return source_audit
def fit_models(df,manifest,weather_dir,out):
 audit=json.loads((weather_dir/'source-feature-audit.json').read_text())
 npz=weather_dir/'source-weather-private.npz'
 need(audit['sourceShaOfJoinedOriginalBts']==manifest['originalFlightCohortSha256']
  and audit['codeSha']==manifest['codeSha'] and
  audit['airports']==list(HUBS) and
  audit['sourceFeatureCount']==len(COLUMNS) and
  audit['originalObservedAirportMonths']==60 and
  audit['modelTrainedAtAuditStage'] is False and
  audit['customerReady'] is False and
  hashlib.sha256(npz.read_bytes()).hexdigest()==audit['privateInRunnerWeatherVectorsSha256'],
  'Original before-fit source QA must pass and match stored private vectors')
 matrices=np.load(npz)
 report={'schema':'travnr-pilot-six-hub-actual-metar-2h-6h-matched-model-v1',
  'status':'ORIGINAL_PUBLIC_BTS_AND_RETROSPECTIVE_OBSERVED_METAR_ONLY',
  'sourceAudit':audit,'cohort':manifest,'heads':{},'actualFits':0,
  'currentLiveWeatherReceiverOrBtsScheduleVersionVerified':False,
  'actualFutureFlightDataProtectionVerified':False,
  'protected2026JulOctOutcomesRead':False,'customerReady':False,
  'paidProviderOrExtraDatabaseUsed':False,'modelWeightsUploaded':False}
 categories=list(FIELDS)
 base=df[categories].copy()
 masks={s:df.split.eq(s) for s in ('train','calibration','comparison')}
 for head in ('cancellation','material_60'):
  known={s:(mask&df[head].notna()) for s,mask in masks.items()}
  y={s:binary_labels(df.loc[v,head].to_numpy()) for s,v in known.items()}
  need(all(len(x)>100 and set(np.unique(x))=={0,1} for x in y.values()),
   'Actual same-flight target train/calibration/comparison population')
  dates=df.loc[known['comparison'],'date'].to_numpy()
  ids=df.loc[known['comparison'],'identity'].to_numpy()
  order=np.lexsort((ids,dates))
  head_out={}
  static_model=CatBoostClassifier(iterations=200,depth=5,learning_rate=.045,
   l2_leaf_reg=8,random_seed=20261221,thread_count=2,
   verbose=False,allow_writing_files=False)
  beg=time.perf_counter()
  static_model.fit(base.loc[known['train']],y['train'],cat_features=categories)
  static_seconds=time.perf_counter()-beg
  static_val=static_model.predict_proba(base.loc[known['calibration']])[:,1]
  static_raw=static_model.predict_proba(base.loc[known['comparison']])[:,1]
  static_test,static_shift=calibrate(static_val,y['calibration'],static_raw)
  report['actualFits']+=1
  for h in HORIZONS:
   original_weather=matrices[str(h)]
   need(original_weather.shape==(len(df),len(COLUMNS)) and
     np.isfinite(original_weather[~np.isnan(original_weather)]).all(),
     'Real weather matrices must be aligned with original scheduled flights')
   features=pd.concat([base.reset_index(drop=True),
    pd.DataFrame(original_weather,columns=COLUMNS)],axis=1)
   source_model=CatBoostClassifier(iterations=200,depth=5,learning_rate=.045,
    l2_leaf_reg=8,random_seed=20261221,thread_count=2,
    verbose=False,allow_writing_files=False)
   beg=time.perf_counter()
   source_model.fit(features.loc[known['train']],y['train'],
    cat_features=categories)
   source_seconds=time.perf_counter()-beg
   pc=source_model.predict_proba(features.loc[known['calibration']])[:,1]
   pr=source_model.predict_proba(features.loc[known['comparison']])[:,1]
   pred,shift=calibrate(pc,y['calibration'],pr)
   report['actualFits']+=1
   reviewer=evaluate_review_budget(dates[order],y['comparison'][order],
    {'static':static_test[order],'observedWeather':pred[order]})
   paired=paired_day_ci(dates,y['comparison'],static_test,pred)
   head_out[str(h)]={'sourceSameFlightKnownRows':{k:len(v) for k,v in y.items()},
    'sourceSameFlightEvents':{k:int(v.sum()) for k,v in y.items()},
    'scheduleOnly':{'inputColumns':len(categories),
     'calibrated':metrics(y['comparison'],static_test),
     'uncalibrated':metrics(y['comparison'],static_raw),
     'realFitSeconds':round(static_seconds,3)},
    'withArchiveMETAR':{'inputColumns':len(features.columns),
     'calibrated':metrics(y['comparison'],pred),
     'uncalibrated':metrics(y['comparison'],pr),
     'realFitSeconds':round(source_seconds,3),
     'archiveMissingWeatherCellsByRole':{s:int(np.isnan(
       original_weather[known[s].to_numpy()]).sum()) for s in masks}},
    'calibrationOnlyInterceptShift':{'static':static_shift,'withWeather':shift},
    'dailyReviewBudgetOnIdenticalKnownRows':reviewer,
    'pairedWeatherMinusStaticBrierByComparisonDate':paired,
    'individualWeatherReceiverTimestampFromHistoricalDateVerified':False,
    'evaluatedOnFutureUntouchedPeriod':False}
   print('PILOT_SIX_HUB_MATCHED_SOURCE_2H_6H_REAL_HEAD',
    json.dumps({'head':head,'horizonMinutes':h,'rows':len(y['comparison']),
     'staticAUC':head_out[str(h)]['scheduleOnly']['calibrated']['rocAuc'],
     'metarAUC':head_out[str(h)]['withArchiveMETAR']['calibrated']['rocAuc'],
     'staticBrier':head_out[str(h)]['scheduleOnly']['calibrated']['brier'],
     'metarBrier':head_out[str(h)]['withArchiveMETAR']['calibrated']['brier']}),flush=True)
  report['heads'][head]=head_out
 need(report['actualFits']==6,'Exactly two static + four weather conditional source fits')
 out.mkdir()
 (out/'report.json').write_text(json.dumps(
  report,indent=2,sort_keys=True,allow_nan=False)+'\n')
 lines=['# Authentic six-hub BTS × IEM observed METAR source-ablation experiment','',
 '**NOT customer-ready; original IEM historical observation time and BTS final published schedule are retrospective proxies; no receiver/as-of proof.**',
 '','Weather observations: six US airports, 10 months, two 2h/6h buffered cutoffs, 18 authentic weather-derived numeric fields. Six unique fitted models (two static baseline + four METAR source fits), eight horizon-head candidate comparisons.',
 '','| Target | Lead time | Known flights | Original weather availability | Static AUC | Weather AUC | Static Brier | Weather Brier |',
 '|---|---|---:|---|---:|---:|---:|---:|']
 for head,hs in report['heads'].items():
  for k,x in hs.items():
   caudit=audit['coverage'][k]['roles']['comparison']
   matched=caudit.get('MATCHED_ARCHIVE_OBSERVATION_PROXY',0)
   denom=sum(caudit.values())
   lines.append(f"| {head} | T−{int(k)//60}h | {x['sourceSameFlightKnownRows']['comparison']} | {matched}/{denom} | {x['scheduleOnly']['calibrated']['rocAuc']:.5f} | {x['withArchiveMETAR']['calibrated']['rocAuc']:.5f} | {x['scheduleOnly']['calibrated']['brier']:.6f} | {x['withArchiveMETAR']['calibrated']['brier']:.6f} |")
 lines+=['','Compare with uniform random and both observed-proxy variants at fixed 5%,10%,20% daily advisor capacity in JSON. April–June 2026 has been viewed in prior studies. Do not choose a live commercial model or claim the six-source historical observations were actually received in 2025/2026.']
 (out/'report.md').write_text('\n'.join(lines)+'\n')
 print('PILOT_SIX_HUB_18_REAL_ORIGINAL_WEATHER_FEATURES_6_CPU_MODEL_FITS',
  json.dumps({'fits':report['actualFits'],'headCount':len(report['heads']),
   'sourceMonths':60,'customerReady':False}),flush=True)
def main():
 p=argparse.ArgumentParser()
 p.add_argument('cohort',type=Path)
 p.add_argument('--source-dir',type=Path,required=True)
 p.add_argument('--audit-only',action='store_true')
 p.add_argument('--include-destination',action='store_true')
 p.add_argument('--fit-out',type=Path)
 a=p.parse_args()
 df,m=cohort(a.cohort)
 if a.audit_only:
  need(a.fit_out is None,'Do not fit models before feature QA')
  audit_source(df,m,a.source_dir,include_destination=a.include_destination)
 else:
  need(a.fit_out is not None and not a.include_destination,'Actual model output required; destination capture requires audit-only')
  fit_models(df,m,a.source_dir,a.fit_out)
if __name__=='__main__':main()
