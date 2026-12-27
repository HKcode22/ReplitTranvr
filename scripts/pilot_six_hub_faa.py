#!/usr/bin/env python3
"""Original repository FAA ATCSCC event+plan × six-airport BTS schedule research.

All FAA source clocks are original advisory SIGNATURE proxies only, *not
historical receiver receipt clocks*. Never reinterpret a missing archived FAA
event as no FAA regulation. Uses identical 2025 train/2026 calibrate and
exposed April-June comparison for paired pure BTS vs FAA candidates.
"""
import argparse,bisect,hashlib,json,math,time,os
from collections import Counter,defaultdict
from datetime import datetime,timedelta,timezone
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from pilot_six_hub_methistory import cohort,source_local_to_utc,HUBS,HORIZONS
from pilot_original_faa_census import EVENT_COLS,PLAN_COLS,TARGETS,dig,audit_frame
from compare_family_catboost import binary_labels,FIELDS,metrics,calibrate,paired_day_ci
from review_budget import evaluate_review_budget
# Exact observed-source numerical input columns: retained-advisory counts
# do NOT equate to absence/presence of restrictions for empty archives.
FEATURES=('faa_signed_all_events24','faa_signed_gs24','faa_signed_gdp24',
 'faa_signed_sch_arr24','faa_signed_weather_cause24','faa_signed_staff24',
 'faa_last_any_notice_age_hours','faa_active_valid_gs_proxy',
 'faa_active_valid_gdp_proxy','faa_latest_valid_avg_delay_minutes',
 'faa_latest_signed_plan_level','faa_latest_signed_plan_age_hours')
def need(c,s):
 if not c:raise ValueError('PILOT_SIX_HUB_FAA_REFUSED: '+s)
def epoch(dt):
 # Original FAA Parquet has legitimate missing validity endpoints. pandas
 # may represent them as NaTType (NOT a pd.Timestamp), so inspect
 # missingness before dereferencing tzinfo or manufacturing a clock.
 if dt is None or pd.isna(dt):return None
 if not isinstance(dt,(pd.Timestamp,datetime)):
  raise ValueError('FAA source clock must be an aware datetime, never a guessed epoch')
 if dt.tzinfo is None or dt.utcoffset() is None:
  raise ValueError('Source clock must be tz-aware')
 return float(dt.timestamp())
def original_faa_index(events,plans):
 ev,es=audit_frame(events,'events')
 pl,ps=audit_frame(plans,'plans')
 # Claims of FAA signed minute have NO unique advisory ID. Conflicting
 # same-airport/family/claimed-minute actions cannot be ordered by Parquet.
 ambiguous=set()
 for (apt,fam,sig),group in ev.groupby(['apt','fam','sig'],sort=False):
  cols=['kind','start','end','avg','mx','staff','wx','vol']
  if len(group[cols].astype('string').fillna('<MISSING>').drop_duplicates())>1:
   ambiguous.add((str(apt),str(fam),float(sig.timestamp())))
 raw_event_count=len(ev)
 if ambiguous:
  ev=ev.loc[~ev.apply(lambda row:(
   str(row.apt),str(row.fam),float(row.sig.timestamp())
   ) in ambiguous,axis=1)].copy()
 # Exact identical original actions are one notice, not a fake extra alert.
 ev=ev.drop_duplicates(subset=list(EVENT_COLS))
 dropped=raw_event_count-len(ev)
 data={}
 for airport in TARGETS:
  x=ev.loc[ev.apt==airport].sort_values('sig')
  events_out=[]
  for row in x.itertuples(index=False):
   events_out.append({'issue':epoch(row.sig),'family':str(row.fam),
    'kind':str(row.kind),'start':epoch(pd.to_datetime(row.start,errors='coerce',utc=True)),
    'end':epoch(pd.to_datetime(row.end,errors='coerce',utc=True)),
    'avg':float(row.avg) if pd.notna(row.avg) else math.nan,
    'staff':float(row.staff) if pd.notna(row.staff) else math.nan,
    'wx':float(row.wx) if pd.notna(row.wx) else math.nan})
  p=pl.loc[pl.apt==airport].sort_values('sig')
  plans_out=[{'issue':epoch(row.sig),'level':float(row.lvl)
    if pd.notna(row.lvl) else math.nan} for row in p.itertuples(index=False)]
  data[airport]={'events':events_out,
    'issueTimes':[r['issue'] for r in events_out],
    'ambiguousSourceMinutes':sorted(ts for apt,fam,ts in ambiguous if apt==airport),
    'plans':plans_out,
    'planTimes':[r['issue'] for r in plans_out]}
 return data,{'events':es,'plans':ps,
  'originalSignedMinuteConflictingGroups':len(ambiguous),
  'originalSignedMinuteConflictingSixHubGroups':sum(
   apt in TARGETS for apt,fam,ts in ambiguous),
  'originalSourceRowsExcludedOrDeduplicated':dropped,
  'arbitrarySameMinuteActionSelection':False}
