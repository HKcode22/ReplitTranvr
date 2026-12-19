#!/usr/bin/env python3
"""Retrospective BTS previous-aircraft delay association, NOT as-of tail features.

One month, whitelisted airports, date conversions and cutoff-like filters.
Published final Tail_Number is hindsight identity; cannot certify T-minus assignment.
"""
import argparse,bisect,csv,hashlib,json
from collections import defaultdict,Counter
from datetime import datetime,timedelta,timezone,date
from pathlib import Path
from zoneinfo import ZoneInfo

TZ={"ATL":"America/New_York","ORD":"America/Chicago","STL":"America/Chicago",
    "DFW":"America/Chicago","IAH":"America/Chicago","JFK":"America/New_York",
    "LGA":"America/New_York","EWR":"America/New_York","BOS":"America/New_York",
    "MCO":"America/New_York","MIA":"America/New_York","CLT":"America/New_York",
    "DEN":"America/Denver","PHX":"America/Phoenix","LAX":"America/Los_Angeles",
    "SFO":"America/Los_Angeles","SEA":"America/Los_Angeles","MSP":"America/Chicago",
    "DTW":"America/Detroit","LAS":"America/Los_Angeles","SLC":"America/Denver"}
HORIZONS={"T24":timedelta(hours=24),"T6":timedelta(hours=6),"T90":timedelta(minutes=90)}

