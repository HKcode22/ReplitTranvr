#!/usr/bin/env python3
"""Join the existing actual public BTS schedule proxy to real committed FAA
historical ATCSCC *derived* Parquets, at T-24/T-6/T-2/T-90m.

This is SOURCE COVERAGE / FEATURE READINESS ONLY, never a trained model:
BTS 'scheduled' date/time is a FINAL-PUBLISHED schedule version, FAA issue
signature is NOT original network received/durable, and 30min buffer is a
PROXY, not a commercial timing right. No label, tail, ID, PNR or flight row
is returned in the aggregate audit. Unknown FAA program intervals are NEVER
replaced by fabricated 3-hour duration or treated as zero delay.
"""
import argparse
import hashlib
import json
from bisect import bisect_right
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from weather_archive_probe import local_schedule_utc

AIRPORTS = ("STL", "ORD", "ATL")
FAMILIES = ("GS", "GDP", "ARR", "SCH")
HORIZONS = (1440, 360, 120, 90)
BUFFER = timedelta(minutes=30)
LOOKBACK = timedelta(hours=36)
UTC = timezone.utc

def require(ok, why):
    if not ok: raise ValueError("BTS_FAA_ASOF_ARCHIVE_REFUSED: "+why)

def valid_datetime(x):
    if x is None or str(x) in ("None", "NaT"): return None
    try:
        import pandas as pd
        t = pd.Timestamp(x)
        if pd.isna(t): return None
        if t.tzinfo is None: t = t.tz_localize("UTC")
        return t.tz_convert("UTC").to_pydatetime()
    except (ValueError,TypeError,OverflowError): return None

def prepare(events, plans):
    require({'sig','apt','fam','kind','start','end'}.issubset(events.columns)
            and {'sig','apt','lvl'}.issubset(plans.columns), "Real FAA Parquet schema")
    groups=defaultdict(list)
    invalid=Counter()
    for r in events.itertuples(index=False):
        airport=str(r.apt); fam=str(r.fam)
        if airport not in AIRPORTS or fam not in FAMILIES: continue
        issued=valid_datetime(r.sig)
        if issued is None:
            invalid["INVALID_EVENT_ISSUE"]+=1; continue
        start,end=valid_datetime(r.start),valid_datetime(r.end)
        if start is not None and end is not None and end<=start:
            invalid["INVALID_EVENT_INTERVAL"]+=1
        groups[(airport,fam)].append((issued,str(r.kind),start,end))
    for k in groups: groups[k].sort(key=lambda x:x[0])
    pgroup=defaultdict(list); all_plan_times=set()
    for r in plans.itertuples(index=False):
        issued=valid_datetime(r.sig)
        if issued is None:invalid["INVALID_PLAN_ISSUE"]+=1;continue
        all_plan_times.add(issued)
        if str(r.apt) in AIRPORTS:
            pgroup[str(r.apt)].append((issued,int(r.lvl)))
    for k in pgroup:pgroup[k].sort(key=lambda x:x[0])
    return groups,pgroup,sorted(all_plan_times),dict(invalid)

def event_state(entries, cutoff, depart):
    """The latest signed event state for one airport and program family.
    A missing/old/unknown interval cannot be misclassified as proof of no ATC
    restrictions. Cancellation/proposed are separate, not active-program truth.
    """
    eligible=[r for r in entries if cutoff-LOOKBACK<=r[0]<=cutoff]
    if not eligible:return "NO_RECORDED_SIGNED_ADVISORY_IN_36H"
    latest=max(r[0] for r in eligible)
    same_signature=[r for r in eligible if r[0]==latest]
    # Advisory IDs are NOT retained in the original team's derived Parquet.
    # Two distinct actions in the same minute must not acquire an arbitrary
    # truth value from Parquet row order (e.g. "on" versus "cnx"). Exact
    # duplicated derived rows are benign; contradictory rows fail closed.
    if len({(r[1],r[2],r[3]) for r in same_signature})>1:
        return "CONFLICTING_LATEST_SIGNED_ADVISORIES"
    issued,kind,start,end=same_signature[0]
    if kind=="cnx":return "LATEST_SIGNED_CANCELLATION_ADVISORY"
    if kind not in ("on","prop"):return "UNRECOGNIZED_PROGRAM_KIND"
    if start is None or end is None:return "UNKNOWN_ORIGINAL_PROGRAM_BOUNDS"
    if end<=start:return "INVALID_ORIGINAL_PROGRAM_BOUNDS"
    if not(start<=depart<end):return "SIGNED_PROGRAM_NOT_APPLICABLE_AT_DEPARTURE"
    if kind=="prop":return "PROPOSED_NOT_CONFIRMED_ACTIVE"
    return "SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY"

