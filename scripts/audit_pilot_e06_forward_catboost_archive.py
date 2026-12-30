#!/usr/bin/env python3
"""Independently validate saved CatBoost weights and matched original scorecards."""
import argparse,hashlib,json,math,zipfile
from pathlib import Path
from audit_pilot_e05_2025_forward_archive import inspect_archive, TARGETS, SCENARIOS, NO_RELEASE, FOLDS, MONTHS, SCHEMA
MODES=("CLEAN_FULL","DROPOUT_FULL")
PREDICTORS=("ORIGINAL_LGBM_COMPATIBLE","ORIGINAL_LGBM_CLEAN","ORIGINAL_LGBM_DROPOUT","CATBOOST_CLEAN","CATBOOST_DROPOUT","FIXED_DROPOUT_MEAN")
OLD=dict(zip(PREDICTORS[:3],("FIXED_SOURCE_COMPATIBLE","CLEAN_FULL","STANDARD_DROPOUT")))
def require(ok,msg):
    if not ok:raise ValueError("E06_CATBOOST_ARCHIVE_REFUSED: "+msg)
def finite(x):return type(x) in (float,int) and math.isfinite(x)
def n(x,hi):return type(x) is int and 0<=x<=hi
def equal(a,b):return finite(a) and finite(b) and abs(a-b)<1e-9
def root(z,schema):
    paths=z.namelist()
    require(len(paths)==len(set(paths)) and len(paths)<120 and sum(z.getinfo(k).file_size for k in paths)<160_000_000,"bounded unique archive")
    require(all(not p.startswith("/") and ".." not in p.split("/") and "\\" not in p for p in paths),"safe paths")
    matches=[]
    for k in paths:
        if k.endswith("report.json") and k.count("/")<=1:
            v=json.loads(z.read(k))
            if v.get("schema")==schema:matches.append((k,v))
    require(len(matches)==1,"unique root")
    k,v=matches[0];return k[:-len("report.json")],v
def compare_metric(m,old,known,events):
    require(m.get("rows")==known and m.get("positives")==events,"known outcome census")
    for k in ("brier","rocAuc","averagePrecision","ece"):
        require(finite(m.get(k)) and 0<=m[k]<=1,"bounded score")
        if old is not None:require(equal(m[k],old.get(k)),"original score replay")
