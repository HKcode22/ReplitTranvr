#!/usr/bin/env python3
"""Independent 15-month TAF qualification census, no flight labels or model claim."""
import argparse,json,hashlib,time
from datetime import date,timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request,urlopen
from pilot_2025_calibration_study import MONTHS,role
from pilot_origin_taf_models import AIRPORTS,LIMIT,read_source
from probe_iem_taf_archive import BASE
from pilot_bts_scale_learning_curve import write

def acquire(month,airport):
    role(month)
    if airport not in AIRPORTS:raise ValueError('Unapproved TAF station')
    first=date.fromisoformat(month+'-01');start=first-timedelta(days=2)
    end=date(first.year+(first.month==12),1 if first.month==12 else first.month+1,1)+timedelta(days=2)
    url=BASE+'?'+urlencode({'station':airport,'sts':start.isoformat()+'T00:00Z','ets':end.isoformat()+'T00:00Z','fmt':'csv','tz':'UTC'})
    with urlopen(Request(url,headers={'User-Agent':'Travnr bounded E04 historical TAF qualification'}),timeout=45) as response:
        if response.status!=200:raise ValueError('TAF HTTP status')
        raw=response.read(LIMIT+1)
    receipt={'month':month,'airport':airport,'url':url,'bytesRead':len(raw),'sha256OfBytesRead':hashlib.sha256(raw).hexdigest()}
    try:
        _,_,r=read_source(raw,airport)
        return {**receipt,**r,'status':'PARSED_ARCHIVE_OR_EXPLICIT_QUARANTINE'}
    except (ValueError,UnicodeError) as e:
        return {**receipt,'status':'SOURCE_SCHEMA_REFUSED','errorType':type(e).__name__}

def run(out):
    out.mkdir();rows=[]
    for month in MONTHS:
        for airport in AIRPORTS:
            try:r=acquire(month,airport)
            except (OSError,ValueError) as e:r={'month':month,'airport':airport,'status':'SOURCE_ACQUISITION_REFUSED','errorType':type(e).__name__}
            rows.append(r);write(out/'report.json',{'expected':45,'completedAttempts':len(rows),'records':rows,'modelFitCount':0,'flightLabelsOpened':False,'historicalReceiptVerified':False,'customerReady':False,'promotionAllowed':False})
        print('E04_TAF_MONTH',month,[r['status'] for r in rows[-3:]],flush=True)
        time.sleep(.5)
    print('E04_TAF_CENSUS_COMPLETE',json.dumps({'attempts':len(rows),'parsed':sum(r['status']=='PARSED_ARCHIVE_OR_EXPLICIT_QUARANTINE' for r in rows),'modelFitCount':0}),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);run(p.parse_args().out)
