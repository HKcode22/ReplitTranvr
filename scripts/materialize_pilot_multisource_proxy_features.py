#!/usr/bin/env python3
"""Materialize outcome-blind, research-only multi-source flight feature vectors
from genuine BTS scheduled proxies + original team's FAA Parquets + archived
IEM forecast issued segments, all at four horizon ISSUE-time proxies.

Per-flight rows remain LOCAL/EPHEMERAL and MUST NOT be uploaded by CI.
Only SHA, row count and feature-null aggregate manifest may be published.
These are NOT T-minus-certified commercial features, as original flight
schedule version/source receipt/durable and reuse rights aren't proven.
"""
import argparse,hashlib,json,math
from collections import Counter,defaultdict
from datetime import timedelta
from pathlib import Path
from bts_faa_horizon_join import (
    AIRPORTS,FAMILIES,HORIZONS,BUFFER,event_state,plan_state,prepare,
    audit as source_audit,require
)
from iem_taf_asof_candidates import archive as taf_archive,select as taf_select
from weather_archive_probe import local_schedule_utc
import pandas as pd

TAF_CODES={"STL":"KSTL","ORD":"KORD","ATL":"KATL"}
STATE_ACTIVE="SIGNED_ACTIVE_EXPLICIT_ORIGINAL_BOUNDS_PROXY_ONLY"
STATE_NOT="SIGNED_PROGRAM_NOT_APPLICABLE_AT_DEPARTURE"
STATE_CANCELED="LATEST_SIGNED_CANCELLATION_ADVISORY"
STATE_UNKNOWN="UNKNOWN_ORIGINAL_PROGRAM_BOUNDS"
STATE_INVALID="INVALID_ORIGINAL_PROGRAM_BOUNDS"
STATE_PROPOSED="PROPOSED_NOT_CONFIRMED_ACTIVE"
STATE_CONFLICT="CONFLICTING_LATEST_SIGNED_ADVISORIES"
TAF_OK="HISTORICAL_ISSUE_TIME_AND_SEGMENT_PROXY_ONLY"

def numeric_features(states,plan,taf):
    require(set(states)==set(FAMILIES),"Expected four FAA original program families")
    require(isinstance(taf,dict) and "status" in taf,"Archived IEM TAF candidate")
    f={}
    for family in FAMILIES:
        name=family.lower()
        s=states[family]
        require(isinstance(s,str) and s in (
            STATE_ACTIVE,STATE_NOT,STATE_CANCELED,STATE_UNKNOWN,
            STATE_INVALID,STATE_PROPOSED,STATE_CONFLICT,
            "NO_RECORDED_SIGNED_ADVISORY_IN_36H","UNRECOGNIZED_PROGRAM_KIND"),
            "Unknown FAA historical program class; never normalize to no delay")
        # A program with explicitly bounded/deactivated original evidence may
        # be known on this *archival issue-time proxy*; absent original source
        # is NULL, never zero/false normal operation.
        f["faa_"+name+"_signed_active_proxy"]=(
            1 if s==STATE_ACTIVE else 0 if s in (STATE_NOT,STATE_CANCELED) else None)
        f["faa_"+name+"_bounds_unknown"]=(
            1 if s in (STATE_UNKNOWN,STATE_INVALID) else
            0 if s in (STATE_ACTIVE,STATE_NOT,STATE_PROPOSED) else None)
        f["faa_"+name+"_same_signature_conflict"]=(1 if s==STATE_CONFLICT
            else 0 if s in (STATE_ACTIVE,STATE_NOT,STATE_CANCELED,STATE_PROPOSED,
                             STATE_UNKNOWN,STATE_INVALID) else None)
        f["faa_"+name+"_proposed"]=1 if s==STATE_PROPOSED else (
            0 if s in (STATE_ACTIVE,STATE_NOT) else None)
        f["faa_"+name+"_cancel_advisory"]=1 if s==STATE_CANCELED else (
            0 if s in (STATE_ACTIVE,STATE_NOT,STATE_PROPOSED) else None)
    if plan=="PLAN_NAMES_AIRPORT":f["faa_plan_named_origin_proxy"]=1
    elif plan=="LATEST_PLAN_DID_NOT_NAME_AIRPORT":f["faa_plan_named_origin_proxy"]=0
    elif plan=="NO_PUBLISHED_PLAN_IN_18H_PROXY":f["faa_plan_named_origin_proxy"]=None
    else:raise ValueError("Unexpected FAA operations plan state")
    weather=taf.get("featureValues") if taf["status"]==TAF_OK else None
    require(weather is None or isinstance(weather,dict),"Malformed TAF weather features")
    for key,original in [
        ("taf_wind_knots","windKnots"),
        ("taf_gust_knots","windGustKnots"),
        ("taf_visibility_miles_lower_bound","visibilityMilesLowerBound"),
        ("taf_ceiling_ft_proxy","ceilingFeetProxy"),
    ]:
        val=weather.get(original) if weather else None
        require(val is None or type(val) in (int,float) and math.isfinite(val),
                "Invalid finite forecast feature")
        f[key]=val
    f["taf_strict_bounded_issue_proxy"]=1 if weather is not None else None
    return f

