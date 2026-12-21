#!/usr/bin/env python3
"""Owner-local count audit for original combined-v2 working feature Parquets.

Uses ONLY flight_date, no outcomes, raw flight keys, tails or traveler fields.
The true original peer run may have used earlier versions of these files;
therefore observed file row counts are current local candidate counts, NOT
proof of the exact historical fitted per-head population. No deletion claim.
Requires pyarrow only when actual Parquet files are present and scanned.
"""
import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path

FILES={"2h":"feat/wx2_2h.parquet","6h":"feat/wx2_6h.parquet",
       "24h":"feat/wx_24h.parquet"}
CAP=3_000_000

def bucket_date(v):
    if isinstance(v,dt.datetime):v=v.date()
    if isinstance(v,dt.date):s=v.isoformat()
    elif isinstance(v,str):s=v.strip()
    else:return "invalid"
    try:
        date=dt.date.fromisoformat(s)
    except ValueError:return "invalid"
    if date.isoformat()!=s:return "invalid"
    m=date.strftime("%Y-%m")
    if "2025-10"<=m<="2026-08":return "train"
    if m=="2026-09":return "calibration"
    if m=="2026-10":return "blind_october"
    return "outside_queue_window"

def count_dates(values):
    out={k:0 for k in ["train","calibration","blind_october","outside_queue_window","invalid"]}
    for v in values:out[bucket_date(v)]+=1
    return out

def sha256(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for data in iter(lambda:f.read(1024*1024),b""):h.update(data)
    return h.hexdigest()

def safe_path(root,rel):
    p=root/rel
    if p.is_symlink() or any(x.is_symlink() for x in p.parents if x!=root and root in x.parents):
        return None
    if not p.resolve().is_relative_to(root.resolve()):return None
    return p

def audit(root):
    result={
       "schema":"travnr-pilot-peer-original-workspace-read-only-cohort-date-audit-v1",
       "status":"EXTERNAL_ORIGINAL_WORKSPACE_NOT_INSPECTED",
       "originalTrainingWorkspacePresent":root.is_dir() and not root.is_symlink(),
       "sourceFromSameExact2026FitRunVerified":False,
       "missingFileHereDoesNotProveOriginalDataDeleted":True,
       "rawSourceRowsOrLabelsRead":False,
       "actuallyReadOnlyColumn":"flight_date",
       "realOriginalTrainCountsRecoveredOnlyIfLocalWorkingFilesExist":True,
       "actualPerHeadFittedRowsOrLabelValidityProved":False,
       "originalTrainingElapsedSecondsRecovered":False,
       "originalSourceRightsAndPredictionTimeReceiptsVerified":False,
       "customerReady":False,
       "horizons":{},
    }
    if not result["originalTrainingWorkspacePresent"]:
        return result
    for horizon,rel in FILES.items():
        path=safe_path(root,rel)
        if path is None:
            result["horizons"][horizon]={"relativePath":rel,"status":"SYMLINK_OR_UNSAFE_REFUSED"}
            continue
        if not path.is_file():
            result["horizons"][horizon]={"relativePath":rel,"status":"NOT_PRESENT_ON_THIS_MACHINE"}
            continue
        try:
            import pyarrow.parquet as pq
        except ImportError:
            result["horizons"][horizon]={"relativePath":rel,"status":"PYARROW_REQUIRED_FOR_COLUMN_ONLY_READ"}
            continue
        pf=pq.ParquetFile(path)
        if "flight_date" not in pf.schema.names:
            result["horizons"][horizon]={"relativePath":rel,"status":"NO_ORIGINAL_FLIGHT_DATE_COLUMN"}
            continue
        counts=count_dates(())
        for batch in pf.iter_batches(batch_size=65536,columns=["flight_date"]):
            values=batch.column(0).to_pylist()
            inc=count_dates(values)
            for key,n in inc.items():counts[key]+=n
        if sum(counts.values())!=pf.metadata.num_rows:
            raise ValueError("Source population rowgroup counts inconsistent")
        result["horizons"][horizon]={
            "relativePath":rel,"status":"LOCAL_PARQUET_DATE_COLUMN_REPRODUCED",
            "fileByteSize":path.stat().st_size,
            "sourceParquetSha256":sha256(path),
            "sourceParquetPhysicalRows":pf.metadata.num_rows,
            "datePartitionCounts":counts,
            "maximumFittableCandidateRowsWithOriginalCap":min(CAP,counts["train"]),
            "candidateCountsNotOriginalActualPerHeadFitCounts":True,
            "calibrationAndOctoberLabelColumnsNotRead":True,
            "sourceFileRevisionAtHistoricFitNotProven":True}
    result["status"]="LOCAL_ORIGINAL_WORKSPACE_CANDIDATE_CENSUS_ONLY_NO_FIT_ATTESTATION"
    return result

def main():
    p=argparse.ArgumentParser(description="Read original peer local Parquet flight_date only; no PII/labels")
    p.add_argument("--root",type=Path,default=Path("/home/user/work"))
    p.add_argument("--out",type=Path)
    a=p.parse_args()
    result=audit(a.root)
    body=json.dumps(result,indent=2)+"\n"
    if a.out is not None:
        if a.out.exists() or a.out.suffix!=".json" or ".." in a.out.parts:
            raise SystemExit("Refuse unsafe destination/overwrite")
        a.out.parent.mkdir(parents=True,exist_ok=True)
        a.out.write_text(body)
    print("PILOT_ORIGINAL_PEER_LOCAL_COHORT_COUNTS_NO_LABEL_LEAKAGE",body)
if __name__=="__main__":main()
