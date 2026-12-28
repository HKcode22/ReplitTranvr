#!/usr/bin/env python3
"""Inventory actual preserved FAA notice dates for expanded source study, no flight labels."""
import argparse,json
from pathlib import Path
import pandas as pd
from pilot_original_faa_census import audit_frame,dig,TARGETS
MONTHS=tuple(f'{y}-{m:02d}' for y in (2023,2024,2025) for m in range(1,13))+('2026-01','2026-02','2026-03')
def inventory(d,role):
    a,base=audit_frame(d,role)
    a=a.assign(month=a.sig.dt.strftime('%Y-%m'))
    airports=sorted(set(a.apt)|set(TARGETS))
    counts=a.groupby(['apt','month']).size()
    return {'source':base,'airportCount':len(airports),'requestedMonthCounts':{m:int((a.month==m).sum()) for m in MONTHS},
        'byAirportMonth':{apt:{m:int(counts.get((apt,m),0)) for m in MONTHS} for apt in airports},
        'zeroNoticeDoesNotProveClear':True,'archiveCompletenessVerified':False}
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('events','plans','out'):p.add_argument(k,type=Path)
    a=p.parse_args();r={'schema':'travnr-expanded-faa-coverage-v1','requestedMonths':list(MONTHS),
      'sourceSha256':{k:dig(getattr(a,k)) for k in ('events','plans')},
      'roles':{k:inventory(pd.read_parquet(getattr(a,k)),k) for k in ('events','plans')},
      'sourceReceiptVerified':False,'customerReady':False,'fitCount':0}
    a.out.write_text(json.dumps(r,indent=2)+'\n')
    print('EXPANDED_FAA_COVERAGE',json.dumps({k:{'first':v['source']['firstSignatureUtcAssumed'],'last':v['source']['lastSignatureUtcAssumed'],'monthsWithNotices':sum(n>0 for n in v['requestedMonthCounts'].values()),'monthCounts':v['requestedMonthCounts'],'airports':v['airportCount']} for k,v in r['roles'].items()}),flush=True)
