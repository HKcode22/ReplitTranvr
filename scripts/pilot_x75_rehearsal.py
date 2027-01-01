#!/usr/bin/env python3
"""X75: replay real past days through the scoring service and shadow log; compare with the research code.

Status snapshots are rebuilt from BTS as they would have looked 150 minutes before each departure. This checks the
PROGRAM PATH (same inputs, same scores), not a live feed: BTS has no receipt times.
PREREGISTERED: parity holds if at least 99% of flights have a service probability within 0.01 of the research one."""
import argparse,json,tempfile
from datetime import timedelta
from pathlib import Path
import numpy as np,pandas as pd
import pilot_candidate_scorer as scorer
import pilot_live_features as live
import pilot_scoring_service as svc
import pilot_shadow_log as shadow
import pilot_x46_usual_inbound as x46
import pilot_x56_census_candidate as x56
from pilot_six_hub_methistory import source_local_to_utc
from pilot_e04_full_year_rich import TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
DAYS=("2025-09-15","2025-10-08","2025-11-07","2025-11-30","2025-12-19");PER_DAY=400
def hub_time(date,minute,airport):
    return source_local_to_utc(date,f"{minute//60:02d}{minute%60:02d}",airport)
def records(raw,dates):
    """Status legs of the given dates. Departures from hubs are timed at the origin; arrivals into hubs at the destination."""
    r=x46.prepare(raw);r=r[r.FlightDate.isin(dates)];out=[]
    for o in r.itertuples(index=False):
        delay=o.DepDelay if pd.notna(o.DepDelay) else None;late=o.ArrDelay if pd.notna(o.ArrDelay) else None
        elapsed=o.CRSElapsedTime if pd.notna(o.CRSElapsedTime) else None
        departure=arrival=None
        if o.Dest in live.HUBS and pd.notna(o.arr) and elapsed is not None:
            arrival=hub_time(o.FlightDate,int(o.arr),o.Dest)
            if arrival is not None:departure=arrival-timedelta(minutes=float(elapsed))
        if o.Origin in live.HUBS and pd.notna(o.dep):
            departure=hub_time(o.FlightDate,int(o.dep),o.Origin)
            if arrival is None and departure is not None and elapsed is not None:arrival=departure+timedelta(minutes=float(elapsed))
        if departure is None or arrival is None:continue
        out.append({"date":o.FlightDate,"carrier":o.Reporting_Airline,"flight":int(o.Flight_Number_Reporting_Airline),"origin":o.Origin,"dest":o.Dest,"tail":o.Tail_Number if pd.notna(o.Tail_Number) else "",
            "localMinute":None if pd.isna(o.dep) else int(o.dep),"cancelled":bool(o.Cancelled==1),"depDelay":delay,
            "schedDep":departure.isoformat(),"schedArr":arrival.isoformat(),
            "actualDep":"" if o.Cancelled==1 or delay is None else (departure+timedelta(minutes=float(delay))).isoformat(),
            "actualArr":"" if o.Cancelled==1 or late is None else (arrival+timedelta(minutes=float(late))).isoformat()})
    return out
def as_of_view(legs,when):
    """Hide every time that had not happened yet."""
    text=when.isoformat()
    return [{**r,"actualDep":r["actualDep"] if r["actualDep"] and r["actualDep"]<=text else "","actualArr":r["actualArr"] if r["actualArr"] and r["actualArr"]<=text else "",
             "cancelled":False} for r in legs]
def replay_day(day,rows,legs,table,candidates,research,log):
    """rows: matrix rows of one date with the flight number. research: {target: Series of research probabilities}."""
    today=[r for r in legs if r["date"]==day];index={(r["carrier"],r["origin"],r["dest"],r["localMinute"]):r for r in today};diffs={t:[] for t in candidates};skipped=0
    fields=next(iter(candidates.values())).m["referenceColumns"]
    for i,row in rows.iterrows():
        leg=index.get((row.carrier,row.origin,row.dest,int(row.localMinute)))
        if leg is None:skipped+=1;continue
        decision=live.utc(leg["schedDep"])-timedelta(minutes=live.CUTOFF);key=f"{leg['carrier']}{leg['flight']}|{leg['origin']}|{leg['dest']}"
        usual=table["table"].get(key) or {}
        flight={k:leg[k] for k in ("date","carrier","flight","origin","dest","schedDep","schedArr")}
        request={"asOf":decision.isoformat(),"snapshotAt":decision.isoformat(),"flight":flight,"base":{k:(None if pd.isna(row[k]) else row[k]) for k in fields},
            "snapshot":as_of_view(today,decision),"usualInbound":{**usual,"historyThrough":table["historyThrough"]} if usual else {}}
        out=svc.score(candidates,request)
        if out["status"]!="SCORED":skipped+=1;continue
        shadow.record_prediction(log,flight,out,decision.isoformat())
        if leg["cancelled"] or leg["depDelay"] is not None:
            shadow.record_outcome(log,flight,(live.utc(leg["schedDep"])+timedelta(days=2)).isoformat(),leg["cancelled"],leg["depDelay"])
        for t in candidates:diffs[t].append(abs(out["targets"][t]["probability"]-float(research[t].loc[i])))
    return diffs,skipped
def run(matrix,models,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X75_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();candidates={t:scorer.Candidate(models/t) for t in TARGETS}
    frames={}
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            if month>=8:frames[month]=raw
            census.append(x56.census_rows(raw));yield raw
    census=[];usual_features=x46.join(m,x46.build(months()));today_features=x56.census_features(pd.concat(census,ignore_index=True),m)
    full=pd.concat([m,today_features,usual_features],axis=1);recent=pd.concat(frames.values(),ignore_index=True);results={}
    for day in DAYS:
        rows=m[m.date==day].iloc[:PER_DAY];before=[(pd.Timestamp(day)-pd.Timedelta(days=k)).strftime("%Y-%m-%d") for k in range(1,15)]
        legs=records(recent,[day,*before]);table=live.usual_table(legs,before[0])
        research={t:pd.Series(c.score(full.loc[rows.index]).probability.to_numpy(),index=rows.index) for t,c in candidates.items()}
        log=out/f"shadow-{day}.jsonl";diffs,skipped=replay_day(day,rows,legs,table,candidates,research,log);frozen=shadow.read(log)
        results[day]={"flights":len(rows),"skipped":skipped,"parity":{t:{"within001":float(np.mean(np.asarray(v)<=.01)),"median":float(np.median(v)),"p99":float(np.quantile(v,.99)),"max":float(max(v))} for t,v in diffs.items() if v},
            "drift":{t:shadow.drift(frozen,t) for t in candidates},"top5":{t:shadow.shortlist(frozen,t,day,5) for t in candidates}}
        print("X75_DAY",day,results[day]["parity"],skipped,flush=True)
    holds=bool(all(p["within001"]>=.99 for r in results.values() for p in r["parity"].values()))
    write(out/"report.json",{"schema":"travnr-x75-rehearsal-v1","days":results,"parityHolds":holds,"liveFeed":False,"customerReady":False})
    print("X75_RESULT",holds,flush=True)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("models",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.models,x.out)
