#!/usr/bin/env python3
"""Original teammate FAA ATCSCC Parquet SOURCE audit, not a live FAA feed.

No source / receiver/airline authorization can be inferred from an original FAA
advisory signature clock. Only allow pre-cutoff original sig and valid program
intervals in any research feature. Inspect the *actual stored original* 2026
pilot repo files rather than invent FAA source coverage for all BTS flights.
"""
import argparse,hashlib,json,math,re
from collections import Counter
from pathlib import Path
import pandas as pd
EVENT_COLS=('apt','fam','kind','sig','start','end','avg','mx','staff','wx','vol')
PLAN_COLS=('sig','apt','lvl','after')
TARGETS=('ATL','ORD','STL','DEN','DFW','LAX')
HISTORY_MONTHS=tuple([f'2024-{i:02d}' for i in range(1,4)]+
 [f'2025-{i:02d}' for i in range(1,13)]+
 [f'2026-{i:02d}' for i in range(1,7)])
def need(ok,reason):
 if not ok:raise ValueError('PILOT_ORIGINAL_FAA_REFUSED: '+reason)
def dig(p):
 return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def ts(series):
 return pd.to_datetime(series,errors='coerce',utc=True)
def audit_frame(source,role):
 fields=EVENT_COLS if role=='events' else PLAN_COLS
 need(isinstance(source,pd.DataFrame) and
  set(fields)<=set(source.columns) and len(source)>0,
  'Actual teammate '+role+' source schema unavailable')
 sig=ts(source.sig)
 apt=source.apt.astype(str).str.upper()
 need(apt.str.fullmatch('[A-Z0-9]{3}').all(),
   'FAA source airport identity invalid')
 complete=sig.notna()
 valid=source.loc[complete].copy()
 valid['sig']=sig.loc[complete]
 valid['apt']=apt.loc[complete]
 counts=Counter(valid.sig.dt.strftime('%Y-%m').values.tolist())
 actual_hubs=valid.loc[valid.apt.isin(TARGETS)]
 hub_month={h:{m:0 for m in HISTORY_MONTHS} for h in TARGETS}
 for (apt0,month),count in actual_hubs.groupby([
  'apt',actual_hubs.sig.dt.strftime('%Y-%m')]).size().items():
  if month in HISTORY_MONTHS:hub_month[apt0][month]=int(count)
 return valid,{
  'sourceRole':role,'rawRows':int(len(source)),
  'acceptedSignatureRows':int(len(valid)),
  'unparseableSignatureRows':int((~complete).sum()),
  'firstSignatureUtcAssumed':valid.sig.min().isoformat() if len(valid) else None,
  'lastSignatureUtcAssumed':valid.sig.max().isoformat() if len(valid) else None,
  'signatureMonthCounts':dict(sorted(counts.items())),
  'bySixHubAndEligibleMonth':hub_month,
  'monthsWithAnySixHubSource':sorted({m for h in TARGETS for m,n in hub_month[h].items() if n}),
  'sourceReceiptIndependentlyMeasured':False,
  'sourceSignatureIsNotOriginalHistoricalReceiverReceipt':True,
  'naiveSignatureTimestampTimezoneAssumedUTCFromOriginalPeerParser':True}
def asof_programs(events,airport,cutoff,service_at):
 """Strict 3-valued FAA program research proxy, never absence -> no program."""
 need(airport in TARGETS,'Unrecognized six hub airport')
 cutoff=pd.Timestamp(cutoff)
 service_at=pd.Timestamp(service_at)
 need(cutoff.tzinfo is not None and service_at.tzinfo is not None and
  cutoff<service_at,'Valid timezone-aware source issue and service clocks')
 need(set(('apt','fam','kind','sig','start','end'))<=set(events.columns),
   'Actual source FAA event fields')
 src=events.loc[events.apt==airport]
 issued=ts(src.sig)
 service_time=service_at.tz_convert('UTC')
 cutoff_time=cutoff.tz_convert('UTC')
 older=src.loc[issued<=cutoff_time].copy()
 if older.empty:return {'status':'UNKNOWN_NO_RETAINED_PROGRAM','programActive':None,
    'minutesSinceLatestSignature':None}
 older['sig']=ts(older.sig)
 valid=older.loc[
  older.fam.isin(('GS','GDP')) &
  older.kind.isin(('on','prop','cnx'))].copy()
 if valid.empty:return {'status':'UNKNOWN_NO_QUALIFIED_TYPE','programActive':None,
    'minutesSinceLatestSignature':None}
 valid['start']=ts(valid.start)
 valid['end']=ts(valid.end)
 valid=valid.loc[valid.start.notna() & valid.end.notna() &
   valid.start.le(service_time) & valid.end.ge(service_time)]
 if valid.empty:return {'status':'UNKNOWN_NO_VALID_INTERVAL','programActive':None,
    'minutesSinceLatestSignature':None}
 latest=valid.sort_values('sig').iloc[-1]
 latest_sig=latest.sig
 need(latest_sig<=cutoff_time,'Future ATCSCC advisory prohibited')
 return {'status':'SIGNED_ORIGINAL_INTERVAL_PROXY_ONLY',
  'programActive':None if latest.kind=='cnx' else float(latest.kind=='on'),
  'family':str(latest.fam),
  'minutesSinceLatestSignature':round((cutoff_time-latest_sig).total_seconds()/60,2),
  'receiverCustodyEstablished':False}
