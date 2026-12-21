#!/usr/bin/env python3
"""Cross-check original FAA source SHA/claimed send times against peer's committed
derived FAA event/plan Parquet. Never infer historical source receipt or rights.
Only the three fixed original ATCSCC examples are used. Does not train a model.
"""
import argparse
import hashlib
import json
from pathlib import Path

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def reconcile(originals, events, plans, event_path, plan_path):
    import pandas as pd
    if originals.get("status")!="REAL_FAA_ARCHIVE_ORIGINALS_RETRIEVED_NOW_NOT_ASOF_RECEIPTS":
        raise ValueError("No verified original FAA HTTP source")
    if len(originals.get("originals",[]))!=3:
        raise ValueError("Three FAA source originals required")
    required={"sig","apt","fam","kind"}
    if not required.issubset(events.columns) or not {"sig","apt","lvl"}.issubset(plans.columns):
        raise ValueError("Original peer FAA derived columns not preserved")
    e_times=pd.to_datetime(events.sig,utc=True,errors="coerce")
    p_times=pd.to_datetime(plans.sig,utc=True,errors="coerce")
    rows=[]
    for original in originals["originals"]:
        issued=pd.Timestamp(original["sourceClaimedIssueUtc"])
        airport=original["controlElement"]
        if original["family"]=="OPERATIONS_PLAN":
            matches=plans[p_times.eq(issued)]
            by_airport=matches[matches.apt.astype(str).eq(airport)] if airport!="DCC" else matches
        else:
            matches=events[e_times.eq(issued)]
            by_airport=matches[matches.apt.astype(str).eq(airport)]
        rows.append({
            "originalAdvisoryNumber":original["advisoryNumber"],
            "sourceClaimedIssueUtc":original["sourceClaimedIssueUtc"],
            "originalSha256":original["originalHtmlSha256"],
            "operationalFamily":original["family"],
            "derivedRowsSameSourceClaimedIssueTime":int(len(matches)),
            "derivedRowsSameIssueTimeAndAirport":int(len(by_airport)),
            "originalSourceToDerivedAdvisoryIdMapped":False,
            "sourceBodyAndDerivedRowPairingCryptographicallyProved":False,
            "originalReceivedBeforeFlightPredictionCutoffVerified":False,
        })
    return {
        "schema":"travnr-pilot-faa-original-to-derived-parquet-comparison-v1",
        "status":"SOURCE_CLAIMED_SIGNATURE_TO_COMMITTED_DERIVED_PARQUET_CROSSCHECK_NO_RECEIPT",
        "sourceOriginalsChecked":len(rows),
        "committedPeerDerivedFAAEvents":{"path":str(event_path),"sha256":sha(event_path),
            "rows":int(len(events)),"uniqueAirports":int(events.apt.nunique()),
            "minSourceClaimedSignature":e_times.min().isoformat() if e_times.notna().any() else None,
            "maxSourceClaimedSignature":e_times.max().isoformat() if e_times.notna().any() else None,
            "missingSignatureRows":int(e_times.isna().sum())},
        "committedPeerDerivedFAAPlans":{"path":str(plan_path),"sha256":sha(plan_path),
            "rows":int(len(plans)),"uniqueAirports":int(plans.apt.nunique()),
            "minSourceClaimedSignature":p_times.min().isoformat() if p_times.notna().any() else None,
            "maxSourceClaimedSignature":p_times.max().isoformat() if p_times.notna().any() else None,
            "missingSignatureRows":int(p_times.isna().sum())},
        "sourceComparisons":rows,
        "historicalArchiveBodyToTrainingFeatureJoinReproducibleFromCommittedRepo":False,
        "historicalOriginalNetworkReceivedAtCutoff":False,
        "originalDataRightsForCustomerUseVerified":False,
        "pilotTrainingPerformed":False,"customerReady":False,
    }

def main():
    import pandas as pd
    ap=argparse.ArgumentParser()
    ap.add_argument("--originals",required=True,type=Path)
    ap.add_argument("--out",required=True,type=Path)
    a=ap.parse_args()
    if a.out.exists() or a.out.suffix!=".json" or ".." in a.out.parts:
        raise SystemExit("No overwrite or unsafe JSON output")
    p=Path("research/model-showdown/round2/data")
    event_path=p/"faa_events.parquet";plan_path=p/"faa_plans.parquet"
    if not event_path.is_file() or not plan_path.is_file():
        raise SystemExit("Original committed FAA peer Parquets are missing")
    original=json.loads(a.originals.read_text())
    result=reconcile(original,pd.read_parquet(event_path),pd.read_parquet(plan_path),event_path,plan_path)
    a.out.parent.mkdir(parents=True,exist_ok=True)
    a.out.write_text(json.dumps(result,indent=2)+"\n")
    print("REAL_TEAM_FAA_DERIVED_PARQUET_SOURCE_SHA_CROSSCHECK",json.dumps({
        "events":result["committedPeerDerivedFAAEvents"],
        "plans":result["committedPeerDerivedFAAPlans"],
        "sourceComparisons":result["sourceComparisons"],
        "historicalReceiverAtCutoff":False,"customerReady":False}))
if __name__=="__main__":
    main()
