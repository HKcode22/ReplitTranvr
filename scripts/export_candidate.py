"""Portable sparse-logistic candidate: non-executable JSON, not auto-promoted."""
import json
from collections import Counter
from pathlib import Path
import numpy as np

KEYS=("carrier","origin","dest","route","month","dow","hour","hourbin","distancebin")
def portable_features(f):
    if set(f)!=set(KEYS):raise ValueError("Unexpected schedule feature keys")
    return {**f,"carrier_route":f["carrier"]+":"+f["route"],
            "origin_hour":f["origin"]+":"+f["hourbin"],"carrier_month":f["carrier"]+":"+f["month"]}

def export_candidate(path,vec,clf,train_fields,cohort_sha):
    # Only approved categorical coefficients and metadata, not pickled code or raw rows.
    coefs={str(k):float(v) for k,v in zip(vec.get_feature_names_out(),clf.coef_[0])}
    support={k:dict(Counter(f[k] for f in train_fields)) for k in ("carrier","origin","dest","route")}
    obj={"schema":"travnr-sparse-logistic-candidate-v1","status":"RESEARCH_ONLY_NOT_PROMOTED",
        "feature_contract":list(KEYS),"intercept":float(clf.intercept_[0]),"coefficients":coefs,
        "support":support,"minimumSupport":{"carrier":50,"origin":25,"dest":25,"route":10},
        "sourceCodeSha":cohort_sha,"trainRows":len(train_fields)}
    # Synthetic schedule token vectors, plus an unseen route. No actual flight rows or labels.
    cases=[]
    for carrier,origin,dest,hour in [("AA","STL","BOS",6),("DL","ATL","LGA",18),("UA","SFO","LAX",12),("XX","ZZZ","YYY",2)]:
        f={"carrier":carrier,"origin":origin,"dest":dest,"route":origin+"-"+dest,
          "month":"4","dow":"3","hour":str(hour),"hourbin":str(hour//4),"distancebin":"4"}
        expected=float(clf.predict_proba(vec.transform([portable_features(f)]))[0,1])
        z=obj["intercept"]+sum(coefs.get(k+"="+v,0) for k,v in portable_features(f).items())
        actual=float(1/(1+np.exp(-z)))
        if abs(actual-expected)>1e-10:raise ValueError("Portable candidate parity failure")
        cases.append({"tokens":[k+":"+f[k] for k in KEYS],"expected":expected})
    (path/"candidate.json").write_text(json.dumps(obj,separators=(",",":"))+"\n")
    (path/"candidate-parity.json").write_text(json.dumps(cases,indent=2)+"\n")
