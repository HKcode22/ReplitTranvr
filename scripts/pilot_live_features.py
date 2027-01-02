#!/usr/bin/env python3
"""X54: compute the candidate's live-status inputs from a flight status snapshot, as of the decision time.

Input: one record per flight leg {carrier, flight, origin, dest, schedDep, schedArr, actualDep, actualArr, cancelled}
with UTC ISO times (actual* empty when unknown). Only facts dated at or before (departure - 150 minutes) are used.
Same rules as the research features: same-day shares over six-hub departures scheduled 210 to 930 minutes before this
departure; the usual inbound flight from recent connection history. A cancellation flag carries no time in BTS-like
data, so it is only used for flights already 60 minutes past schedule, where it cannot change the answer.

Missing is not the same as late. A record says a flight had not left only through a later departure time,
"cancelled" or "notDeparted"; otherwise its status is unknown and it is left out. A count of zero is reported only
for airports the caller declares completely covered; otherwise it is unknown (blank)."""
import math
from datetime import datetime,timedelta,timezone
HISTORY_DAYS=14;MIN_SEEN=3;MAX_TABLE_AGE_DAYS=3
HUBS=("STL","ORD","ATL","DEN","DFW","LAX")
CUTOFF=150;LEAD=210;WINDOW=720
HORIZONS={"T150":150,"T390":390}   # minutes before departure each model horizon reads status up to
SCOPES=("origin","carrier_origin","carrier","dest_departures")
def utc(value):
    if value in (None,""):return None
    t=datetime.fromisoformat(str(value).replace("Z","+00:00"))
    if t.tzinfo is None:raise ValueError("status times must carry a UTC offset")
    return t.astimezone(timezone.utc)
KEY=("carrier","flight","origin","schedDep")
def clean(snapshot,pulled):
    """(one record per flight leg, number of legs left out). A leg whose records contradict each other is left out,
    so one bad record does not blank the rest. A time later than the pull itself means the clocks cannot be
    trusted, and the whole snapshot is refused."""
    merged={};bad=set()
    for r in snapshot:
        key=(r["carrier"],str(r["flight"]),r["origin"],utc(r["schedDep"]));old=merged.get(key)
        for field in ("actualDep","actualArr"):
            when=utc(r.get(field))
            if when is not None and when>pulled+timedelta(minutes=1):raise ValueError("status time is later than the snapshot pull")
        if r.get("notDeparted") and (r.get("actualDep") or r.get("actualArr")):bad.add(key)
        if old is None:merged[key]=dict(r);continue
        for field in ("actualDep","actualArr","dest","schedArr"):
            x,y=old.get(field),r.get(field)
            if x and y and (x!=y if field=="dest" else utc(x)!=utc(y)):bad.add(key)
            old[field]=x or y
        for field in ("cancelled","notDeparted"):old[field]=bool(old.get(field) or r.get(field))
        if old.get("notDeparted") and old.get("actualDep"):bad.add(key)
    return [r for k,r in merged.items() if k not in bad],len(bad)
def late_at(record,sched,cutoff):
    """True or False: 60+ minutes late (or still not gone) as of the cutoff. None: status unknown."""
    left=utc(record.get("actualDep"))
    if left is not None:return (left-sched)>=timedelta(minutes=60) if left<=cutoff else True
    return True if record.get("cancelled") or record.get("notDeparted") else None
def same_day(flight,snapshot,covered=(),minutes=CUTOFF):
    departure=utc(flight["schedDep"]);cutoff=departure-timedelta(minutes=minutes);lead=minutes+LEAD-CUTOFF
    found={s:[0,0] for s in SCOPES}
    for r in snapshot:
        if r["origin"] not in HUBS:continue
        sched=utc(r["schedDep"]);gap=(departure-sched).total_seconds()/60
        if not lead<=gap<=lead+WINDOW:continue
        bad=late_at(r,sched,cutoff)
        if bad is None:continue
        for scope,hit in (("origin",r["origin"]==flight["origin"]),("carrier_origin",r["origin"]==flight["origin"] and r["carrier"]==flight["carrier"]),
                          ("carrier",r["carrier"]==flight["carrier"]),("dest_departures",r["origin"]==flight["dest"])):
            if hit:found[scope][0]+=int(bad);found[scope][1]+=1
    out={}
    complete={"origin":flight["origin"] in covered,"carrier_origin":flight["origin"] in covered,"carrier":set(HUBS)<=set(covered),
              "dest_departures":flight["dest"] not in HUBS or flight["dest"] in covered}   # training counts six-hub departures only
    for s,(bad,n) in found.items():
        known_zero=complete[s] and not n
        out[f"today_{s}_material_60_share"]=bad/n if n else math.nan;out[f"today_{s}_n"]=float(n) if n or known_zero else math.nan
    return out
