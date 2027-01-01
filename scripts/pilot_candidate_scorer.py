#!/usr/bin/env python3
"""Load a saved X47 candidate and score flights. Research candidate only: never a customer alert on its own.

Rules: files are hash-checked; a missing input stays missing; if every live-status input of a flight is missing the
saved reference model (schedule, FAA, observed weather) is used instead and the row says so."""
import hashlib,json
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from lightgbm import Booster
from pilot_x6_daily_ranking import apply_map,require
def logit(p):
    p=np.clip(np.asarray(p,dtype=float),1e-7,1-1e-7);return np.log(p/(1-p))
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def frame(rows,columns,fields,categories=None):
    q=pd.DataFrame(index=rows.index)
    for k in columns:
        if k in fields:
            v=rows[k].astype(str) if k in rows else pd.Series("",index=rows.index)
            q[k]=pd.Categorical(v,categories=categories[k]) if categories is not None else v
        else:q[k]=pd.to_numeric(rows[k],errors="coerce").astype(float) if k in rows else np.nan
    return q
class Candidate:
    def __init__(self,folder):
        folder=Path(folder);self.m=json.loads((folder/"model.json").read_text())
        self.fingerprint=sha(folder/"model.json")   # covers the calibration maps and, through "files", the model bytes
        for name,digest in self.m["files"].items():require(sha(folder/name)==digest,"saved model bytes changed: "+name)
        def cat(name):
            model=CatBoostClassifier();model.load_model(str(folder/name));return model
        self.ref=cat("reference.cbm");self.cat=cat("candidate.cbm");self.lgb=Booster(model_file=str(folder/"candidate.lgb.txt"))
    def score(self,rows):
        m=self.m;fields=m["categoricalFields"]
        # "no usual inbound found" alone is not live status; any other known value is.
        live=rows.reindex(columns=[c for c in m["liveStatusColumns"] if c!="usual_found"]).notna().any(axis=1).to_numpy()
        reference=apply_map(logit(self.ref.predict_proba(frame(rows,m["referenceColumns"],fields),thread_count=2)[:,1]),m["maps"]["reference"])
        a=apply_map(logit(self.cat.predict_proba(frame(rows,m["candidateColumns"],fields),thread_count=2)[:,1]),m["maps"]["cat"])
        b=apply_map(logit(self.lgb.predict(frame(rows,m["candidateColumns"],fields,m["categories"]),num_threads=2)),m["maps"]["lgb"])
        return pd.DataFrame({"probability":np.where(live,(a+b)/2,reference),"model":np.where(live,"CANDIDATE","REFERENCE_NO_LIVE_STATUS")},index=rows.index)