def signed_airport_features(index,airport,scheduled,horizon):
 need(airport in HUBS and horizon in HORIZONS,'Unknown source station/horizon')
 if scheduled is None:return [math.nan]*len(FEATURES),'UNQUALIFIED_SCHEDULE_CLOCK'
 limit=epoch(scheduled)-horizon*60-30*60
 service=epoch(scheduled)
 # Only ambiguous source minutes signed BEFORE this horizon's 30-min
 # buffered cutoff may alter the data. During the 24h evidence window
 # refuse the full 12-number FAA vector rather than invent an action.
 conflicts=index[airport].get('ambiguousSourceMinutes',[])
 if bisect.bisect_right(conflicts,limit)>bisect.bisect_left(conflicts,limit-24*3600):
  return [math.nan]*len(FEATURES),'AMBIGUOUS_FAA_SIGNATURE_MINUTE_QUARANTINED'
 e=index[airport]['events']
 ticks=index[airport]['issueTimes']
 k=bisect.bisect_right(ticks,limit)
 lo=bisect.bisect_left(ticks,limit-24*3600)
 recent=e[lo:k]
 # Same-day original archive incompleteness remains explicit, even when count 0.
 last=e[k-1] if k else None
 recent_programs=[x for x in recent if x['family'] in ('GS','GDP')]
 all_count=float(len(recent))
 countgs=float(sum(x['family']=='GS' for x in recent))
 countgdp=float(sum(x['family']=='GDP' for x in recent))
 countdly=float(sum(x['family'] in ('ARR','SCH') for x in recent))
 countwx=float(sum(x['wx']>=.5 for x in recent if math.isfinite(x['wx'])))
 countstaff=float(sum(x['staff']>=.5 for x in recent if math.isfinite(x['staff'])))
 lastage=(limit-last['issue'])/3600 if last else math.nan
 selected={}
 for fam in ('GS','GDP'):
  # Only earlier issued and explicitly bounded validity can qualify even
  # as a historical proxy. No matching notices => UNKNOWN, not zero.
  ok=[x for x in e[:k] if x['family']==fam and x['kind'] in ('on','cnx','prop')
     and x['start'] is not None and x['end'] is not None and
     x['start']<=service<=x['end']]
  if ok:
   q=ok[-1]
   selected[fam]=0. if q['kind']=='cnx' else .5 if q['kind']=='prop' else 1.
  else:selected[fam]=math.nan
 valid=[x for x in e[:k] if x['start'] is not None and x['end'] is not None
    and x['start']<=service<=x['end'] and math.isfinite(x['avg'])]
 avg=valid[-1]['avg'] if valid else math.nan
 plans=index[airport]['plans']
 pk=bisect.bisect_right(index[airport]['planTimes'],limit)
 latestplan=plans[pk-1] if pk else None
 if latestplan and limit-latestplan['issue']<=18*3600:
  level=latestplan['level']
  planage=(limit-latestplan['issue'])/3600
 else:
  level=planage=math.nan
 ret=[all_count,countgs,countgdp,countdly,countwx,countstaff,lastage,
  selected['GS'],selected['GDP'],avg,level,planage]
 need(len(ret)==len(FEATURES) and all(math.isfinite(x) or math.isnan(x) for x in ret),
  'Invalid feature values')
 status='SIGNED_ARCHIVE_NOTICE_WITHIN_24H' if recent else 'NO_RECENT_ARCHIVED_NOTICE_UNKNOWN_RESTRICTIONS'
 return ret,status
