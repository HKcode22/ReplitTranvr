#!/usr/bin/env python3
"""X8: offline, fixed synthetic input only; actual archived CatBoost + X2 maps.
Not a live scorer, authorized model choice, genuine T-minus prediction or release.
"""
import argparse,hashlib,json,math,zipfile,tempfile
from pathlib import Path
import numpy as np,pandas as pd
from catboost import CatBoostClassifier
from scipy.special import expit,logit
from audit_pilot_x2_x4 import x2,MODES,STATES,TARGETS,require
from audit_pilot_e06_forward_catboost_archive import root
from pilot_e07_early_individual_catboost import validate_recipe
from pilot_e05_full_year_faa_robustness import FIELDS,FAA,NET_FAA
from compare_family_catboost import probability_vector

def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,indent=2,allow_nan=False)+"\n").encode()
def beta(p,coeff):
    p=np.clip(probability_vector(p),1e-6,1-1e-6);a=np.asarray(coeff,dtype=float)
    require(a.shape==(3,) and np.isfinite(a).all() and ((a[:2]>=.01)&(a[:2]<=8)).all() and abs(a[2])<=12,"bounded monotone beta")
    return probability_vector(expit(a[0]*np.log(p)-a[1]*np.log1p(-p)+a[2]))
def platt(p,m):
    a,b=m["platt"];require(m["fitOnlyMayJune2025"] is True and m["evaluationLabelsUsed"] is False and .1<=a<=5 and -12<=b<=12,"bounded prior Platt")
    return probability_vector(expit(a*logit(np.clip(probability_vector(p),1e-6,1-1e-6))+b))
