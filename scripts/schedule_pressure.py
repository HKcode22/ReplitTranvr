"""Outcome-blind final published schedule pressure, not live congestion."""
import csv,hashlib,re
from collections import Counter
from datetime import date
from pathlib import Path
FIELDS=('FlightDate','Reporting_Airline','Flight_Number_Reporting_Airline','Origin','Dest','CRSDepTime')
AIRPORTS={'STL','ORD','ATL'}
FEATURES=('origin_day_departures','origin_hour_departures','origin_adjacent_hours_departures','carrier_origin_hour_departures','route_day_departures')
def key(row,month):
    d,c,n,o,z,t=(str(row[k]).strip() for k in FIELDS)
    c,o,z=c.upper(),o.upper(),z.upper()
    try:
        if date.fromisoformat(d).isoformat()!=d or d[:7]!=month:return None
    except ValueError:return None
    if not re.fullmatch('[A-Z0-9]{2,3}',c) or not n or not re.fullmatch('[A-Z]{3}',z) or o not in AIRPORTS or o==z or not re.fullmatch(r'\d{1,4}',t):return None
    t=t.zfill(4);h=int(t[:2]);m=int(t[2:])
    if h>23 or m>59:return None
    return d,c,n,o,z,t
def census_rows(rows,month):
    seen=set();daily=Counter();hourly=Counter();carrier_hour=Counter();route_day=Counter()
    for r in rows:
        k=key(r,month)
        if k is None or k in seen:continue
        seen.add(k)
        d,c,_,o,z,t=k;h=int(t[:2])
        daily[d,o]+=1;hourly[d,o,h]+=1;carrier_hour[d,o,c,h]+=1;route_day[d,o,z]+=1
    return daily,hourly,carrier_hour,route_day,seen
def file_sha(path):
    digest=hashlib.sha256()
    with Path(path).open('rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''):digest.update(chunk)
    return digest.hexdigest()
def source_census(path,month,expected_sha):
    if file_sha(path)!=expected_sha:raise ValueError('Schedule census original SHA mismatch')
    with Path(path).open(encoding='utf-8-sig',newline='') as f:
        r=csv.DictReader(f)
        if not set(FIELDS).issubset(r.fieldnames or []):raise ValueError('Missing schedule census columns')
        result=census_rows(({k:row[k] for k in FIELDS} for row in r),month)
    if file_sha(path)!=expected_sha:raise ValueError('Schedule census source changed')
    return result
def features(census,d,c,o,z,h):
    daily,hourly,carrier_hour,route_day,_=census
    vals=(daily[d,o],hourly[d,o,h],sum(hourly[d,o,i] for i in range(max(0,h-1),min(23,h+1)+1)),carrier_hour[d,o,c,h],route_day[d,o,z])
    if min(vals)<1:raise ValueError('Schedule member absent from source census')
    return dict(zip(FEATURES,vals))