def build_source(cohort_dir,event_path,plan_path,out):
 df,manifest=cohort(cohort_dir)
 need(not out.exists(),'Source audit directory must be fresh')
 for p in (event_path,plan_path):
  need(p.is_file() and p.stat().st_size>100,'Authentic teammate FAA original file')
 ev=pd.read_parquet(event_path);pl=pd.read_parquet(plan_path)
 index,census=original_faa_index(ev,pl)
 out.mkdir()
 arrays={str(h):np.full((len(df),len(FEATURES)),np.nan,dtype=np.float32)
  for h in HORIZONS}
 statuses={str(h):{role:Counter() for role in manifest['parts']}
  for h in HORIZONS}
 airports={str(h):{code:Counter() for code in HUBS} for h in HORIZONS}
 for i,r in enumerate(df.itertuples(index=False)):
  minute=int(r.localMinute)
  scheduled=source_local_to_utc(r.date,
   f'{minute//60:02d}{minute%60:02d}',r.origin)
  for h in HORIZONS:
   values,status=signed_airport_features(index,r.origin,scheduled,h)
   arrays[str(h)][i,:]=values
   statuses[str(h)][r.split][status]+=1
   airports[str(h)][r.origin][status]+=1
 npz=out/'faa-original-bts-source-private.npz'
 np.savez_compressed(npz,**arrays)
 dataSha=dig(npz)
 qa={'schema':'travnr-pilot-six-hub-original-faa-pre-model-source-audit-v1',
  'sourceOriginalBtsSha256':manifest['originalFlightCohortSha256'],
  'sourceOriginalFaaParquetSha256':{'events':dig(event_path),'plans':dig(plan_path)},
  'originalFaaRecords':{'events':len(ev),'plans':len(pl)},
  'sourceOriginalAmbiguityGuard':{
    'ambiguousAirportFamilyClaimedMinuteGroups':census['originalSignedMinuteConflictingGroups'],
    'ambiguousSixHubClaimedMinuteGroups':census['originalSignedMinuteConflictingSixHubGroups'],
    'sourceRowsExcludedOrDeduplicated':census['originalSourceRowsExcludedOrDeduplicated'],
    'arbitrarySameMinuteActionSelection':False,
    'noPostCutoffConflictsUsed':True},
  'originalFaaSignatureFirstLast':{
    k:{'first':v['firstSignatureUtcAssumed'],'last':v['lastSignatureUtcAssumed']}
    for k,v in census.items() if k in ('events','plans')},
  'originalFaaSignedSourceByHubAndTrainingMonth':{
    k:{hub:sum(n for mon,n in v['bySixHubAndEligibleMonth'][hub].items()
     if mon.startswith('2025-')) for hub in HUBS}
    for k,v in census.items() if k in ('events','plans')},
  'sourceOriginalBtsEligibleFlights':len(df),
  'sourceFeatureNames':list(FEATURES),
  'sourceFeatureCount':len(FEATURES),
  'horizonsMinutes':list(HORIZONS),
  'sourceCutoffBufferMinutes':30,
  'sourceSignedRecordCountBySplitAndHorizon':{
    h:{role:dict(x) for role,x in c.items()} for h,c in statuses.items()},
  'sourceSignedRecordCountByAirportAndHorizon':{
    h:{hub:dict(x) for hub,x in c.items()} for h,c in airports.items()},
  'sourcePrivateVectorSha256':dataSha,
  'allFutureDatedSourceNotUsedInFeatureGeneration':True,
  'cannotClaimNoFAARestrictionsFromMissingArchive':True,
  'FAAOriginalSenderSignatureIsNotReceiverReceipt':True,
  'originalHistoricalReceiverTimestampVerified':False,
  'realPredepartureAirlineScheduleVersionVerified':False,
  '2026JulyOctoberHoldoutSourceRowsRead':False,
  'noIndividualFlightSourceVectorsUploaded':True,
  'modelFitPerformedAtAuditStage':False,
  'customerReady':False}
 for h in HORIZONS:
  for part,num in manifest['parts'].items():
   need(sum(statuses[str(h)][part].values())==num,
    'Every true original BTS flight has one same-horizon FAA status')
  for airport,n in manifest['airportTotals'].items():
   need(sum(airports[str(h)][airport].values())==n,
    'Every true airport flight source has exactly one FAA status')
 (out/'faa-feature-audit.json').write_text(json.dumps(
  qa,indent=2,sort_keys=True,allow_nan=False)+'\n')
 print('PILOT_TRUE_BTS_SIX_HUB_FAA_2025_2026_ORIGINAL_SOURCE_READBACK',
  json.dumps({'flights':len(df),'faaEvents':len(ev),'plans':len(pl),
    'horizons':HORIZONS,'customerReady':False}),flush=True)
 return qa