def fixtures(state):
    require(state in STATES,"only previously studied source masks")
    # Entirely constructed categorical feature vectors. No real bookings,
    # flight numbers, dates, outcomes, or provider observation claims.
    rows=[]
    for i,(carrier,origin,dest,month,dow,hour,dist) in enumerate([
        ("AA","ORD","DFW",7,1,7,3),("DL","ATL","LAX",8,5,17,8),
        ("UA","DEN","ORD",7,2,11,4),("WN","STL","DEN",8,6,21,3)]):
        r=dict(zip(FIELDS,[carrier,origin,dest,origin+"-"+dest,str(month),str(dow),str(hour),str(hour//4),str(dist)]))
        r.update({k:np.nan for k in FAA+NET_FAA})
        if state=="ORIGIN_UNAVAILABLE":
            # A plausible constructed peer-retained-notice vector, not actual observations.
            r.update(dict(zip(NET_FAA,[2.,0.,5.,2.,3.,2.,1.,1.,2.,1.,3.,3.])))
        rows.append(r)
    return pd.DataFrame(rows,columns=list(FIELDS)+list(FAA)+list(NET_FAA))
def safe_pair(cancel,material):
    c,m=float(cancel),float(material)
    require(math.isfinite(c) and math.isfinite(m) and 0<=c<=1 and 0<=m<=1,"bounded scores")
    if c>m:return {"status":"WITHHELD_INCOHERENT_PAIR","cancellation":None,"material60":None,"nestingViolation":True}
    return {"status":"SYNTHETIC_RESEARCH_PAIR_ONLY","cancellation":c,"material60":m,"nestingViolation":False}
def verify_package(out):
    manifest=json.loads((out/"manifest.json").read_text())
    require(manifest["schema"]=="travnr-x8-synthetic-native-prototype-v1" and manifest["liveCustomerHold"] is True and manifest["customerReady"] is False and manifest["promotionAllowed"] is False and manifest["syntheticOnly"] is True,"package scope")
    expected={"manifest.json","synthetic-scorecard.json",*(t+"-"+m+".cbm" for t in TARGETS for m in MODES)}
    require({p.name for p in out.iterdir()}==expected and all(p.is_file() and not p.is_symlink() for p in out.iterdir()),"exact package file roster")
    require(set(manifest["files"])==expected-{"manifest.json"},"exact file hashes")
    for name,digest in manifest["files"].items():
        require(sha((out/name).read_bytes())==digest,"package file digest")
    return manifest
def score(out,manifest):
    result={}
    for state in STATES:
        frame=fixtures(state);by_mode={}
        for mode in MODES:
            by_target={}
            for target in sorted(TARGETS):
                key=target+"-"+mode;rec=manifest["models"][key]
                cols=rec["features"];validate_recipe(mode,cols)
                model=CatBoostClassifier();model.load_model(str(out/(key+".cbm")))
                require(model.feature_names_==cols,"native feature order")
                raw=probability_vector(model.predict_proba(frame[cols],thread_count=2)[:,1])
                maps=rec["maps"][state]
                by_target[target]={"RAW":raw,"PLATT":platt(raw,maps["platt"]),"BETA":beta(raw,maps["beta"])}
            by_mode[mode]={k:[safe_pair(c,m) for c,m in zip(by_target["cancellation"][k],by_target["material_60"][k])] for k in ("RAW","PLATT","BETA")}
        result[state]=by_mode
    return {"schema":"travnr-x8-synthetic-scorecard-v1","syntheticOnly":True,"fixtureRowsPerState":4,"customerReady":False,"promotionAllowed":False,"scores":result}
def build(archive,calibration,out):
    audited=x2(calibration,archive)
    require(audited["verifiedMapReceipts"]==16 and audited["newBaseFits"]==0,"independent X2 admission")
    out.mkdir()
    with zipfile.ZipFile(archive) as a,zipfile.ZipFile(calibration) as c:
        p,old=root(a,"travnr-e07-early-individual-catboost-v1")
        _,r=root(c,"travnr-x2-frozen-beta-isotonic-v1")
        models={};files={}
        for target in sorted(TARGETS):
            for mode in MODES:
                rec=next(v for v in old["targets"][target]["nativeFits"] if v["mode"]==mode)
                cols=rec["features"];validate_recipe(mode,cols)
                raw=a.read(p+target+"/"+rec["artifact"]);key=target+"-"+mode;name=key+".cbm"
                require(raw.startswith(b"CBM1") and sha(raw)==rec["sha256"],"native bytes")
                (out/name).write_bytes(raw);files[name]=sha(raw)
                maps={}
                for state in STATES:
                    q=r["targets"][target][mode][state]
                    require(q["modelSha256"]==rec["sha256"],"map-to-weight binding")
                    maps[state]={"platt":old["targets"][target]["maps"][mode][state],"beta":q["maps"]["beta"]}
                models[key]={"features":cols,"weightSha256":rec["sha256"],"maps":maps}
        manifest={"schema":"travnr-x8-synthetic-native-prototype-v1","syntheticOnly":True,"liveCustomerHold":True,"customerReady":False,"promotionAllowed":False,"sourceArchiveSha256":sha(archive.read_bytes()),"calibrationArchiveSha256":sha(calibration.read_bytes()),"newBaseFits":0,"models":models,"files":files}
        report=score(out,manifest);raw=canonical(report);(out/"synthetic-scorecard.json").write_bytes(raw);files["synthetic-scorecard.json"]=sha(raw)
        (out/"manifest.json").write_bytes(canonical(manifest))
    verified=verify_package(out)
    require(canonical(score(out,verified))==(out/"synthetic-scorecard.json").read_bytes(),"fresh native reload parity")
    count=sum(v["nestingViolation"] for s in report["scores"].values() for m in s.values() for rows in m.values() for v in rows)
    print("X8_SYNTHETIC_PROTOTYPE_COMPLETE",json.dumps({"nativeWeights":len(models),"syntheticPairs":48,"withheldIncoherentPairs":count,"newBaseFits":0,"customerReady":False}),flush=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("native",type=Path);p.add_argument("calibration",type=Path);p.add_argument("out",type=Path);a=p.parse_args();build(a.native,a.calibration,a.out)