def usual_inbound(flight,snapshot,usual_name,usual_share,covered=(),minutes=CUTOFF):
    """usual_name: 'AA123' learned from previous days (None if unknown)."""
    out={"usual_found":0. if flight["origin"] in covered else math.nan,"usual_share":math.nan,"usual_turn_min":math.nan,"usual_known_delay":math.nan,"usual_slack_min":math.nan,"usual_state":math.nan}
    departure=utc(flight["schedDep"]);cutoff=departure-timedelta(minutes=minutes)
    options=[r for r in snapshot if usual_name and r["carrier"]+str(r["flight"])==usual_name and r["dest"]==flight["origin"]
             and timedelta(minutes=20)<=departure-utc(r["schedArr"])<=timedelta(hours=18)
             # The research rule looks only at arrivals of the same local service date, when both records say it.
             and (not r.get("date") or not flight.get("date") or r["date"]==flight["date"])]
    if not options:return out
    p=max(options,key=lambda r:utc(r["schedArr"]));arrive=utc(p["schedArr"]);sched=utc(p["schedDep"])
    landed=utc(p.get("actualArr"));left=utc(p.get("actualDep"));turn=(departure-arrive).total_seconds()/60
    if landed is not None and landed<=cutoff:delay,state=(landed-arrive).total_seconds()/60,0.
    elif left is not None and left<=cutoff:delay,state=(left-sched).total_seconds()/60,1.
    elif sched<=cutoff:
        waiting=left is not None or p.get("cancelled") or p.get("notDeparted")
        delay,state=((cutoff-sched).total_seconds()/60,2.) if waiting else (math.nan,math.nan)
    else:delay,state=math.nan,3.
    out.update(usual_found=1.,usual_share=float(usual_share),usual_turn_min=turn,usual_known_delay=delay,
               usual_slack_min=turn-(max(delay,0.) if not math.isnan(delay) else 0.),usual_state=state)
    return out
def usual_table(records,through):
    """X58: which inbound flight usually feeds each departure, from flown legs of the 14 days ending on `through`.

    records: flight legs with "date" (local service date, ISO) and "tail", times as in the other functions."""
    last=datetime.fromisoformat(through).date();first=last-timedelta(days=HISTORY_DAYS-1)
    legs=[r for r in records if r.get("tail") and not r.get("cancelled") and first<=datetime.fromisoformat(r["date"]).date()<=last]
    arrivals={}
    for r in legs:arrivals.setdefault((r["date"],r["tail"],r["dest"]),[]).append((utc(r["schedArr"]),r["carrier"]+str(r["flight"])))
    seen={}
    for r in legs:
        departure=utc(r["schedDep"])
        options=[a for a in arrivals.get((r["date"],r["tail"],r["origin"]),[]) if timedelta(minutes=20)<=departure-a[0]<=timedelta(hours=12)]
        if options:
            counts=seen.setdefault(f"{r['carrier']}{r['flight']}|{r['origin']}|{r['dest']}",{})
            name=max(options)[1];counts[name]=counts.get(name,0)+1
    table={}
    for key,counts in seen.items():
        name,n=sorted(counts.items(),key=lambda kv:(-kv[1],kv[0]))[0]
        if n>=MIN_SEEN:table[key]={"name":name,"share":n/sum(counts.values())}
    return {"historyThrough":last.isoformat(),"table":table}
def table_is_current(history_through,departure):
    """The history must end before the departure date and no more than MAX_TABLE_AGE_DAYS before it."""
    try:age=(departure.date()-datetime.fromisoformat(str(history_through)).date()).days
    except ValueError:return False
    return 1<=age<=MAX_TABLE_AGE_DAYS
