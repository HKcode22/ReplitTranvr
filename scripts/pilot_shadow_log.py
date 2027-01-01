#!/usr/bin/env python3
"""X67/X68/X72: freeze predictions before departure, attach outcomes later, rank a shortlist, report drift.

One JSON line per event, each carrying the hash of the previous line, so later edits are detectable. Stores flight
identity and scores only: no traveler names, record locators or itineraries."""
import hashlib,json,math
from datetime import datetime,timezone
from pathlib import Path
FLIGHT_KEYS=("carrier","flight","origin","dest","schedDep")
TARGETS=("cancellation","material_60")
def moment(value):
    t=datetime.fromisoformat(str(value).replace("Z","+00:00"))
    if t.tzinfo is None:raise ValueError("times must carry a UTC offset")
    return t.astimezone(timezone.utc)
def flight_id(flight):return "|".join(str(flight[k]) for k in FLIGHT_KEYS)
def digest(body):return hashlib.sha256(json.dumps(body,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def read(path):
    path=Path(path);rows=[];previous=""
    if path.exists():
        for line in path.read_text().splitlines():
            row=json.loads(line);claimed=row.pop("hash")
            if row["previous"]!=previous or digest(row)!=claimed:raise ValueError("SHADOW_REFUSED: the log was changed")
            previous=claimed;rows.append({**row,"hash":claimed})
    return rows
def append(path,body):
    rows=read(path);body={**body,"previous":rows[-1]["hash"] if rows else ""}
    with open(path,"a") as out:out.write(json.dumps({**body,"hash":digest(body)},sort_keys=True)+"\n")
def record_prediction(path,flight,scored,made_at):
    if scored.get("status")!="SCORED":raise ValueError("only scored results are recorded")
    if moment(made_at)>=moment(flight["schedDep"]):raise ValueError("SHADOW_REFUSED: prediction made at or after departure")
    append(path,{"kind":"prediction","id":flight_id(flight),"madeAt":made_at,"schedDep":flight["schedDep"],"liveStatusUsed":bool(scored["liveStatusUsed"]),
        "probabilities":{t:float(v["probability"]) for t,v in scored["targets"].items()},
        "reasons":{t:v["reasons"] for t,v in scored["targets"].items() if v.get("reasons")}})
def record_outcome(path,flight,known_at,cancelled,departure_delay_minutes=None):
    if moment(known_at)<moment(flight["schedDep"]) and not cancelled:raise ValueError("SHADOW_REFUSED: outcome before departure")
    if not cancelled and departure_delay_minutes is None:raise ValueError("a flown flight needs its departure delay")
    append(path,{"kind":"outcome","id":flight_id(flight),"knownAt":known_at,"cancellation":int(bool(cancelled)),
        "material_60":int(bool(cancelled) or departure_delay_minutes>=60)})
def shortlist(rows,target,day,size):
    """The latest frozen prediction per flight departing on `day` (UTC), highest risk first."""
    latest={}
    for r in rows:
        if r["kind"]=="prediction" and target in r["probabilities"] and moment(r["schedDep"]).date().isoformat()==day:
            if r["id"] not in latest or moment(r["madeAt"])>=moment(latest[r["id"]]["madeAt"]):latest[r["id"]]=r
    ranked=sorted(latest.values(),key=lambda r:(-r["probabilities"][target],r["id"]))
    return [{"flight":r["id"],"probability":r["probabilities"][target],"liveStatusUsed":r["liveStatusUsed"],"madeAt":r["madeAt"],"reasons":r.get("reasons",{}).get(target,[])} for r in ranked[:size]]
def drift(rows,target):
    """Per departure month, using the FIRST frozen prediction of each flight that has an outcome."""
    first={};outcome={}
    for r in rows:
        if r["kind"]=="prediction" and target in r["probabilities"]:first.setdefault(r["id"],r)
        elif r["kind"]=="outcome":outcome[r["id"]]=r[target]
    months={}
    for key,r in first.items():months.setdefault(moment(r["schedDep"]).strftime("%Y-%m"),[]).append((r["probabilities"][target],outcome.get(key)))
    out={}
    for month,pairs in sorted(months.items()):
        known=[(p,y) for p,y in pairs if y is not None]
        entry={"predictions":len(pairs),"withOutcome":len(known)}
        if known:
            entry.update(said=sum(p for p,_ in known)/len(known),happened=sum(y for _,y in known)/len(known),brier=sum((p-y)**2 for p,y in known)/len(known))
        out[month]=entry
    return out
