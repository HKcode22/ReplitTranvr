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
MODELS=Path(__file__).resolve().parent.parent/"models/candidates"
FOLDERS=("pilot-x71-forecast-material60","pilot-x56-material60","pilot-x81-runnable-material60","pilot-x81-runnable-cancellation")   # richest first; the service routes
def base_fields(f):
    """Same encoding as the training schedule tokens: month 1-12, Sunday=0, hour of local scheduled departure."""
    local=datetime.fromisoformat(f["localDep"]);hour=local.hour;miles=f.get("miles")
    return {"carrier":f["carrier"],"origin":f["origin"],"dest":f["dest"],"route":f"{f['origin']}-{f['dest']}","month":str(local.month),
        "dow":str((local.weekday()+1)%7),"hour":str(hour),"hourbin":str(hour//4),"distancebin":"missing" if miles is None else str(int(miles)//250)}
def run(itinerary,sets,log,table=None):
    results=[]
    for f in itinerary["flights"]:
        flight={k:f[k] for k in ("carrier","flight","origin","dest","schedDep","schedArr")}
        request={"asOf":itinerary["asOf"],"snapshotAt":itinerary.get("snapshotAt"),"flight":flight,"base":base_fields(f),
            "snapshot":itinerary.get("snapshot") or [],"statusCoverage":itinerary.get("statusCoverage") or [],"usualInbound":f.get("usualInbound")}
        out=svc.score_routed(sets,request)
        if out["status"]=="SCORED":shadow.record_prediction(log,flight,out,itinerary["asOf"])
        else:shadow.record_refusal(log,flight,out,itinerary["asOf"])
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
    used=sorted({f"{r['flight']}: model set {r['score']['modelSet']}"+(" with live status" if r["score"]["liveStatusUsed"] else " from the schedule only") for r in results if r["score"]["status"]=="SCORED"})
    extra=("<h2>Which model answered</h2><ul>"+("".join(f"<li>{e(u)}</li>" for u in used) or "<li>None</li>")+"</ul><h2>Connections</h2><ul>"+("".join(lines) or "<li>None</li>")+"</ul><h2>Not scored</h2><ul>"+("".join(refused) or "<li>None</li>")+"</ul>"
        "<p class='note'>Research demonstration on made-up flights. FAA notices and weather were not supplied, so models trained without them answer. Nothing here was checked against a live feed.</p>")
    return body+extra
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("itinerary",type=Path);a.add_argument("out",type=Path);a.add_argument("--connections",type=Path);x=a.parse_args()
    itinerary=json.loads(x.itinerary.read_text())
    from pilot_connection_risk import load_table
    table=load_table(x.connections or MODELS/"pilot-x65-connection"/"table.json")
    with tempfile.TemporaryDirectory() as t:
        log=Path(t)/"log.jsonl";results,connections=run(itinerary,svc.load_sets([MODELS/f for f in FOLDERS]),log,table)
        x.out.write_text(page(itinerary,results,connections,shadow.read(log)))
    print(json.dumps({"results":results,"connections":connections},indent=2))
