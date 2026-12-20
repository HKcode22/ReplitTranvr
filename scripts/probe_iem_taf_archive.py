#!/usr/bin/env python3
"""Bounded public historical IEM TAF SOURCE SCHEMA probe, not flight training."""
import argparse,csv,hashlib,io,json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request,urlopen
STATIONS=('STL','ORD','ATL')
# Historical TWO service days need preceding archive context for T24 and later
# issued products for T2/T90. Do not mistake query-window truncation for
# actual missing forecasts.
WINDOW_START='2026-03-30T00:00Z'
WINDOW_END='2026-04-03T12:00Z'
BASE='https://mesonet.agron.iastate.edu/cgi-bin/request/taf.py'
def inspect(raw):
    if not raw or len(raw)>2_000_000 or b'\0' in raw:raise ValueError('Unbounded/nontext historical TAF original')
    data=raw.decode('utf-8-sig')
    rows=csv.DictReader(io.StringIO(data))
    fields=rows.fieldnames
    if not fields or len(fields)!=len(set(fields)) or len(fields)>80 or any(len(x)>100 for x in fields):
        raise ValueError('Missing, duplicated or excessive CSV schema')
    count=0
    for row in rows:
        if None in row or any(k is None for k in row) or any(v is not None and len(v)>10000 for v in row.values()):
            raise ValueError('Inconsistent or oversized TAF row')
        count+=1
        if count>20000:raise ValueError('TAF probe row bound exceeded')
    if not count:raise ValueError('Empty historical TAF response')
    return {'status':'ARCHIVED_TAF_SCHEMA_AND_ORIGINAL_READBACK_ONLY',
      'source':'IEM_PROCESSED_TAF_ISSUANCE_ARCHIVE',
      'originalSha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),
      'rows':count,'schemaColumns':fields,
      'timeRangeFieldMeansIssuanceNotValidity':True,
      'originalProviderReceiptProven':False,'flightIdentityJoined':False,
      'forecastSegmentQualified':False,'licenseApprovedForCommercialUse':False,
      'modelTrained':False,'asOfHorizonQualified':False,'customerReady':False,
      'noPrivateFlightData':True}
def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    # Fixed 4.5-day ORIGINAL TAF acquisition around two scheduled service days,
    # three airports; no API key, tail, private flights or outcome labels.
    q=urlencode({'station':','.join(STATIONS),'sts':WINDOW_START,
       'ets':WINDOW_END,'fmt':'csv','tz':'UTC'})
    request=Request(BASE+'?'+q,headers={'User-Agent':'Travnr pilot bounded public source feasibility research'})
    with urlopen(request,timeout=30) as response:
        if response.status!=200:raise ValueError('TAF source HTTP status not 200')
        raw=response.read(2_000_001)
    report=inspect(raw)
    a.out.mkdir(parents=True,exist_ok=False)
    (a.out/'source.csv').write_bytes(raw)
    (a.out/'schema-report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('PUBLIC_IEM_TAF_SOURCE_PROBE_ONLY',json.dumps(report))
if __name__=='__main__':main()
