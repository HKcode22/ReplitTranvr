#!/usr/bin/env python3
"""Read-only actual archived IEM TAF segment availability audit (NO live receipts).
No model is trained or forecast claims made. All scenario flights are fictional.
"""
import argparse,ast,csv,hashlib,json,math
from bisect import bisect_right
from collections import defaultdict,Counter
from datetime import datetime,timedelta,timezone
from pathlib import Path
STATIONS=('KSTL','KORD','KATL')
HORIZONS=(1440,360,120,90)
FIELDS=('station','valid','fx_valid','raw','is_tempo','fx_valid_end','sknt','drct','gust','visibility','presentwx','skyc','skyl','ws_level','ws_drct','ws_sknt','product_id','ftype','is_amendment')
KINDS=('Observation','Forecast','Temporary','Probability 30')
UTC=timezone.utc
def issue_time(v):
 if type(v)!=str:return None
 try:
  t=datetime.strptime(v,'%Y-%m-%d %H:%M').replace(tzinfo=UTC)
  return t if t.strftime('%Y-%m-%d %H:%M')==v else None
 except ValueError:return None
def check(condition,why):
 if not condition:raise ValueError('HISTORICAL_TAF_ASOF_REFUSED: '+why)
def number(s,lo,hi):
 if s=='':return None
 try:
  v=float(s)
  return v if math.isfinite(v) and lo<=v<=hi else None
 except (ValueError,TypeError):return None
def archive(raw):
 check(raw and len(raw)<=2_000_000,'Source bytes bound')
 text=raw.decode('utf-8-sig')
 reader=csv.DictReader(text.splitlines())
 check(tuple(reader.fieldnames or [])==FIELDS,'Processed IEM 19-field original schema changed')
 groups=defaultdict(list);invalid=Counter();count=0
 for r in reader:
  count+=1;check(count<=20000,'Source rows bound')
  check(None not in r and all(v is not None and len(v)<=10000 for v in r.values()),'CSV row shape')
  station=r['station'];issued=issue_time(r['valid']);start=issue_time(r['fx_valid'])
  end=issue_time(r['fx_valid_end']) if r['fx_valid_end'] else None
  if (station not in STATIONS or not issued or not start or
      r['ftype'] not in KINDS or (end is not None and end<=start) or
      r['is_amendment'] not in ('True','False') or
      r['is_tempo'] not in ('True','False') or
      not r['product_id'].startswith(issued.strftime('%Y%m%d%H%M')+'-')):
   invalid['INVALID_OR_UNAPPROVED_SEGMENT']+=1;continue
  groups[(station,issued,r['product_id'])].append((start,end,r))
 check(groups,'No usable source products')
 return groups,dict(sourceBytes=len(raw),originalSha256=hashlib.sha256(raw).hexdigest(),
                    rows=count,validProducts=len(groups),invalid=dict(invalid),
                    schemaColumns=list(FIELDS),sourceIssueTimeNotOriginalReceipt=True)
def data_value(row):
 sky=ast.literal_eval(row['skyc'] or '[]')
 height=ast.literal_eval(row['skyl'] or '[]')
 check(type(sky)==list and type(height)==list and len(sky)==len(height)
   and len(sky)<12 and all(type(x)==str and x.isupper() for x in sky)
   and all(type(x)==int and 0<=x<=60000 for x in height),'Unsafe cloud fields')
 ceiling=[h for c,h in zip(sky,height) if c in ('BKN','OVC','VV')]
 raw=row['raw']
 return {'windKnots':number(row['sknt'],0,200),
         'windGustKnots':number(row['gust'],0,250),
         'visibilityMilesLowerBound':number(row['visibility'],0,100),
         'ceilingFeetProxy':min(ceiling) if ceiling else None,
         'rawSixPlusVisibility':bool('P6SM' in raw),
         'weatherFeatureValuesFromParsedArchiveOnly':True}
def index_archive_issues(groups):
 # Source-only immutable-by-convention lookup: preserve ALL separate products at
 # one issue minute so a conflicting update remains a conflict, not a winner.
 # Builds from the already bounded/strict original-TAF parser's records.
 by_station=defaultdict(lambda:defaultdict(list))
 for (station,issued,pid),rows in groups.items():
  check(station in STATIONS and isinstance(issued,datetime) and issued.tzinfo is UTC,
        'Unexpected archived weather product issue key')
  by_station[station][issued].append((pid,rows))
 return {station:(tuple(sorted(issues)),issues)
         for station,issues in by_station.items()}