def fit(cohort_dir,source_dir,out):
 df,manifest=cohort(cohort_dir)
 qa=json.loads((source_dir/'faa-feature-audit.json').read_text())
 private=source_dir/'faa-original-bts-source-private.npz'
 need(qa['schema']=='travnr-pilot-six-hub-original-faa-pre-model-source-audit-v1'
  and qa['sourceOriginalBtsSha256']==manifest['originalFlightCohortSha256']
  and qa['sourcePrivateVectorSha256']==dig(private)
  and qa['originalFaaRecords']['events']>0
  and qa['originalFaaRecords']['plans']>0
  and qa['sourceFeatureCount']==12
  and not qa['originalHistoricalReceiverTimestampVerified']
  and not qa['modelFitPerformedAtAuditStage'],
  'Before-fit FAA original source QA and matching source fingerprints required')
 observed=np.load(private)
 base=df[list(FIELDS)].copy()
 report={'schema':'travnr-pilot-six-hub-faa-original-and-bts-matched-research-v1',
  'status':'ORIGINAL_FAA_ADVISORY_SIGNATURE_ONLY_NO_RECEIVER_CUSTODY',
  'originalSourceAudit':qa,'source':manifest,'heads':{},'fits':0,
  'receiverTimeProven':False,'retrospectiveModelPromoted':False,
  'julyOct2026HoldoutRead':False,'customerReady':False,
  'noModelWeightsUploaded':True}
 for head in ('cancellation','material_60'):
  parts={part:((df.split==part)&df[head].notna()).to_numpy()
    for part in ('train','calibration','comparison')}
  y={role:binary_labels(df.loc[v,head].to_numpy())
    for role,v in parts.items()}
  need(all(len(v)>100 and set(np.unique(v))=={0,1} for v in y.values()),
   'Actual known source labels for each independent target and date cohort')
  dates=df.loc[parts['comparison'],'date'].to_numpy()
  identities=df.loc[parts['comparison'],'identity'].to_numpy()
  order=np.lexsort((identities,dates))
  static=CatBoostClassifier(iterations=200,depth=5,learning_rate=.045,
   l2_leaf_reg=8,random_seed=20261221,thread_count=2,
   verbose=False,allow_writing_files=False)
  start=time.perf_counter()
  static.fit(base.loc[parts['train']],y['train'],cat_features=list(FIELDS))
  staticsecs=time.perf_counter()-start
  statcal=static.predict_proba(base.loc[parts['calibration']])[:,1]
  statraw=static.predict_proba(base.loc[parts['comparison']])[:,1]
  statp,statshift=calibrate(statcal,y['calibration'],statraw)
  report['fits']+=1;report['heads'][head]={}
  for horizon in HORIZONS:
   vec=observed[str(horizon)]
   need(vec.shape==(len(df),12) and np.isfinite(vec[~np.isnan(vec)]).all(),
    'Original matching FAA vector shape and numeric outcome-blind validity')
   x=pd.concat([base.reset_index(drop=True),
     pd.DataFrame(vec,columns=FEATURES)],axis=1)
   newer=CatBoostClassifier(iterations=200,depth=5,learning_rate=.045,
    l2_leaf_reg=8,random_seed=20261221,thread_count=2,
    verbose=False,allow_writing_files=False)
   start=time.perf_counter()
   newer.fit(x.loc[parts['train']],y['train'],cat_features=list(FIELDS))
   secs=time.perf_counter()-start
   pcal=newer.predict_proba(x.loc[parts['calibration']])[:,1]
   praw=newer.predict_proba(x.loc[parts['comparison']])[:,1]
   pred,shift=calibrate(pcal,y['calibration'],praw)
   report['fits']+=1
   review=evaluate_review_budget(dates[order],y['comparison'][order],
    {'static':statp[order],'FAA_original_signature_proxy':pred[order]})
   paired=paired_day_ci(dates,y['comparison'],statp,pred)
   report['heads'][head][str(horizon)]={
    'knownRows':{k:len(v) for k,v in y.items()},
    'positiveEvents':{k:int(v.sum()) for k,v in y.items()},
    'static':{'inputColumns':9,'calibrated':metrics(y['comparison'],statp),
     'raw':metrics(y['comparison'],statraw),
     'fitSecondsMeasured':round(staticsecs,3)},
    'signedOriginalFAA':{'inputColumns':21,
     'calibrated':metrics(y['comparison'],pred),
     'raw':metrics(y['comparison'],praw),
     'fitSecondsMeasured':round(secs,3),
     'missingFaaFeatureCells':{
       role:int(np.isnan(vec[parts[role]]).sum()) for role in parts}},
    'calibrationOnlyIntercept':{'static':statshift,'FAA':shift},
    'samePopulationAdvisorDailyCapacity':review,
    'pairedDateDifference':paired,
    'onlyOriginalSignatureTimeNotReceiver':True,
    'evaluatedOnUnseenFuturePeriod':False}
   print('PILOT_SIX_HUB_ORIGINAL_FAA_MATCHED_MODEL',
    json.dumps({'head':head,'horizon':horizon,
      'count':len(y['comparison']),
      'staticAuc':metrics(y['comparison'],statp)['rocAuc'],
      'faaAuc':metrics(y['comparison'],pred)['rocAuc'],
      'faaBrier':metrics(y['comparison'],pred)['brier']}),flush=True)
 need(report['fits']==6,'All six paired models need actual fitted weights')
 out.mkdir()
 (out/'report.json').write_text(json.dumps(
   report,indent=2,sort_keys=True,allow_nan=False)+'\n')
 lines=['# Six-hub actual FAA signed original × public BTS matched model comparison','',
  '**Research-only; signature time proxy is not original independent RECEIVED time. Never customer-ready.**',
  '','| Head | Horizon | Same known comparison flights | Static AUC | FAA signature AUC | Static Brier | FAA signature Brier |',
  '|---|---|---:|---:|---:|---:|---:|']
 for head,groups in report['heads'].items():
  for h,item in groups.items():
   a=item['static']['calibrated'];c=item['signedOriginalFAA']['calibrated']
   lines.append(f"| {head} | T−{int(h)//60}h | {item['knownRows']['comparison']} | {a['rocAuc']:.5f} | {c['rocAuc']:.5f} | {a['brier']:.6f} | {c['brier']:.6f} |")
 lines.extend(['','No FAA advisory in an archive != NO restriction; never infer a zero from UNKNOWN. Original FAA signature, not receiver clock. Original BTS schedule can be revised after forecast. Apr–Jun retrospective comparison has been exposed; do not promote a model without truly later data.'])
 (out/'report.md').write_text('\n'.join(lines)+'\n')
 print('PILOT_REAL_SIX_HUB_FAA_12_SOURCE_FIELDS_SIX_MATCHED_MODELS',
  json.dumps({'realFits':report['fits'],'FAAOriginalsInRepo':qa['originalFaaRecords'],
   'customerReady':False}),flush=True)
def main():
 p=argparse.ArgumentParser()
 p.add_argument('cohort',type=Path)
 p.add_argument('--events',type=Path,required=True)
 p.add_argument('--plans',type=Path,required=True)
 p.add_argument('--source-dir',type=Path,required=True)
 p.add_argument('--audit-only',action='store_true')
 p.add_argument('--fit-out',type=Path)
 a=p.parse_args()
 if a.audit_only:
  need(a.fit_out is None,'First complete actual FAA source-only QA before fit')
  build_source(a.cohort,a.events,a.plans,a.source_dir)
 else:
  need(a.fit_out is not None,'Model output required')
  fit(a.cohort,a.source_dir,a.fit_out)
if __name__=='__main__':main()