def verify_weights(path,original):
    prior=inspect_archive(original)
    require(prior["actualNativeFits"]==20,"original native fits")
    with zipfile.ZipFile(original) as oz,zipfile.ZipFile(path) as z:
        op,o=root(oz,SCHEMA);p,x=root(z,"travnr-e06-2025-forward-catboost-v1")
        require(x.get("status")=="MATCHED_2025_FORWARD_CATBOOST_RESEARCH" and x.get("actualModelFitCount")==8,"eight completed fits")
        require(x.get("fixedCandidates")==list(MODES) and x.get("sourceMonths")==MONTHS
                and x.get("fixedForwardFolds")==FOLDS and x.get("sourceScenarios")==list(SCENARIOS),"fixed protocol")
        for k in NO_RELEASE:require(x.get(k) is False,"no release "+k)
        for k in ("cohortIdentitySha256","sourceEligibility","sourceStatusByMonth","originalBtsRowsScanned"):
            require(x[k]==o[k],"original source roster "+k)
        require(x.get("originalNativeReplayRequired") is True and x.get("sourceMasksAreHypothetical") is True
                and x.get("sourcePopulationIsSampled") is True,"historical interpretation")
        a=json.loads(z.read(p+"bts-receipts.json"));b=json.loads(oz.read(op+"bts-receipts.json"))
        for k in ("expected","completed"):require(a[k]==b[k]==10,"monthly source completion")
        for ar,br in zip(a["records"],b["records"]):
            for k in ("month","sourceSha256","privateCohortSha256","selectedSixHubSchedules","rawRows","sourceSelectionUsesLabels"):
                require(ar[k]==br[k],"monthly source hash "+k)
        require(len(a["records"])==len(b["records"])==10,"ten source receipts")
        expected=set();scores={}
        require(set(x["targetsByFold"])=={"fold1","fold2"},"two folds")
        for fold,targets in x["targetsByFold"].items():
            require(set(targets)==set(TARGETS),"two targets");scores[fold]={}
            for target,r in targets.items():
                old=o["targetsByFold"][fold][target];known=old["validationKnownRows"];scheduled=old["validationScheduledRows"]
                require(all(r[k]==old[k] for k in ("trainKnownRows","validationKnownRows","validationScheduledRows","fold","target")),"original role census")
                require(r["actualModelFitCount"]==2 and len(r["fits"])==2 and {v["candidate"] for v in r["fits"]}==set(MODES),"two new fits")
                for rec in r["fits"]:
                    mode=rec["candidate"];pr=next(v for v in old["fits"] if v["candidate"]==mode)
                    require(all(rec[k]==pr[k] for k in ("target","fold","fitRows","fitEvents","firstFitDate","lastFitDate","firstValidationDate","lastValidationDate","trainOutageCensus","features")),"matched native fit receipt")
                    require(rec["lastFitDate"]<rec["firstValidationDate"] and rec["nativeReloadParity"] is True
                            and finite(rec["fitSeconds"]) and rec["fitSeconds"]>0,"native replay and timing")
                    require(rec["parameters"]["iterations"]==300 and rec["parameters"]["depth"]==6 and rec["parameters"]["random_seed"]==20261227,"fixed CatBoost parameters")
                    name=p+fold+"/"+target+"/"+mode+".cbm";expected.add(name);raw=z.read(name)
                    require(raw[:4]==b"CBM1" and hashlib.sha256(raw).hexdigest()==rec["modelSha256"],"native CatBoost bytes")
                require(set(r["byScenario"])==set(SCENARIOS),"four source regimes");scores[fold][target]={}
                for s,c in r["byScenario"].items():
                    oldc=old["byScenario"][s];events=oldc["metrics"]["STANDARD_DROPOUT"]["positives"];m=c["metrics"]
                    require(set(m)==set(PREDICTORS),"six comparisons")
                    for k,v in m.items():compare_metric(v,oldc["metrics"][OLD[k]] if k in OLD else None,known,events)
                    ci=c["pairedMinusOriginalDropout"];require(set(ci)==set(PREDICTORS)-{"ORIGINAL_LGBM_DROPOUT"},"paired comparisons")
                    for k,v in ci.items():
                        require(v["notProspective"] is True and v["noPromotion"] is True and
                            equal(v["catboostMinusNodeBrierPoint"],m[k]["brier"]-m["ORIGINAL_LGBM_DROPOUT"]["brier"]),"paired Brier arithmetic")
                        q=v["interval95"];require(len(q)==2 and all(finite(j) for j in q) and q[0]<=q[1],"paired interval")
                    cap=c["capacity"];require(cap["selectedUsingLabels"] is False and cap["unverifiedSourceClocks"] is True and cap["noAutomaticModelPromotion"] is True,"review qualification")
                    require(set(cap["capacities"])=={"0.05","0.1","0.2"},"three capacities")
                    ten=None
                    for budget,v in cap["capacities"].items():
                        prev=oldc["capacity"]["capacities"][budget];slots=v["reviewSlots"]
                        require(all(v[k]==prev[k] for k in ("scheduledFlights","reviewSlots","knownPositiveEvents","unknownOutcomes","dailyDates")) and scheduled==v["scheduledFlights"],"same review roster")
                        require(set(v["models"])==set(PREDICTORS),"six reviewer comparisons")
                        for k,counts in v["models"].items():
                            nums=[counts[j] for j in ("caughtKnownEvents","knownFalseReviews","unknownOutcomeReviews")]
                            require(all(n(j,slots) for j in nums) and sum(nums)==slots and nums[0]<=events
                                    and counts["missedKnownEvents"]==events-nums[0],"review conservation")
                            if k in OLD:require(counts==prev["models"][OLD[k]],"original review replay")
                        if budget=="0.1":ten={k:v["models"][k]["caughtKnownEvents"] for k in PREDICTORS}
                    scores[fold][target][s]={"brier":{k:v["brier"] for k,v in m.items()},"auc":{k:v["rocAuc"] for k,v in m.items()},
                      "ece":{k:v["ece"] for k,v in m.items()},"tenPctCaptured":ten,"pairedIntervals":{k:v["interval95"] for k,v in ci.items()}}
        require(len(expected)==8 and expected=={k for k in z.namelist() if k.endswith(".cbm")},"exact eight native files")
        return {"schema":"travnr-e06-forward-catboost-independent-audit-v1","status":"VERIFIED_EIGHT_NATIVE_FITS_NO_PROMOTION",
                "actualNativeFits":8,"newFitsDuringAudit":0,"scorecard":scores,"customerReady":False,"promotionAllowed":False,"liveCustomerHold":True}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("original",type=Path);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    v=verify_weights(a.archive,a.original);a.out.write_text(json.dumps(v,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print("E06_NATIVE_CATBOOST_AUDIT",json.dumps(v,sort_keys=True,allow_nan=False))
