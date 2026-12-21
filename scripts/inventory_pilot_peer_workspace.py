#!/usr/bin/env python3
"""Read-only owner-side inventory of the original teammate's *external* pilot
training workspace. Never prints raw BTS/FAA/NWS/tail/flight/traveler data,
URLs with tokens, or environment variables. Does not contact an API or DB.
Absence on this machine cannot establish that a teammate deleted source files.
"""
import argparse
import datetime as dt
import hashlib
import json
import math
from pathlib import Path

TARGETS=(
  "data/raw_all.parquet",
  "data/faa/tails.parquet",
  "data/faa_events.parquet",
  "data/faa_plans.parquet",
  "feat/zx_live_2h.parquet",
  "feat/zx_live_6h.parquet",
  "feat/zx_live_24h.parquet",
  "feat/zx_hist_2h.parquet",
  "feat/zx_hist_6h.parquet",
  "feat/zx_hist_24h.parquet",
  "out/prod_v2/c2/result.json",
  "out/prod_v2/c6/result.json",
  "out/prod_v2/c24/result.json",
  "out/prod_v2/c2/model_material.txt",
  "out/prod_v2/c6/model_material.txt",
  "out/prod_v2/c24/model_material.txt",
)
DIRECTORIES=("data/faa_adv","data/nws","data/bts_early","data/csv","feat","out/prod_v2")
HASH_LIMIT=128*1024*1024

def fingerprint(path):
    h=hashlib.sha256()
    with path.open("rb") as inp:
        for chunk in iter(lambda:inp.read(1024*1024),b""):
            h.update(chunk)
    return h.hexdigest()

def safe_member(root,relative):
    path=root/relative
    if path.is_symlink() or any(p.is_symlink() for p in list(path.parents) if p!=root and root in p.parents):
        return None
    try:
        if not path.resolve().is_relative_to(root.resolve()):return None
    except (OSError,ValueError):return None
    return path

def inventory(root):
    result={
      "schema":"travnr-peer-pilot-external-research-local-inventory-v1",
      "status":"OWNER_READ_ONLY_WORKSPACE_PRESENCE_NO_DELETION_INFERENCE",
      "workspacePresent":root.is_dir() and not root.is_symlink(),
      "workspaceLocationNotExposed":True,"otherWorkstationMayContainFiles":True,
      "missingHereDoesNotProveAnyDeletion":True,"originalFitTimeVerifiedOnlyIfLocalResultPresent":True,
      "sourceOriginalReceiverClockProved":False,
      "customerReady":False,"commercialRightsProved":False,
      "sourceFileContentsReleased":False,"environmentVariablesAccessed":False,
      "files":[],"directories":[]}
    if not result["workspacePresent"]:return result
    for rel in TARGETS:
        p=safe_member(root,rel)
        if p is None:
            result["files"].append({"relativePath":rel,"status":"SYMLINK_OR_UNSAFE_REFUSED"})
            continue
        if not p.is_file():
            result["files"].append({"relativePath":rel,"status":"NOT_PRESENT_ON_THIS_WORKSPACE"})
            continue
        size=p.stat().st_size
        entry={"relativePath":rel,"status":"PRESENT","byteSize":size,
          "mtimeUtcIsFilesystemMetadataNotProofOfSourceIssue":
             dt.datetime.fromtimestamp(p.stat().st_mtime,dt.timezone.utc).isoformat(),
          "sha256":fingerprint(p) if size<=HASH_LIMIT else None,
          "sha256OmittedBecauseLargerThan128MiB":size>HASH_LIMIT}
        if rel.endswith("/result.json") and size<=1_000_000:
            try:
                obj=json.loads(p.read_text())
                secs=obj.get("seconds")
                if isinstance(secs,(int,float)) and not isinstance(secs,bool) and math.isfinite(secs) and secs>=0:
                    entry["originalTeammateLocalTrainingStudySeconds"]=secs
                    entry["localElapsedTimeOnlyNotGitHubReproduction"]=True
                else:
                    entry["originalTeammateLocalTrainingStudySeconds"]=None
                heads=obj.get("heads",{})
                entry["originalResultTargetNames"]=sorted(k for k in heads
                      if k in ("dot","cancel","material","dep15")) if isinstance(heads,dict) else []
            except (OSError,UnicodeDecodeError,json.JSONDecodeError,ValueError):
                entry["originalResultReadable"]=False
        result["files"].append(entry)
    for rel in DIRECTORIES:
        p=safe_member(root,rel)
        if p is None:
            result["directories"].append({"relativePath":rel,"status":"UNSAFE_PATH_REFUSED"})
        elif not p.is_dir():
            result["directories"].append({"relativePath":rel,"status":"NOT_PRESENT_ON_THIS_WORKSPACE"})
        else:
            # File count only. Do not emit child names/tails/raw source or URLs.
            # Bound recursive scans and refuse symlink-follow.
            count=0;limit=25000
            for child in p.rglob("*"):
                if child.is_file() and not child.is_symlink():count+=1
                if count>=limit:break
            result["directories"].append({
              "relativePath":rel,"status":"PRESENT",
              "regularFilesSeenUpToBound":count,"countTruncated":count>=limit})
    return result

def main():
    ap=argparse.ArgumentParser(description="Safe local provenance only, no secrets or raw datasets")
    ap.add_argument("--root",type=Path,default=Path("/home/user/work"))
    ap.add_argument("--out",type=Path)
    a=ap.parse_args()
    r=inventory(a.root)
    text=json.dumps(r,indent=2)+"\n"
    if a.out is not None:
        if a.out.exists() or a.out.suffix!=".json" or ".." in a.out.parts:
            raise SystemExit("Refuse existing or unsafe output file")
        a.out.parent.mkdir(parents=True,exist_ok=True)
        a.out.write_text(text)
    print("PILOT_EXTERNAL_WORKSPACE_METADATA_ONLY",text)
if __name__=="__main__":main()
