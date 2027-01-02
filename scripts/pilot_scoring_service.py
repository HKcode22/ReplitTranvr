#!/usr/bin/env python3
"""X53: private scoring endpoint around a saved X47/X56 candidate. Loopback only, research only.

POST /score  {"asOf": ISO time, "flight": {carrier, flight, origin, dest, schedDep, schedArr},
              "base": {the nine schedule categories plus any FAA/weather values the caller has},
              "snapshotAt": ISO time the status was pulled, "snapshot": [flight status records, see pilot_live_features],
              "statusCoverage": [airports whose flights the snapshot lists completely],
              "taf": {airport: forecast CSV text} (only for models trained with forecasts),
              "usualInbound": {"name","share","historyThrough"}}   (see pilot_live_features.usual_table)
It refuses to score (status NO_SCORE with a reason) rather than guess. Live status inputs are used only when the
snapshot was pulled no earlier than 150 minutes before departure (the point the model was built for) and is at most
MAX_SNAPSHOT_AGE minutes old at asOf; otherwise the reference model answers and says why. Nothing is sent to a traveler and nothing is stored."""
import argparse,hashlib,json
from datetime import timedelta
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import pandas as pd
import pilot_live_features as live
import pilot_portable_features as portable
import pilot_forecast_features as forecasts
MAX_BODY=2_000_000
MAX_SNAPSHOT_AGE=30   # X48/X56: status two hours older loses the proven gain; 30 minutes is a caution, not a measurement
def no_score(reason):return {"status":"NO_SCORE","reason":reason}
INPUT_GROUPS={"weather":("wx_","trend_","peer_wx_","dest_wx_","dest_trend_"),"FAA notice":("retained_","net_faa_")}
def missing_groups(model,row):
    """Groups the model was trained with that this flight has none of. Blank groups made scores far too high."""
    out=[]
    for name,prefixes in INPUT_GROUPS.items():
        columns=[c for c in model.m["referenceColumns"] if c.startswith(prefixes)]
        if columns and not row.reindex(columns=columns).notna().iloc[0].any():out.append(name)
    return out
def explain(model,row):
    """X70 reasons. An input the reason module cannot place leaves the score intact and says why."""
    try:
        from pilot_score_reasons import reasons
        return {"reasons":reasons(model,row)[0]}
    except ValueError:return {"reasons":[],"reasonsUnavailable":True}
def score(candidates,request):
    try:
        flight=request["flight"];base=dict(request["base"]);departure=live.utc(flight["schedDep"]);as_of=live.utc(request["asOf"])
        if departure is None or as_of is None:return no_score("schedDep and asOf are required")
        fields=next(iter(candidates.values())).m["categoricalFields"]
        kinds={m.m.get("featureSet","SIX_HUB") for m in candidates.values()}
        if len(kinds)!=1:return no_score("models with different inputs cannot be served together")
        is_portable=kinds=={"PORTABLE"}
        horizons={m.m.get("horizon","T150") for m in candidates.values()}
        if len(horizons)!=1:return no_score("models with different horizons cannot be served together")
        minutes=live.HORIZONS[next(iter(horizons))]
        if is_portable and minutes!=live.CUTOFF:return no_score("the all-airport inputs exist only for the 150 minute horizon")
        if is_portable:base=portable.base_fields(flight)   # derived here so the training encoding is always used
        missing=[k for k in fields if base.get(k) in (None,"")]
        if missing:return no_score("missing schedule fields: "+", ".join(missing))
        if any(str(base[k])!=str(flight[k]) for k in ("carrier","origin","dest")) or base["route"]!=f"{flight['origin']}-{flight['dest']}":
            return no_score("schedule fields do not match the flight")
        if not is_portable and flight["origin"] not in live.HUBS:return no_score("origin is outside the six hubs the model was built on")
        if as_of>=departure:return no_score("flight is at or past scheduled departure")
        snapshot=request.get("snapshot") or [];pulled=live.utc(request.get("snapshotAt"));why=None;stale_table=False;dropped=0
        if not snapshot:why="no status snapshot"
        elif pulled is None:why="snapshot has no pull time"
        elif pulled>as_of:why="snapshot is dated after asOf"
        elif pulled<departure-timedelta(minutes=minutes):why="snapshot was pulled too early for this flight"
        elif as_of-pulled>timedelta(minutes=MAX_SNAPSHOT_AGE):why="snapshot is stale"
        if why is None:
            covered=[str(a) for a in (request.get("statusCoverage") or [])]
            try:snapshot,dropped=live.clean(snapshot,pulled)
            except ValueError as error:return no_score("status snapshot refused: "+str(error))
            usual=request.get("usualInbound") or {}
            if usual and not live.table_is_current(usual.get("historyThrough"),departure):usual={};stale_table=True
            if is_portable:base.update(portable.features(flight,snapshot,usual,covered))
            else:
                base.update(live.same_day(flight,snapshot,covered,minutes))
                base.update(live.usual_inbound(flight,snapshot,usual.get("name"),usual.get("share",float("nan")),covered,minutes))
        elif any(k.startswith(("today_","usual_")) for k in base):return no_score("live status inputs may not be supplied directly")
        if any("_full_taf_" in k for k in base):return no_score("forecast inputs may not be supplied directly")
        if any(forecasts.uses_forecasts(m) for m in candidates.values()):
            base.update(forecasts.features(flight,request.get("taf") or {},as_of,minutes))
            if base["origin_full_taf_available"]!=1.:return no_score("no usable origin airport forecast; this model has not been tested without one")
        seen=next(iter(candidates.values())).m["categories"]
        unseen=[k for k in ("carrier","origin","dest") if str(base[k]) not in seen[k]]   # international airports are not in BTS data
        if unseen:return no_score("never seen in training: "+", ".join(f"{k} {base[k]}" for k in unseen))
        row=pd.DataFrame([base])
        evidence={c for m in candidates.values() for c in m.m.get("liveStatusColumns",[]) if c!="usual_found"}
        if why is None and evidence and not row.reindex(columns=sorted(evidence)).notna().iloc[0].any():why="snapshot holds no status that bears on this flight"
        for model in candidates.values():
            absent=missing_groups(model,row)
            if absent:return no_score("no "+" and no ".join(absent)+" inputs; this model has not been tested without them")
        out={"status":"SCORED","asOf":request["asOf"],"liveStatusUsed":False,"liveStatusSkipped":why,"usualInboundSkipped":stale_table,"statusRecordsDropped":dropped,"unknownCategories":[],"targets":{},
            "researchOnly":True,"customerAlert":False,
            "provenance":{"horizonMinutes":round((departure-as_of).total_seconds()/60,1),"snapshotAt":request.get("snapshotAt") if why is None else None,
                "snapshotSha256":hashlib.sha256(json.dumps(snapshot,sort_keys=True,default=str).encode()).hexdigest() if why is None else None,
                "statusCoverage":sorted(str(a) for a in (request.get("statusCoverage") or [])),"usualInboundThrough":(request.get("usualInbound") or {}).get("historyThrough")},
            "modelHorizonMinutes":minutes,
            "models":{t:getattr(m,"fingerprint",None) for t,m in candidates.items()}}
        for target,model in candidates.items():
            r=model.score(row).iloc[0];used=r.model=="CANDIDATE";out["liveStatusUsed"]|=bool(used)
            columns=model.m["candidateColumns" if used else "referenceColumns"]
            out["targets"][target]={"probability":float(r.probability),"model":r.model,
                "inputsPresentShare":float(row.reindex(columns=columns).notna().iloc[0].mean())}
            if used:out["targets"][target].update(explain(model,row))
            # X95: cancellation scores are weak and uneven across groups; they order flights but are not a trusted chance.
            if target=="cancellation":out["targets"][target]["use"]="RANKING_ONLY"
        cats=next(iter(candidates.values())).m["categories"]
        out["unknownCategories"]=sorted(k for k in fields if str(base[k]) not in cats[k])
        return out
    except (KeyError,TypeError,ValueError,AttributeError) as error:
        return no_score("invalid request: "+type(error).__name__)
