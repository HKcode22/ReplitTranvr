#!/usr/bin/env python3
"""T7 scorecards from the service's prediction logs (shadow-*.jsonl: one 'prediction' line and one later 'outcome' line per flight).

By route and by origin: flights, mean predicted chance, observed rate, Brier. Input coverage: how often live status was used
and how often the usual-inbound-flight input was present. Refused requests: counted from 'refusal' lines (S3); older logs have none. Small routes are flagged, never hidden.

Usage: python scripts/pilot_scorecards.py LOG_DIR TARGET [OUT.json]"""
import collections,json,sys
from pathlib import Path
SMALL=30

def read(folder):
    predictions,outcomes={},{}
    read.refusals=[]
    for path in sorted(Path(folder).glob("shadow-*.jsonl")):
        for line in path.read_text().splitlines():
            if not line.strip():continue
            r=json.loads(line)
            if r.get("kind")=="prediction":predictions[r["id"]]=r
            elif r.get("kind")=="outcome":outcomes[r["id"]]=r
            elif r.get("kind")=="refusal":read.refusals.append(r)
    return predictions,outcomes

def card(rows):
    n=len(rows);p=[x[0] for x in rows];y=[x[1] for x in rows]
    return {"flights":n,"meanPredicted":sum(p)/n,"observedRate":sum(y)/n,"brier":sum((a-b)**2 for a,b in zip(p,y))/n,"small":n<SMALL}

def build(folder,target):
    predictions,outcomes=read(folder)
    routes=collections.defaultdict(list);origins=collections.defaultdict(list);live=inbound=total=0
    for i,pr in predictions.items():
        o=outcomes.get(i)
        if o is None or target not in pr.get("probabilities",{}) or o.get(target) is None:continue
        row=(pr["probabilities"][target],float(o[target]));_,_,origin,dest,_=i.split("|",4)
        routes[f"{origin}-{dest}"].append(row);origins[origin].append(row);total+=1
        live+=bool(pr.get("liveStatusUsed"));inbound+=pr.get("provenance",{}).get("usualInboundThrough") is not None
    return {"schema":"travnr-scorecards-v1","target":target,"flights":total,
            "unmatchedPredictions":len(predictions)-total,
            "coverage":{"liveStatusUsed":live/total if total else None,"usualInboundPresent":inbound/total if total else None},
            "refusedRequests":{"count":len(read.refusals),"byReason":dict(collections.Counter(r["reason"] for r in read.refusals))},
            "byOrigin":{k:card(v) for k,v in sorted(origins.items())},
            "byRoute":{k:card(v) for k,v in sorted(routes.items(),key=lambda kv:-len(kv[1]))}}

if __name__=="__main__":
    out=build(sys.argv[1],sys.argv[2])
    if len(sys.argv)>3:Path(sys.argv[3]).write_text(json.dumps(out,indent=1))
    worst=sorted(((v["brier"],k) for k,v in out["byRoute"].items() if not v["small"]),reverse=True)[:3]
    print("SCORECARD",json.dumps({"flights":out["flights"],"coverage":out["coverage"],"routes":len(out["byRoute"]),"worstBrierRoutes":worst}))