def plan_state(pgroup, times, airport, cutoff):
    eligible=[t for t in times if cutoff-timedelta(hours=18)<=t<=cutoff]
    if not eligible:return "NO_PUBLISHED_PLAN_IN_18H_PROXY"
    latest=max(eligible)
    applicable=[lvl for sig,lvl in pgroup.get(airport,[]) if sig==latest]
    return "PLAN_NAMES_AIRPORT" if applicable else "LATEST_PLAN_DID_NOT_NAME_AIRPORT"

def audit(schedule_file,manifest_file,event_path,plan_path,taf_source_bytes=None):
    import pandas as pd
    meta=json.loads(manifest_file.read_text())
    require(meta.get("schema")=="travnr-pilot-bts-taf-schedule-proxy-export-v1"
      and meta.get("status")=="FINAL_PUBLISHED_BTS_SCHEDULE_PROXY_NOT_AUTHENTIC_ISSUE_TIME"
      and meta.get("selectedDays")==["2026-04-01","2026-04-02"]
      and meta.get("sourceScheduleIssueTimeProven") is False
      and meta.get("sourceArchiveTailOrOutcomeExported") is False
      and meta.get("flightIdentifiersExported") is False
      and meta.get("customerReady") is False
      and meta.get("selectionBeforeOutcomeInspection") is True,
      "Unapproved BTS original-source schedule-proxy role")
    raw=schedule_file.read_bytes()
    require(hashlib.sha256(raw).hexdigest()==meta.get("dataSha256"),
            "Schedule proxy digest/source data mismatch")
    require(len(raw)<1_500_000,"Bounded flight proxy rows")
    require(event_path.is_file() and plan_path.is_file(),"Original real FAA derived Parquet missing")
    events=pd.read_parquet(event_path)
    plans=pd.read_parquet(plan_path)
    groups,pgroup,plan_times,invalid=prepare(events,plans)
    if taf_source_bytes is not None:
        from iem_taf_asof_candidates import archive,select
        taf_groups,taf_meta=archive(taf_source_bytes)
        taf_code={"STL":"KSTL","ORD":"KORD","ATL":"KATL"}
    else:
        taf_groups=None;taf_meta=None
    joint={str(h):Counter() for h in HORIZONS}
    horizons={str(h):{"programStates":Counter(),"planStates":Counter(),"airport":defaultdict(Counter)} for h in HORIZONS}
    airports=Counter(); n=0
    for line in raw.splitlines():
        row=json.loads(line)
        require(type(row)==dict and set(row)=={'flightDate','origin','scheduledLocalMinute'},
                "Unexpected actual postflight, private or identity fields")
        day,airport,minute=(row[k] for k in ('flightDate','origin','scheduledLocalMinute'))
        require(type(day)==str and day in ("2026-04-01","2026-04-02")
                and date.fromisoformat(day).isoformat()==day
                and airport in AIRPORTS and type(minute)==int and 0<=minute<1440,
                "Invalid safe public BTS scheduled date/airport/minute")
        utc=local_schedule_utc(day,f"{minute//60:02d}{minute%60:02d}",airport)
        require(utc is not None and utc.tzinfo is not None,
                "Unknown or ambiguous origin scheduled local time/UTC")
        for h in HORIZONS:
            cutoff=utc-timedelta(minutes=h)-BUFFER
            hs=horizons[str(h)]
            any_active=False;any_unknown=False;any_conflict=False
            for family in FAMILIES:
                state=event_state(groups.get((airport,family),[]),cutoff,utc)
                hs["programStates"][family+":"+state]+=1
                if state=="SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY":any_active=True
                if state in ("UNKNOWN_ORIGINAL_PROGRAM_BOUNDS","INVALID_ORIGINAL_PROGRAM_BOUNDS"):
                    any_unknown=True
                if state=="CONFLICTING_LATEST_SIGNED_ADVISORIES":
                    any_conflict=True
            ps=plan_state(pgroup,plan_times,airport,cutoff)
            hs["planStates"][ps]+=1
            hs["airport"][airport]["scheduledProxyCount"]+=1
            hs["airport"][airport]["anyExplicitSignedApplicableProgram"]+=int(any_active)
            hs["airport"][airport]["anyUnknownOriginalProgramBounds"]+=int(any_unknown)
            hs["airport"][airport]["anyConflictingLatestSignedAdvisories"]+=int(any_conflict)
            hs["airport"][airport]["planNamedAirport"]+=int(ps=="PLAN_NAMES_AIRPORT")
            if taf_groups is not None:
                taf=select(taf_groups,taf_code[airport],utc,h)
                has_taf=taf["status"]=="HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY"
                # An actual FAA active advisory is a scarce positive operational
                # signal, not broad airport status coverage; unknown FAA bounds
                # remain unknown rather than a normal/no-FAA statement.
                key=("TAF_EXPLICIT_BOUNDED_PROXY" if has_taf
                     else "TAF_MISSING_OR_AMBIGUOUS")+(
                     "__FAA_EXPLICIT_ACTIVE_SIGNED" if any_active else
                     "__FAA_CONFLICTING_LATEST_SIGNED" if any_conflict else
                     "__FAA_UNKNOWN_BOUNDS" if any_unknown else
                     "__FAA_NO_EXPLICIT_ACTIVE_SOURCE")
                joint[str(h)][key]+=1
        airports[airport]+=1;n+=1
    require(n>=10 and n==meta["selectedTwoDayThreeAirportRows"]
          and dict(airports)=={k:v for k,v in meta["byAirport"].items() if v>0},
          "Wrong proxy source schedule sample or airport population")
    for h,hs in horizons.items():
        if taf_groups is not None:
            require(sum(joint[h].values())==n,
                    "Combined FAA-TAF actual flight proxy denominators disagree")
        require(sum(hs["programStates"].values())==4*n and
                sum(hs["planStates"].values())==n,
                "Flight source horizon/family denominator mismatch")
    report={
      "schema":"travnr-pilot-original-mahid-faa-bts-schedule-horizon-coverage-v1",
      "status":"REAL_PEER_FAA_DERIVED_SNAPSHOT_X_FINAL_BTS_SCHEDULE_PROXY_NOT_TMINUS_RECEIPT",
      "originalBtsSourceSha256":meta["originalSourceSha256"],
      "btsProxySha256":meta["dataSha256"],
      "teammateFAAEventsSha256":hashlib.sha256(event_path.read_bytes()).hexdigest(),
      "teammateFAAPlansSha256":hashlib.sha256(plan_path.read_bytes()).hexdigest(),
      "derivedOriginalFAAEventRows":len(events),"derivedOriginalFAAPlanRows":len(plans),
      "chosenSampleRows":n,"airports":dict(airports),
      "horizons":{h:{"programStates":dict(sorted(s["programStates"].items())),
                     "planStates":dict(sorted(s["planStates"].items())),
                     "airport":{a:dict(sorted(v.items())) for a,v in sorted(s["airport"].items())}}
                   for h,s in horizons.items()},
      "sourceParseAnomalies":invalid,
      "sameMinuteConflictingFAAAdvisoryStateIsUnknown":True,
      "jointFAATafSameScheduledFlightSourceCensus":{
          h:dict(sorted(c.items())) for h,c in joint.items()} if taf_groups is not None else None,
      "iemTAFOriginalSourceSha256":taf_meta["originalSha256"] if taf_meta else None,
      "archivedFAASignatureVsTAFIssuanceOnly":True,
      "jointFeatureSourceReceiptQualified":False,
      "unknownBoundsNeverImputedAsRealThreeHourFAAProgram":True,
      "missingAdvisoryNotAssertedAsNoRestriction":True,
      "sourceClaimedFAAOriginalIssueSignatureNotActualReceiver":True,
      "fixedResearchBufferMinutesNotReceiptProof":30,
      "finalPublishedBTSScheduleVersionNotAsOf":True,
      "noFlightIdentityOrOutcomeOrTailInspected":True,
      "sameSampleAsOtherOriginalBtsTAFStudy":True,
      "independentFAAOriginalBodyToEveryFeatureRowJoinProven":False,
      "sourceCommercialUseRightsVerified":False,
      "modelTrainingPerformed":False,"futureEvaluationPerformed":False,
      "customerReady":False,"modelPromotionAllowed":False}
    return report

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--schedules",required=True,type=Path)
    p.add_argument("--manifest",required=True,type=Path)
    p.add_argument("--out",required=True,type=Path)
    p.add_argument("--taf",required=False,type=Path)
    a=p.parse_args()
    require(a.out.parent.is_dir() and not a.out.exists(),"Only a new aggregate report")
    root=Path("research/model-showdown/round2/data")
    r=audit(a.schedules,a.manifest,root/"faa_events.parquet",root/"faa_plans.parquet",
            a.taf.read_bytes() if a.taf else None)
    a.out.write_text(json.dumps(r,indent=2)+"\n")
    print("REAL_BTS_SAMPLE_X_PEER_FAA_FOUR_HORIZON_SOURCE_COVERAGE",json.dumps({
        "rows":r["chosenSampleRows"],
        "airports":r["airports"],
        "jointFAATafSameScheduledFlightCensus":r["jointFAATafSameScheduledFlightSourceCensus"],
        "byHorizon":{h:{"plan":v["planStates"],
                   "airport":v["airport"]} for h,v in r["horizons"].items()},
        "originalSourceReceiptAtFlightCutoffVerified":False,
        "customerReady":False}))
if __name__=="__main__": main()
