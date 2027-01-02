#!/usr/bin/env python3
"""X67/X68/X72: freeze predictions before departure, attach outcomes later, rank a shortlist, report drift.

One JSON line per event, each carrying the hash of the previous line, so later edits are detectable. Writers take a
file lock; a half-written last line from a crash is set aside. Cutting off or rewriting the whole file can only be
detected against an anchor (line count and last hash) kept somewhere else. Stores flight identity and scores only: no
traveler names, record locators or itineraries."""
import fcntl,hashlib,json,math,os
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
def recover(path):
    """Set aside a last line that was never finished. Call only while holding the lock."""
    path=Path(path)
    if not path.exists():return
    data=path.read_bytes()
    if data and not data.endswith(b"\n"):
        keep=data.rfind(b"\n")+1
        with open(str(path)+".partial","ab") as out:out.write(data[keep:]+b"\n")
        os.truncate(path,keep)
def append(path,body,check=None):
    """check(rows) may refuse (raise) or return False to skip a repeat."""
    with open(str(path)+".lock","a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX);recover(path);rows=read(path)
        if check is not None and check(rows) is False:return False
        body={**body,"previous":rows[-1]["hash"] if rows else ""}
        with open(path,"a") as out:
            out.write(json.dumps({**body,"hash":digest(body)},sort_keys=True)+"\n");out.flush();os.fsync(out.fileno())
    return True
def anchor(path):
    rows=read(path);return {"lines":len(rows),"hash":rows[-1]["hash"] if rows else ""}
def verify(path,saved):
    """The anchored history must still be there; appending after it is fine."""
    rows=read(path);n=saved["lines"]
    if n and (len(rows)<n or rows[n-1]["hash"]!=saved["hash"]):raise ValueError("SHADOW_REFUSED: history before the anchor was cut or rewritten")
    return True
def record_prediction(path,flight,scored,made_at):
    if scored.get("status")!="SCORED":raise ValueError("only scored results are recorded")
    if moment(made_at)>=moment(flight["schedDep"]):raise ValueError("SHADOW_REFUSED: prediction made at or after departure")
    body={"kind":"prediction","id":flight_id(flight),"madeAt":made_at,"schedDep":flight["schedDep"],"schedArr":flight.get("schedArr"),
        "scheduleVersion":flight.get("scheduleVersion"),"liveStatusUsed":bool(scored["liveStatusUsed"]),"models":scored.get("models",{}),"provenance":scored.get("provenance",{}),
        "probabilities":{t:float(v["probability"]) for t,v in scored["targets"].items()},
        "reasons":{t:v["reasons"] for t,v in scored["targets"].items() if v.get("reasons")}}
    def once(rows):
        for r in rows:
            if r["kind"]=="prediction" and (r["id"],r["madeAt"],r.get("models",{}))==(body["id"],made_at,body["models"]):
                if r["probabilities"]!=body["probabilities"]:raise ValueError("SHADOW_REFUSED: a frozen forecast cannot be replaced")
                return False
    return append(path,body,once)
def record_refusal(path,flight,scored,made_at):
    """S3: a request the service refused is kept too, so scorecards can show how often and why. No probabilities are stored."""
    if scored.get("status")=="SCORED":raise ValueError("a scored result is a prediction, not a refusal")
    body={"kind":"refusal","id":flight_id(flight),"madeAt":made_at,"schedDep":flight.get("schedDep"),"reason":str(scored.get("reason","")),
        "refusedBy":{str(k):str(v) for k,v in (scored.get("refusedBy") or {}).items()}}
    def once(rows):
        return not any(r["kind"]=="refusal" and (r["id"],r["madeAt"],r["reason"])==(body["id"],made_at,body["reason"]) for r in rows)
    return append(path,body,once)
def record_outcome(path,flight,known_at,cancelled,departure_delay_minutes=None):
    if moment(known_at)<moment(flight["schedDep"]) and not cancelled:raise ValueError("SHADOW_REFUSED: outcome before departure")
    if not cancelled and departure_delay_minutes is None:raise ValueError("a flown flight needs its departure delay")
    body={"kind":"outcome","id":flight_id(flight),"knownAt":known_at,"cancellation":int(bool(cancelled)),
        "material_60":int(bool(cancelled) or departure_delay_minutes>=60)}
    def once(rows):
        for r in rows:
            if r["kind"]=="outcome" and r["id"]==body["id"]:
                if any(r[t]!=body[t] for t in TARGETS):raise ValueError("SHADOW_REFUSED: conflicting outcome for one flight")
                return False
    return append(path,body,once)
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