def report(original_events,original_plans):
 e,ea=audit_frame(original_events,'events')
 p,pa=audit_frame(original_plans,'plans')
 return {
  'schema':'travnr-pilot-original-peer-FAA-source-census-v1',
  'status':'REPO_ORIGINAL_FAA_PARQUET_ISSUE_TIME_PROXY_ONLY',
  'source':{'events':ea,'plans':pa},
  'originalSavedModelSourceFaaColumns':33,
  'hubSet':list(TARGETS),
  'auditedMonths':list(HISTORY_MONTHS),
  'originalFAAEventFamilyCounts':{
   str(k):int(v) for k,v in e.fam.value_counts(dropna=False).items()},
  'originalFAAEventKindCounts':{
   str(k):int(v) for k,v in e.kind.value_counts(dropna=False).items()},
  'signedFaaOriginalDataAtT2SourceReceiverVerified':False,
  'originalAsOfFlightIdentityMatchedToBTSInThisJob':False,
  'realTimeATCSCCFeedAvailable':False,
  'cannotInterpretNoArchiveEventAsNoFAARestriction':True,
  'originalSenderSignatureTimeNotHistoricalReceiveTime':True,
  'modelTrained':False,'customerReady':False,
  'rawFaaOriginalEventRowsUploaded':False,
  'requiresNext':['Check six hub per month coverage and sampled flight origin matches',
   'Read real issue/validity version of each FAA event',
   'Receiver receipt/durable time before flight cutoff not historically available',
   'Build same-flight source join with UNKNOWN when no qualified event',
   'Paired against schedule-only on exact same eligible flights and date cohorts']}
def main():
 p=argparse.ArgumentParser()
 p.add_argument('--events',type=Path,required=True)
 p.add_argument('--plans',type=Path,required=True)
 p.add_argument('--out',type=Path,required=True)
 a=p.parse_args()
 for path in (a.events,a.plans):
  need(path.is_file() and 100<path.stat().st_size<5_000_000,
   'Expected original bounded peer Parquet source')
 try:
  ev=pd.read_parquet(a.events);pl=pd.read_parquet(a.plans)
 except Exception as e:
  raise ValueError('PILOT_ORIGINAL_FAA_REFUSED: Cannot decode actual original Parquet') from e
 out=report(ev,pl)
 out['sourceSha256']={'events':dig(a.events),'plans':dig(a.plans)}
 need(len(out['sourceSha256']['events'])==64 and
  out['source']['events']['rawRows']>0,'Original FAA Parquet source missing')
 need(not a.out.exists(),'Write a fresh source-only aggregate evidence directory')
 a.out.mkdir()
 (a.out/'faa-source-census.json').write_text(
  json.dumps(out,indent=2,sort_keys=True,allow_nan=False)+'\n')
 lines=['# Original teammate FAA ATCSCC archived source — exact reality check','',
 '**NO claim this is a live FAA provider receipt or a full BTS flight match.**',
 '','Original immutable Parquet files: peer FAA events and operations plans, '+str(len(ev))+' event records and '+str(len(pl))+' plan records. Source file SHA-256 values and actual source signature period are in the JSON.',
 '','| Six airport | 2024 Jan-Mar event signatures | 2025 original event signatures | 2026 Jan-Jun signatures |',
 '|---|---:|---:|---:|']
 for hub in TARGETS:
  dates=out['source']['events']['bySixHubAndEligibleMonth'][hub]
  lines.append('| '+hub+' | '+str(sum(n for m,n in dates.items() if m.startswith('2024')))+
    ' | '+str(sum(n for m,n in dates.items() if m.startswith('2025')))+
    ' | '+str(sum(n for m,n in dates.items() if m.startswith('2026')))+' |')
 lines.extend(['','A reported zero may mean no archived FAA advisories, an incomplete archive, missing publication or no coverage. It is **NOT** proof that there was no FAA restriction on that day or that the flight was unrestricted.',
 '','Original teammate parser recorded an advisory signature/issued clock. That is a research proxy, NOT verified historical reception/receipt/durability. Real T2 source rights/time qualification still needed. No raw source events, individual flight matches, PNR or model weights are included.'])
 (a.out/'faa-source-census.md').write_text('\n'.join(lines)+'\n')
 print('PILOT_ORIGINAL_PEER_FAA_ARCHIVED_SOURCE_CENSUS_NO_LIVE_APPROVAL',
   json.dumps({'events':len(ev),'plans':len(pl),
     'matchedSignatures2025':sum(v for m,v in out['source']['events']['signatureMonthCounts'].items()
       if m.startswith('2025-')),'airports':list(TARGETS),
     'customerReady':False}),flush=True)
if __name__=='__main__':main()
