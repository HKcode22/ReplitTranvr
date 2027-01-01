#!/usr/bin/env python3
"""X54: compute the candidate's live-status inputs from a flight status snapshot, as of the decision time.

Input: one record per flight leg {carrier, flight, origin, dest, schedDep, schedArr, actualDep, actualArr, cancelled}
with UTC ISO times (actual* empty when unknown). Only facts dated at or before (departure - 150 minutes) are used.
Same rules as the research features: same-day shares over six-hub departures scheduled 210 to 930 minutes before this
departure; the usual inbound flight from recent connection history. A cancellation flag carries no time in BTS-like
data, so it is only used for flights already 60 minutes past schedule, where it cannot change the answer."""
import math
from datetime import datetime,timedelta,timezone
HUBS=("STL","ORD","ATL","DEN","DFW","LAX")
CUTOFF=150;LEAD=210;WINDOW=720
SCOPES=("origin","carrier_origin","carrier","dest_departures")
def utc(value):
    if value in (None,""):return None
    t=datetime.fromisoformat(str(value).replace("Z","+00:00"))
    if t.tzinfo is None:raise ValueError("status times must carry a UTC offset")
    return t.astimezone(timezone.utc)
def same_day(flight,snapshot):
    departure=utc(flight["schedDep"]);cutoff=departure-timedelta(minutes=CUTOFF)
    found={s:[0,0] for s in SCOPES}
    for r in snapshot:
        if r["origin"] not in HUBS:continue
        sched=utc(r["schedDep"]);gap=(departure-sched).total_seconds()/60
        if not LEAD<=gap<=LEAD+WINDOW:continue
        left=utc(r.get("actualDep"))
        if left is not None and left<=cutoff:bad=(left-sched)>=timedelta(minutes=60)
        else:bad=True   # cancelled or still waiting at least 60 minutes after schedule
        for scope,hit in (("origin",r["origin"]==flight["origin"]),("carrier_origin",r["origin"]==flight["origin"] and r["carrier"]==flight["carrier"]),
                          ("carrier",r["carrier"]==flight["carrier"]),("dest_departures",r["origin"]==flight["dest"])):
            if hit:found[scope][0]+=int(bad);found[scope][1]+=1
    out={}
    for s,(bad,n) in found.items():out[f"today_{s}_material_60_share"]=bad/n if n else math.nan;out[f"today_{s}_n"]=float(n)
    return out
def usual_inbound(flight,snapshot,usual_name,usual_share):
    """usual_name: 'AA123' learned from previous days (None if unknown)."""
    out={"usual_found":0.,"usual_share":math.nan,"usual_turn_min":math.nan,"usual_known_delay":math.nan,"usual_slack_min":math.nan,"usual_state":math.nan}
    departure=utc(flight["schedDep"]);cutoff=departure-timedelta(minutes=CUTOFF)
    options=[r for r in snapshot if usual_name and r["carrier"]+str(r["flight"])==usual_name and r["dest"]==flight["origin"]
             and timedelta(minutes=20)<=departure-utc(r["schedArr"])<=timedelta(hours=18)]
    if not options:return out
    p=max(options,key=lambda r:utc(r["schedArr"]));arrive=utc(p["schedArr"]);sched=utc(p["schedDep"])
    landed=utc(p.get("actualArr"));left=utc(p.get("actualDep"));turn=(departure-arrive).total_seconds()/60
    if landed is not None and landed<=cutoff:delay,state=(landed-arrive).total_seconds()/60,0.
    elif left is not None and left<=cutoff:delay,state=(left-sched).total_seconds()/60,1.
    elif sched<=cutoff:delay,state=(cutoff-sched).total_seconds()/60,2.
    else:delay,state=math.nan,3.
    out.update(usual_found=1.,usual_share=float(usual_share),usual_turn_min=turn,usual_known_delay=delay,
               usual_slack_min=turn-(max(delay,0.) if not math.isnan(delay) else 0.),usual_state=state)
    return out