def integer_time(s):
    s=str(s or "").strip()
    if not s.isdigit() or not 1<=len(s)<=4:return None
    n=int(s)
    if n>=2400 or n%100>=60:return None
    return (n//100)*60+n%100

def local_utc(d, minutes, airport):
    if airport not in TZ or minutes is None:return None
    day=date.fromisoformat(d)
    wall=datetime.combine(day,datetime.min.time())+timedelta(minutes=minutes)
    zone=ZoneInfo(TZ[airport])
    guesses={wall.replace(tzinfo=zone,fold=i).astimezone(timezone.utc) for i in (0,1)}
    valid={x for x in guesses if x.astimezone(zone).replace(tzinfo=None)==wall}
    return next(iter(valid)) if len(valid)==1 else None

def flag(x):
    text=str(x or '').strip()
    if text in ('0','0.0','0.00','0.000'):return 0
    if text in ('1','1.0','1.00','1.000'):return 1
    return None

def finite_float(x):
    try:
        if str(x or "").strip()=="":return None
        n=float(x)
        if -1440<=n<=2880:return n
    except (ValueError,TypeError):pass
    return None

def flight(r):
    if r.get("Origin") not in TZ or r.get("Dest") not in TZ:return None
    dep=local_utc(r["FlightDate"],integer_time(r.get("CRSDepTime")),r["Origin"])
    arrlocal=integer_time(r.get("CRSArrTime"))
    elapsed=finite_float(r.get("CRSElapsedTime"))
    if dep is None or arrlocal is None or elapsed is None or elapsed<=0:return None
    # Match scheduled arrival UTC to the reported scheduled elapsed time. DST folds
    # or ambiguous nearest-day mappings fail closed, as do unlisted airports.
    guesses=[]
    for offset in (-1,0,1,2):
        d=(date.fromisoformat(r["FlightDate"])+timedelta(days=offset)).isoformat()
        t=local_utc(d,arrlocal,r["Dest"])
        if t is not None and abs((t-dep).total_seconds()/60-elapsed)<=15:guesses.append(t)
    if len(guesses)!=1:return None
    arr=guesses[0]
    tail=(r.get("Tail_Number") or "").strip().upper()
    if tail and (len(tail)>12 or not tail.isalnum()):tail=""
    identity=(r["FlightDate"],r.get("Reporting_Airline"),r.get("Flight_Number_Reporting_Airline"),r["Origin"],r["Dest"],str(r.get("CRSDepTime")))
    actual=None
    if flag(r.get("Cancelled"))==0 and flag(r.get("Diverted"))==0:
        delay=finite_float(r.get("ArrDelay"))
        if delay is not None:actual=arr+timedelta(minutes=delay)
    c=flag(r.get("Cancelled"))
    departure=finite_float(r.get("DepDelay"))
    target=1 if c==1 or c==0 and departure is not None and departure>=60 else 0 if c==0 and departure is not None else None
    prior_delay=finite_float(r.get("ArrDelay"))
    return {"identity":identity,"tail":tail,"origin":r["Origin"],"dest":r["Dest"],
      "scheduled_departure":dep,"actual_arrival":actual,"arrival_delay":prior_delay,"outcome":target}

def qualify(previous,current,horizon):
    if not previous or not current or previous["identity"]==current["identity"]:return False
    if not previous["tail"] or previous["tail"]!=current["tail"] or previous["dest"]!=current["origin"]:return False
    actual=previous["actual_arrival"]
    if actual is None:return False
    cutoff=current["scheduled_departure"]-horizon
    # A predecessor must have actually arrived, at the origin airport, before
    # the assumed issue cutoff. Published final tail remains retrospective!
    return (previous["scheduled_departure"]<cutoff and
        timedelta(0)<=cutoff-actual<=timedelta(hours=36))

def analyze(raw,window_start="2026-04-01",window_end="2026-04-07"):
    flights=[];counts=Counter()
    for r in raw:
        counts["source_rows"]+=1
        f=flight(r)
        if f is None:counts["missing_identity_clock_or_unlisted_airport"]+=1;continue
        flights.append(f)
    groups=defaultdict(list)
    for f in flights:
        if f["tail"] and f["actual_arrival"] is not None:
            groups[(f["tail"],f["dest"])].append(f)
    times={}
    for k,values in groups.items():
        values.sort(key=lambda x:x["actual_arrival"])
        times[k]=[f["actual_arrival"] for f in values]
    data={}
    for name,h in HORIZONS.items():
        q=Counter()
        for f in flights:
            service=f["identity"][0]
            if not window_start<=service<=window_end:continue
            q["in_scope_rows"]+=1
            if f["outcome"] is None:q["outcome_unknown"]+=1;continue
            q["outcome_eligible"]+=1
            if not f["tail"]:q["final_tail_missing"]+=1;continue
            q["final_tail_observed"]+=1
            key=(f["tail"],f["origin"])
            candidates=groups.get(key,[])
            position=bisect.bisect_right(times.get(key,[]),f["scheduled_departure"]-h)
            matched=[p for p in candidates[max(0,position-3):position] if qualify(p,f,h)]
            if len(matched)!=1:
                q["no_unique_prior_leg"]+=1;continue
            p=matched[0]
            q["prior_leg_matched"]+=1
            grp="prior_arrival_delay_60_plus" if p["arrival_delay"] is not None and p["arrival_delay"]>=60 else "prior_arrival_delay_below_60"
            q[grp+"_rows"]+=1
            q[grp+"_current_material"]+=f["outcome"]
        data[name]=dict(q)
    return {"status":"RETROSPECTIVE_FINAL_TAIL_ASSOCIATION_NOT_LIVE_FEATURE",
     "horizons":"T24 T6 T90 are cutoff-like retrospective filters, NOT observed as-of tail assignments",
     "method":"Same reported final tail, prior leg arrives at next origin; actual arrival must predate cutoff, UTC schedule conversion and unique matching",
     "airports":sorted(TZ),"rows_read":counts["source_rows"],"excluded_identity_or_time":counts["missing_identity_clock_or_unlisted_airport"],
     "period":window_start+".."+window_end,"cutoff_like_groups":data,
     "limitations":["Published final aircraft Tail_Number is hindsight, not a proven assignment at any horizon",
      "No actual forecast receipt, no historical tail-assignment messages or customer deployment",
      "Subset airports, incomplete chains and unverified operating-code continuity",
      "Association is not causal and cannot be inserted into live model without timely assignment evidence",
      "Only aggregate counts exported; no tail numbers or individual rows"]}

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument("csv_file",type=Path);a.add_argument("report",type=Path)
    x=a.parse_args()
    with x.csv_file.open(newline="",encoding="utf-8-sig") as file:
        reader=csv.DictReader(file)
        required={"FlightDate","Origin","Dest","CRSDepTime","CRSArrTime","CRSElapsedTime","Tail_Number","Flight_Number_Reporting_Airline","Reporting_Airline","Cancelled","Diverted","ArrDelay","DepDelay"}
        if not required.issubset(reader.fieldnames or []):raise ValueError("Missing required BTS rotation columns")
        report=analyze(reader)
    report["csv_sha256"]=hashlib.sha256(x.csv_file.read_bytes()).hexdigest()
    x.report.parent.mkdir(parents=True,exist_ok=True)
    x.report.write_text(json.dumps(report,indent=2)+"\n")
    print("TAIL_ASSOCIATION_RESEARCH_ONLY; "+json.dumps({"rows":report["rows_read"],"counts":report["cutoff_like_groups"]}))
if __name__=="__main__":main()