def materialize(schedules,manifest,taf_bytes,outdir):
    root=Path("research/model-showdown/round2/data")
    ea=root/"faa_events.parquet";pa=root/"faa_plans.parquet"
    qa=source_audit(schedules,manifest,ea,pa,taf_bytes)
    require(qa["jointFAATafSameScheduledFlightSourceCensus"] is not None
            and qa["chosenSampleRows"]>=10,"Incomplete original source joint study")
    ev=pd.read_parquet(ea);plans=pd.read_parquet(pa)
    events,pg,plan_times,invalid=prepare(ev,plans)
    taf,original=taf_archive(taf_bytes)
    require(original["originalSha256"]==qa["iemTAFOriginalSourceSha256"],
            "Original TAF source SHA changed during feature readback")
    raw=schedules.read_bytes().splitlines()
    require(len(raw)==qa["chosenSampleRows"],"Exact source cohort rows required")
    require(not outdir.exists() and not outdir.is_symlink(),"Only new local ephemeral feature folder")
    outdir.mkdir(parents=True,mode=0o700)
    meta={"schema":"travnr-pilot-bts-team-faa-iem-taf-nonpii-proxy-feature-matrices-v1",
       "status":"SOURCE_BACKED_HISTORICAL_ISSUE_PROXIES_NOT_CUSTOMER_OR_MODEL_TRAINING",
       "selectedScheduleRows":len(raw),
       "officialBtsSourceSha256":qa["originalBtsSourceSha256"],
       "officialBtsFinalScheduleProxySha256":qa["btsProxySha256"],
       "teamFAAOriginalDerivedEventSha256":qa["teammateFAAEventsSha256"],
       "teamFAAOriginalDerivedPlanSha256":qa["teammateFAAPlansSha256"],
       "iemArchivedTAFOriginalSha256":qa["iemTAFOriginalSourceSha256"],
       "sourceUnknownAnomalies":invalid,
       "ambiguousSameSignatureFAAAdvisoriesNeverArbitrarilyChosen":True,
       "horizons":{},
       "originalCommercialRightsVerified":False,
       "originalAirlineScheduleVersionVerified":False,
       "FAAClaimedIssueNotReceiverOrDurableClock":True,
       "IemForecastIssuedClockNotOriginalReceipt":True,
       "noTravelersPNROrFinalBTSOutcomesUsed":True,
       "perFlightSourceVectorsUploadedToGithubActionsArtifacts":False,
       "sourceFeaturesSuitableForQualifiedCommercialTraining":False,
       "modelFitPerformed":False,
       "modelPromotionAllowed":False,"customerReady":False}
    for h in HORIZONS:
        counts=Counter()
        digest=hashlib.sha256()
        private=outdir/(str(h)+"-issue-proxy.jsonl")
        with private.open("x",encoding="utf-8") as fout:
            for ix,line in enumerate(raw):
                obj=json.loads(line)
                require(type(obj)==dict and set(obj)=={
                    "flightDate","origin","scheduledLocalMinute"},
                    "No flight outcome, identifier, tail, traveler or postflight fields")
                require(obj["origin"] in AIRPORTS and
                     type(obj["scheduledLocalMinute"]) is int and
                     obj["flightDate"] in ("2026-04-01","2026-04-02"),
                     "Unapproved original public schedule sample")
                minute=obj["scheduledLocalMinute"]
                require(0<=minute<1440,"Wrong scheduled local clock")
                depart=local_schedule_utc(obj["flightDate"],
                        f"{minute//60:02d}{minute%60:02d}",obj["origin"])
                require(depart is not None,"DST/UTC conversion ambiguous")
                cutoff=depart-timedelta(minutes=h)-BUFFER
                statuses={fam:event_state(events.get((obj["origin"],fam),[]),cutoff,depart)
                          for fam in FAMILIES}
                plan=plan_state(pg,plan_times,obj["origin"],cutoff)
                weather=taf_select(taf,TAF_CODES[obj["origin"]],depart,h)
                f=numeric_features(statuses,plan,weather)
                # Sample ordinal is local-only key, not an external flight ID.
                row={"sampleOrdinal":ix,"horizonMinutes":h,
                     "origin":obj["origin"],"serviceDate":obj["flightDate"],
                     "scheduleFinalPublishedProxyNotOriginalAirlineVersion":True,
                     "faaAndTAFClaimedIssueNotIndependentReceiver":True,
                     "features":f}
                text=json.dumps(row,separators=(",",":"),allow_nan=False)+"\n"
                fout.write(text);digest.update(text.encode())
                for key,val in f.items():
                    counts[key+":PRESENT" if val is not None else key+":MISSING"]+=1
            fout.flush()
        # No absolute source paths, source rows, original schedule timings, or
        # private feature records leak into public aggregate artifact.
        meta["horizons"][str(h)]={
            "rows":len(raw),"privateEphemeralFilename":private.name,
            "privateEphemeralSha256":digest.hexdigest(),
            "featureMissingAndPresentCounts":dict(sorted(counts.items()))}
        require(all(sum(counts.get(key+":"+kind,0) for kind in ("PRESENT","MISSING"))==len(raw)
              for key in {k.split(":")[0] for k in counts}),
              "Per-feature nonmissing denominators source population mismatch")
    return meta

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--schedules",required=True,type=Path)
    p.add_argument("--manifest",required=True,type=Path)
    p.add_argument("--taf",required=True,type=Path)
    p.add_argument("--private-out",required=True,type=Path)
    p.add_argument("--aggregate-out",required=True,type=Path)
    a=p.parse_args()
    require(a.aggregate_out.parent.is_dir() and not a.aggregate_out.exists(),
            "Only a new source-only aggregate report")
    result=materialize(a.schedules,a.manifest,a.taf.read_bytes(),a.private_out)
    a.aggregate_out.write_text(json.dumps(result,indent=2)+"\n")
    print("REAL_BTS_TEAM_FAA_IEM_TAF_FOUR_HORIZON_NONPII_FEATURE_MATRICES",json.dumps({
       "sampleRows":result["selectedScheduleRows"],
       "horizonRows":{h:x["rows"] for h,x in result["horizons"].items()},
       "featureVectorCount":len(result["horizons"])*result["selectedScheduleRows"],
       "sourceRightsVerified":False,"rawFlightRowsUploaded":False,
       "customerReady":False,"modelTrainingPerformed":False}))
if __name__=="__main__":main()