def score_routed(sets,request):
    """A3b: several model sets, richest first. A set that used live status wins; otherwise the first that can score.
    Which set answered, and why the others did not, is always reported. This order is a design choice, not a measurement."""
    results=[(name,score(candidates,request)) for name,candidates in sets]
    scored=[(n,r) for n,r in results if r["status"]=="SCORED"]
    refused={n:r["reason"] for n,r in results if r["status"]!="SCORED"}
    if not scored:return {**no_score("no model set can score this flight"),"refusedBy":refused}
    ranked=sorted(scored,key=lambda nr:not nr[1]["liveStatusUsed"])   # stable: keeps the richest-first order
    name,first=ranked[0];out={**first,"targets":{},"models":{},"modelSet":name,"refusedBy":refused}
    for n,r in ranked:
        for target,value in r.get("targets",{}).items():
            if target not in out["targets"]:
                out["targets"][target]={**value,"modelSet":n};out["models"][target]=r.get("models",{}).get(target)
    return out
def handler(candidates):
    class Handler(BaseHTTPRequestHandler):
        timeout=10   # a slow or silent client cannot hold a thread open
        def reply(self,code,body):
            data=json.dumps(body).encode();self.send_response(code);self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(data)));self.send_header("Cache-Control","no-store");self.end_headers();self.wfile.write(data)
        def do_POST(self):
            # A browser page cannot send this content type cross-site without a preflight, which is never answered.
            host=(self.headers.get("Host") or "").rsplit(":",1)[0]
            if self.path!="/score" or host not in ("127.0.0.1","localhost") or self.headers.get("Content-Type")!="application/json":return self.reply(404,no_score("not found"))
            try:
                length=int(self.headers.get("Content-Length") or 0)
                if not 0<length<=MAX_BODY:return self.reply(413,no_score("request size"))
                request=json.loads(self.rfile.read(length))
            except ValueError:return self.reply(400,no_score("invalid JSON"))
            self.reply(200,score_routed(candidates,request) if isinstance(candidates,list) else score(candidates,request))
        def log_message(self,*args):pass   # request content is never logged
    return Handler
def load_sets(folders):
    """Group model folders by their input set; six-hub sets come before the portable set."""
    from pilot_candidate_scorer import Candidate
    sets={}
    for f in folders:
        model=Candidate(f);name=model.m.get("featureSet","SIX_HUB");horizon=model.m.get("horizon","T150")
        sets.setdefault(name if horizon=="T150" else f"{name}_{horizon}",{})[model.m["target"]]=model
    order=("SIX_HUB_FORECAST","SIX_HUB","SIX_HUB_NO_FAA","SIX_HUB_STATUS","PORTABLE")   # richest inputs first
    def rank(item):
        name=item[0];early=name.endswith("_T390");name=name.removesuffix("_T390")   # the later look ranks before the early one
        return (early,order.index(name) if name in order else len(order))
    return sorted(sets.items(),key=rank)
def serve(folders,port=0):
    sets=load_sets(folders)
    return ThreadingHTTPServer(("127.0.0.1",port),handler(sets if len(sets)>1 else sets[0][1]))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("folders",nargs="+",type=Path);a.add_argument("--port",type=int,default=8765);x=a.parse_args()
    serve(x.folders,x.port).serve_forever()