def select(groups,station,depart,horizon,buffer_minutes=30,issued_index=None):
 check(station in STATIONS and horizon in HORIZONS and
  isinstance(depart,datetime) and depart.tzinfo is UTC and
  isinstance(buffer_minutes,int) and 0<=buffer_minutes<=180,'Scenario contract')
 cutoff=depart-timedelta(minutes=horizon+buffer_minutes)
 if issued_index is None:
  # Original slower reference path kept for exact parity tests/reproducibility.
  candidates=[(issue,product,rows) for (s,issue,product),rows in groups.items()
              if s==station and issue<=cutoff]
 else:
  check(isinstance(issued_index,dict),'Indexed TAF source mapping')
  entries=issued_index.get(station)
  if entries is None:
   candidates=[]
  else:
   times,products=entries
   k=bisect_right(times,cutoff)-1
   candidates=[] if k<0 else [
       (times[k],pid,rows) for pid,rows in products[times[k]] ]
 result={'station':station,'horizonMinutes':horizon,
   'decisionCutoffProxyUtc':cutoff.isoformat().replace('+00:00','Z'),
   'modelTrained':False,'sourceReceiptProven':False,
   'asOfHorizonQualified':False,'commercialUseApproved':False,'customerReady':False}
 if not candidates:return result|{'status':'NO_ARCHIVED_ISSUE_BEFORE_PROXY_CUTOFF'}
 latest=max(issue for issue,_,_ in candidates)
 newest=[(id,rows) for issue,id,rows in candidates if issue==latest]
 if len(newest)!=1:return result|{'status':'CONFLICTING_LATEST_PRODUCT'}
 pid,rows=newest[0]
 # A TAF TEMPO/PROB overlay with no original end must NOT disappear:
 # its unknown validity is material uncertainty, not evidence of no hazard.
 uncertain_overlays=[r['ftype'] for start,end,r in rows
  if r['ftype'] not in ('Observation','Forecast') and
     start<=depart and end is None]
 if uncertain_overlays:
  return result|{'status':'UNBOUNDED_TEMPORARY_OR_PROBABILITY_OVERLAY_UNRESOLVED',
    'overlayKinds':sorted(set(uncertain_overlays))}
 overlays=[r['ftype'] for start,end,r in rows
  if r['ftype'] not in ('Observation','Forecast') and
     start<=depart and end is not None and depart<end]
 if overlays:
  return result|{'status':'ACTIVE_TEMPORARY_OR_PROBABILITY_OVERLAY_UNRESOLVED',
    'overlayKinds':sorted(set(overlays))}
 prevailing=sorted([(t,r) for t,_,r in rows if r['ftype'] in ('Observation','Forecast')],
                  key=lambda x:x[0])
 if len({t for t,_ in prevailing})!=len(prevailing):
  return result|{'status':'AMBIGUOUS_PREVAILING_START'}
 active=[]
 for i,(start,r) in enumerate(prevailing):
  # Do not assume the last block is valid forever when product end is absent.
  next_start=prevailing[i+1][0] if i+1<len(prevailing) else None
  end=issue_time(r['fx_valid_end']) if r['fx_valid_end'] else next_start
  if start<=depart and (end is None or depart<end):
   if end is None:return result|{'status':'NO_EXPLICIT_SEGMENT_END_NO_BACKFILL'}
   active.append((start,r))
 if len(active)!=1:return result|{'status':'NO_UNAMBIGUOUS_VALID_PREVAILING_BLOCK'}
 start,r=active[0]
 try:feat=data_value(r)
 except (ValueError,SyntaxError,TypeError):
  return result|{'status':'UNSAFE_PROCESSED_TAF_FIELDS'}
 return result|{'status':'HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY',
   'selectedIssuanceUtc':latest.isoformat().replace('+00:00','Z'),
   'selectedForecastStartUtc':start.isoformat().replace('+00:00','Z'),
   'productIdSha256':hashlib.sha256(pid.encode()).hexdigest(), 'featureValues':feat}
def report(original):
 groups,source=archive(original)
 scenarios=[datetime.fromisoformat(t).replace(tzinfo=UTC) for t in
  ('2026-04-01T23:00:00','2026-04-02T06:00:00','2026-04-02T13:00:00')]
 rows=[select(groups,station,depart,h) for station in STATIONS
       for depart in scenarios for h in HORIZONS]
 counts={str(h):dict(Counter(r['status'] for r in rows if r['horizonMinutes']==h)) for h in HORIZONS}
 return {'schema':'travnr-pilot-three-airport-archive-taf-tminus-proxy-v1',
   'status':'MEASURED_ORIGINAL_SOURCE_AVAILABILITY_NOT_PREDICTION',
   'sourceReadback':source,'scenarios':len(rows),'syntheticStations':list(STATIONS),
   'horizonsMinutes':list(HORIZONS),'scenarioStatusByHorizon':counts,
   'candidateValuesFromSourceNotFlightLabels':True,'noFlightSourceIdentity':True,
   'forecastIssueTimeNotReceiptTime':True,'noActualAirlineScheduleVersions':True,
   'modelTrained':False,'commercialUseApproved':False,'customerReady':False,
   'asOfHorizonQualified':False,'noCustomerAlert':True}
def main():
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True)
 p.add_argument('--out',type=Path,required=True)
 a=p.parse_args();raw=a.source.read_bytes();r=report(raw)
 check(a.out.parent.is_dir() and not a.out.exists(),'Only new report output allowed')
 a.out.write_text(json.dumps(r,indent=2)+'\n')
 print('REAL_ARCHIVED_TAF_FOUR_HORIZON_SOURCE_CENSUS',json.dumps({
   'sha256':r['sourceReadback']['originalSha256'],'scenarioStatusByHorizon':r['scenarioStatusByHorizon'],
   'scenarios':r['scenarios'],'customerReady':False}))
if __name__=='__main__':main()
