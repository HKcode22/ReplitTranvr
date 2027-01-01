#!/usr/bin/env python3
"""X78: from one itinerary to an advisor page, using the saved research candidate. Synthetic or consented data only.

Usage: python scripts/pilot_demo.py itinerary.json out.html [--connections table.json]
The itinerary holds flights (airline, number, airports, times with UTC offsets, local departure, miles) and, if
available, a status snapshot. FAA and weather inputs are NOT fetched here; the page says so."""
import argparse,html,json,tempfile
from datetime import datetime
from pathlib import Path
import pilot_live_features as live
import pilot_scoring_service as svc
import pilot_shadow_log as shadow
import pilot_shortlist_page as shortlist_page
from pilot_candidate_scorer import Candidate
MODEL=Path(__file__).resolve().parent.parent/"models/candidates/pilot-x56-material60"
def base_fields(f):
    """Same encoding as the training schedule tokens: month 1-12, Sunday=0, hour of local scheduled departure."""
    local=datetime.fromisoformat(f["localDep"]);hour=local.hour;miles=f.get("miles")
    return {"carrier":f["carrier"],"origin":f["origin"],"dest":f["dest"],"route":f"{f['origin']}-{f['dest']}","month":str(local.month),
        "dow":str((local.weekday()+1)%7),"hour":str(hour),"hourbin":str(hour//4),"distancebin":"missing" if miles is None else str(int(miles)//250)}
def run(itinerary,candidate,log,table=None):
    results=[]
    for f in itinerary["flights"]:
        flight={k:f[k] for k in ("carrier","flight","origin","dest","schedDep","schedArr")}
        request={"asOf":itinerary["asOf"],"snapshotAt":itinerary.get("snapshotAt"),"flight":flight,"base":base_fields(f),
            "snapshot":itinerary.get("snapshot") or [],"statusCoverage":itinerary.get("statusCoverage") or [],"usualInbound":f.get("usualInbound")}
        out=svc.score({"material_60":candidate},request)
        if out["status"]=="SCORED":shadow.record_prediction(log,flight,out,itinerary["asOf"])
        results.append({"flight":f"{f['carrier']} {f['flight']} {f['origin']}-{f['dest']}","score":out})
    connections=[]
    for a,b in zip(itinerary["flights"],itinerary["flights"][1:]):
        if a["dest"]!=b["origin"]:continue
        layover=(live.utc(b["schedDep"])-live.utc(a["schedArr"])).total_seconds()/60
        if not 0<=layover<=360:continue
        entry={"airport":a["dest"],"layoverMinutes":int(layover),"risk":{"status":"NO_SCORE","reason":"no connection table supplied"}}
        if table is not None:
            from pilot_connection_risk import risk
            entry["risk"]=risk(table,a["carrier"],a["origin"],a["dest"],datetime.fromisoformat(a["localArr"]).hour//4,layover)
        connections.append(entry)
    return results,connections
def page(itinerary,results,connections,rows):
    e=html.escape;day=live.utc(itinerary["flights"][0]["schedDep"]).date().isoformat()
    body=shortlist_page.page(rows,day,len(results))
    refused=[f"<li>{e(r['flight'])}: {e(r['score']['reason'])}</li>" for r in results if r["score"]["status"]!="SCORED"]
    lines=[]
    for c in connections:
        r=c["risk"]
        text=(f"about {round(100*r['probability'])}% of similar arrivals were too late (from {r['flights']} flights)" if r["status"]=="ESTIMATE" else f"not estimated: {r['reason']}")
        lines.append(f"<li>{e(c['airport'])}, {c['layoverMinutes']} minutes: {e(text)}</li>")
    extra=("<h2>Connections</h2><ul>"+("".join(lines) or "<li>None</li>")+"</ul><h2>Not scored</h2><ul>"+("".join(refused) or "<li>None</li>")+"</ul>"
        "<p class='note'>FAA notices and weather were not supplied to this demonstration. Accuracy without them has not been shown.</p>")
    return body+extra
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("itinerary",type=Path);a.add_argument("out",type=Path);a.add_argument("--connections",type=Path);x=a.parse_args()
    itinerary=json.loads(x.itinerary.read_text())
    table=None
    if x.connections:
        from pilot_connection_risk import load_table
        table=load_table(x.connections)
    with tempfile.TemporaryDirectory() as t:
        log=Path(t)/"log.jsonl";results,connections=run(itinerary,Candidate(MODEL),log,table)
        x.out.write_text(page(itinerary,results,connections,shadow.read(log)))
    print(json.dumps({"results":results,"connections":connections},indent=2))
