#!/usr/bin/env python3
"""A10: check every saved pilot candidate on disk: file hashes, feature order, tree counts and calibration maps."""
import json,sys
from pathlib import Path
import pilot_candidate_scorer as scorer
ROOT=Path(__file__).resolve().parents[1]/"models"/"candidates"
def check(folder):
    c=scorer.Candidate(folder);m=c.m   # refuses changed bytes
    problems=[]
    if list(c.cat.feature_names_)!=m["candidateColumns"] or c.lgb.feature_name()!=m["candidateColumns"]:problems.append("candidate feature order")
    if list(c.ref.feature_names_)!=m["referenceColumns"]:problems.append("reference feature order")
    if sorted(m["maps"])!=["cat","lgb","reference"]:problems.append("calibration maps")
    return {"folder":Path(folder).name,"target":m["target"],"inputs":{"reference":len(m["referenceColumns"]),"candidate":len(m["candidateColumns"])},
        "trees":{"reference":c.ref.tree_count_,"cat":c.cat.tree_count_,"lgb":c.lgb.num_trees()},"fingerprint":c.fingerprint,"calibrationRows":m["maps"]["cat"].get("knownRows"),"problems":problems}
def inventory(root=ROOT):
    return [check(f) for f in sorted(Path(root).iterdir()) if (f/"model.json").exists() and json.loads((f/"model.json").read_text()).get("schema")=="travnr-x47-candidate-v1"]
if __name__=="__main__":
    rows=inventory();print(json.dumps(rows,indent=1));sys.exit(1 if any(r["problems"] for r in rows) or not rows else 0)
