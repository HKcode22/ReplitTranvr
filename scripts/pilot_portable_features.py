#!/usr/bin/env python3
"""X85: inputs of the portable (all-airport) model, computed as the X52 training code computes them.

Needs only the schedule, the departure statuses at the flight's own origin, and the usual inbound flight.
Field encodings differ from the six-hub models: month keeps two digits and Monday is day 0."""
import math
from datetime import datetime,timedelta
import pilot_live_features as live
def base_fields(flight):
    local=datetime.fromisoformat(flight["localDep"]);miles=flight.get("miles")
    if miles is None:raise ValueError("the portable model needs the flight distance in miles")
    return {"carrier":flight["carrier"],"origin":flight["origin"],"dest":flight["dest"],"route":f"{flight['origin']}-{flight['dest']}","month":f"{local.month:02d}",
        "dow":str(local.weekday()),"hour":str(local.hour),"hourbin":str(local.hour//4),"distancebin":str(int(miles//250))}
def same_day(flight,snapshot,covered=()):
    departure=live.utc(flight["schedDep"]);cutoff=departure-timedelta(minutes=live.CUTOFF);found={"origin":[0,0],"carrier_origin":[0,0]}
    for r in snapshot:
        if r["origin"]!=flight["origin"] or (r.get("date") and flight.get("date") and r["date"]!=flight["date"]):continue
        sched=live.utc(r["schedDep"]);gap=(departure-sched).total_seconds()/60
        if not live.LEAD<=gap<=live.LEAD+live.WINDOW:continue
        bad=live.late_at(r,sched,cutoff)
        if bad is None:continue
        for scope,hit in (("origin",True),("carrier_origin",r["carrier"]==flight["carrier"])):
            if hit:found[scope][0]+=int(bad);found[scope][1]+=1
    out={}
    for scope,(bad,n) in found.items():out[f"today_{scope}_share"]=bad/n if n else math.nan;out[f"today_{scope}_n"]=float(n) if n or flight["origin"] in covered else math.nan
    return out
def features(flight,snapshot,usual,covered=()):
    usual=usual or {}
    return {**same_day(flight,snapshot,covered),**live.usual_inbound(flight,snapshot,usual.get("name"),usual.get("share",math.nan),covered)}
