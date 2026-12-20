#!/usr/bin/env python3
"""Actual public BTS schedule -> archived IEM forecast cutoff coverage only.
Only source-side aggregates; no individual flight, label, tail or PNR exported.
"""
import argparse,hashlib,json
from pathlib import Path
from datetime import date
from collections import Counter
from weather_archive_probe import local_schedule_utc
from iem_taf_asof_candidates import archive,select,HORIZONS
STATIONS={'STL':'KSTL','ORD':'KORD','ATL':'KATL'}
def require(ok,reason):
 if not ok:raise ValueError('BTS_TAF_SOURCE_PROXY_REFUSED: '+reason)
def audit(schedule_file,source_bytes,manifest_file):
 meta=json.loads(manifest_file.read_text())
 require(meta.get('schema')=='travnr-pilot-bts-taf-schedule-proxy-export-v1'
  and meta.get('status')=='FINAL_PUBLISHED_BTS_SCHEDULE_PROXY_NOT_AUTHENTIC_ISSUE_TIME'
  and meta.get('selectedDays')==['2026-04-01','2026-04-02']
  and meta.get('sourceArchiveTailOrOutcomeExported') is False
  and meta.get('flightIdentifiersExported') is False
  and meta.get('selectionBeforeOutcomeInspection') is True
  and meta.get('sourceScheduleIssueTimeProven') is False
  and meta.get('customerReady') is False,'Unapproved schedule source/role')
 raw=schedule_file.read_bytes()
 require(hashlib.sha256(raw).hexdigest()==meta.get('dataSha256'),'Schedule proxy SHA mismatch')
 groups,orig=archive(source_bytes)
 horizon={str(h):Counter() for h in HORIZONS}
 origin=Counter();days=Counter();n=0
 for line in raw.splitlines():
  obj=json.loads(line)
  require(type(obj)==dict and set(obj)=={'flightDate','origin','scheduledLocalMinute'},
   'Unexpected postflight, private, ID or other source field')
  d,airport,minute=(obj[k] for k in ('flightDate','origin','scheduledLocalMinute'))
  require(type(d)==str and d in ('2026-04-01','2026-04-02')
   and date.fromisoformat(d).isoformat()==d and airport in STATIONS
   and type(minute)==int and 0<=minute<1440,'Wrong date/origin/minute')
  hhmm=f'{minute//60:02d}{minute%60:02d}'
  utc=local_schedule_utc(d,hhmm,airport)
  require(utc is not None,'Uncertain origin timezone/schedule')
  for h in HORIZONS:
   found=select(groups,STATIONS[airport],utc,h)
   horizon[str(h)][found['status']]+=1
  n+=1;origin[airport]+=1;days[d]+=1
 require(n>=10 and n==meta['selectedTwoDayThreeAirportRows'] and
  dict(origin)=={k:v for k,v in meta['byAirport'].items() if v>0},
  'Original selection/source counts differ')
 require(all(sum(v.values())==n for v in horizon.values()),'Horizon denominators disagree')
 return {'schema':'travnr-pilot-actual-bts-taf-issue-time-proxy-v1',
  'status':'RETROSPECTIVE_FINAL_BTS_SCHEDULE_ARCHIVED_TAF_MATCH_NO_CUSTOMER_MODEL',
  'originSourceSha256':meta['originalSourceSha256'],
  'scheduleProxySha256':meta['dataSha256'],
  'tafSourceSha256':orig['originalSha256'],
  'tafOriginalProductCount':orig['validProducts'],
  'scheduleSampleRows':n,'samplingIsNotCompleteFlightPopulation':True,
  'byAirport':dict(origin),'byServiceDate':dict(days),
  'horizons':{h:dict(sorted(c.items())) for h,c in horizon.items()},
  'forecastIssueTimeProxyOnly':True,'scheduleIssueClockProven':False,
  'originalSourceReceiptProven':False,'operatingFlightIdentityProven':False,
  'sourceRightsCommercialApproved':False,
  'materialOutcomesInspected':False,'customerReady':False,
  'holdoutEvaluated':False,'modelTrained':False,'promotionAllowed':False}
def main():
 p=argparse.ArgumentParser()
 p.add_argument('--schedules',type=Path,required=True)
 p.add_argument('--manifest',type=Path,required=True)
 p.add_argument('--taf',type=Path,required=True)
 p.add_argument('--out',type=Path,required=True)
 a=p.parse_args()
 require(a.out.parent.is_dir() and not a.out.exists(),'Only new output artifact')
 result=audit(a.schedules,a.taf.read_bytes(),a.manifest)
 a.out.write_text(json.dumps(result,indent=2)+'\n')
 print('PUBLIC_BTS_TAF_ACTUAL_SCHEDULE_PROXY_COVERAGE',json.dumps({
  'n':result['scheduleSampleRows'],'horizons':result['horizons'],'customerReady':False}))
if __name__=='__main__':main()
