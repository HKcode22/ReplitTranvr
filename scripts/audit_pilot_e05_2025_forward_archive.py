#!/usr/bin/env python3
"""Read-only admission of the ORIGINAL 2025 forward-fold native-model artifact.

This does NOT fit, tune, pick or promote a model. A pinned original source
workflow and GitHub artifact must be authenticated separately by Actions.
Archive totals, real native SHA256 bytes, chronological cohorts, masked-source
comparisons, known/unknown reviewer capacity and no-release flags are checked.
"""
import argparse,hashlib,json,math,re,zipfile
from pathlib import Path

SOURCE_SHA="b928afc65318057e635e84ac409e52c91aa7e2ba"
SOURCE_RUN_ID=52683620977
SCHEMA="travnr-e05-2025-two-forward-fold-source-compatible-review-v1"
MONTHS=[f"2025-{m:02d}" for m in range(1,11)]
FOLDS=[["2025-06","2025-07","2025-08"],["2025-08","2025-09","2025-10"]]
FOLD_WINDOWS={"fold1":("2025-06-30","2025-07-01","2025-08-31",62),
              "fold2":("2025-08-31","2025-09-01","2025-10-31",61)}
TARGETS=("cancellation","material_60")
EXPERTS=("CLEAN_FULL","DROPOUT_FULL","ORIGIN_SPECIALIST","PEER_SPECIALIST","STATIC")
SCENARIOS=("NOMINAL","ORIGIN_UNAVAILABLE","PEER_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
COMPATIBLE=dict(zip(SCENARIOS,("CLEAN_FULL","PEER_SPECIALIST","ORIGIN_SPECIALIST","STATIC")))
BUDGETS=("0.05","0.1","0.2")
NO_RELEASE=("originalSourceReceiptClocksVerified","realProviderOutageRateMeasured",
  "faaPlansUsedAsFeatures","protectedMonthsOpened","january2026Opened",
  "febMarch2026Opened","independentHoldoutEvaluated","developmentUsedForSelection",
  "januaryUsedForSelection","partnerApproved","customerReady","promotionAllowed")

def must(ok,why):
    if not ok:raise ValueError("E05_FORWARD_NATIVE_ARCHIVE_REFUSED: "+why)

def real(x):
    return type(x) in (float,int) and math.isfinite(x)

def integer(x,lo=0,hi=10**9):
    return type(x) is int and lo<=x<=hi

def role_support(root):
    s=root.get("sourceEligibility")
    must(isinstance(s,dict) and s.get("minimumTargetClassPerFold")==100 and
         s.get("minOriginalFamilySupportPerFoldAndRole")==100,"original support gate")
    folds=s.get("folds")
    must(isinstance(folds,list) and len(folds)==2,"two original role receipts")
    for i,fold in enumerate(folds):
        name="fold"+str(i+1)
        must(fold.get("fold")==i+1 and fold.get("fitMonthEnd")==FOLDS[i][0] and
             fold.get("validationMonths")==FOLDS[i][1:],"forward fold identities")
        tr=fold.get("fitScheduled");val=fold.get("validationScheduled")
        must(integer(tr,1) and integer(val,1),"positive scheduled population")
        for role,n in (("fit",tr),("validation",val)):
            must(type(fold.get(role+"FaaSourceSupport")) is bool,
                 "source support status must be explicitly boolean")
            for k in ("OriginFaaKnown","PeerFaaKnown"):
                must(integer(fold.get(role+k),0,n),"source support census")
        counts=fold.get("targetSupport")
        must(isinstance(counts,dict) and set(counts)==set(TARGETS),"target support per fold")
        for target in TARGETS:
            for part,n in (("fit",tr),("validation",val)):
                rec=counts[target].get(part)
                must(isinstance(rec,dict) and all(integer(rec.get(k)) for k in
                    ("known","positive","negative")),"target known/unknown rows")
                must(rec["positive"]+rec["negative"]==rec["known"]<=n,
                     "label accounting in "+name+" "+target)
                if s.get("passed") is True:
                    must(min(rec["positive"],rec["negative"])>=100,
                         "insufficient class support for an admitted fit")
        if s.get("passed") is True:
            must(all(fold[part+"FaaSourceSupport"] is True for part in ("fit","validation")),
                 "source-family support not passed")
            must(all(fold[part+k]>=100 for part in ("fit","validation") for k in
                     ("OriginFaaKnown","PeerFaaKnown")),"insufficient original FAA support")
    must(folds[0]["fitScheduled"]<folds[1]["fitScheduled"] and
         folds[0]["validationScheduled"]>0 and folds[1]["validationScheduled"]>0,
         "expanding source-only training windows")
    if s.get("passed") is False:
        failed=any(not fold[part+"FaaSourceSupport"] or
          min(fold["targetSupport"][target][part]["positive"],
              fold["targetSupport"][target][part]["negative"])<100
          for fold in folds for target in TARGETS for part in ("fit","validation"))
        must(failed,"claimed no-fit HOLD despite all prespecified support checks passing")
    return folds

def inspect_archive(path):
    with zipfile.ZipFile(path) as z:
        files=z.namelist()
        must(len(files)<120 and len(files)==len(set(files)),"duplicate/oversize original listing")
        must(all(f and not f.startswith("/") and "\\" not in f and
            ".." not in f.split("/") and not f.startswith("./") for f in files),
            "unsafe archive path")
        must(sum(z.getinfo(f).file_size for f in files)<120_000_000,
             "expanded archive too large")
        candidates=[]
        for f in files:
            if f.endswith("report.json") and f.count("/")<=1:
                try:
                    obj=json.loads(z.read(f))
                except (ValueError,UnicodeError):
                    continue
                if isinstance(obj,dict) and obj.get("schema")==SCHEMA:candidates.append((f,obj))
        must(len(candidates)==1,"unique original scheme/version/root")
        root,record=candidates[0]
        prefix=root[:-len("report.json")]
        def original(name):
            p=prefix+name
            must(p in files,"missing original "+name)
            return z.read(p)
        must(record.get("sourceMonths")==MONTHS and
             record.get("fixedForwardFolds")==FOLDS and
             record.get("fixedCandidates")==list(EXPERTS) and
             record.get("sourceScenarios")==list(SCENARIOS),"prespecified original roles/modes")
        must(record.get("sourcePopulationIsSampled") is True and
             record.get("sixHubEligibleCensusEstablished") is False and
             record.get("sourceMasksAreHypothetical") is True,
             "sampled source proxies must not be called a full source census/real outages")
        for k in NO_RELEASE:must(record.get(k) is False,"unqualified release flag "+k)
        must(isinstance(record.get("cohortIdentitySha256"),str) and
             re.fullmatch("[a-f0-9]{64}",record["cohortIdentitySha256"]) is not None,
             "bounded opaque unique cohort receipt")
        # Rebind fold sizes to the ten original BTS monthly source receipts;
        # target/validation self-report alone cannot certify the actual cohort.
        receipts=json.loads(original("bts-receipts.json"))
        month_receipts=receipts.get("records")
        must(receipts.get("expected")==len(MONTHS) and
             receipts.get("completed")==len(MONTHS) and
             isinstance(month_receipts,list) and len(month_receipts)==len(MONTHS) and
             [v.get("month") for v in month_receipts]==MONTHS,
             "missing original complete ten-month BTS lineage receipts")
        by_month={}
        raw_total=0
        must(isinstance(record.get("sourceStatusByMonth"),dict) and
             set(record["sourceStatusByMonth"])==set(MONTHS),
             "outcome-independent original FAA source-state census")
        for m,receipt in zip(MONTHS,month_receipts):
            sha=receipt.get("sourceSha256")
            selected=receipt.get("selectedSixHubSchedules")
            raw=receipt.get("rawRows")
            must(isinstance(sha,str) and re.fullmatch("[0-9a-f]{64}",sha) is not None and
                 isinstance(receipt.get("privateCohortSha256"),str) and
                 re.fullmatch("[0-9a-f]{64}",receipt["privateCohortSha256"]) is not None and
                 integer(selected,1) and integer(raw,selected) and
                 receipt.get("sourceSelectionUsesLabels") is False and
                 receipt.get("populationIntegrity",{}).get("sixHubEligibleCensusEstablished") is False,
                 "broken original BTS monthly source/private cohort receipt")
            state=record["sourceStatusByMonth"][m]
            must(isinstance(state,dict) and
                 sum(v for k,v in state.items() if k.startswith("ORIGIN:"))==selected and
                 sum(v for k,v in state.items() if k.startswith("PEER:"))==selected and
                 all(integer(v) for v in state.values()),
                 "original FAA origin/peer date source-state totals")
            by_month[m]=selected
            raw_total+=raw
        must(record.get("originalBtsRowsScanned")==raw_total,
             "original BTS raw/monthly scan total")
        support=role_support(record)
        for i,fold in enumerate(support):
            train=[m for m in MONTHS if m<=FOLDS[i][0]]
            validation=[m for m in MONTHS if FOLDS[i][1]<=m<=FOLDS[i][2]]
            must(fold["fitScheduled"]==sum(by_month[m] for m in train) and
                 fold["validationScheduled"]==sum(by_month[m] for m in validation),
                 "original monthly receipt/fold population conservation")
        if record.get("status")=="SOURCE_SUPPORT_HOLD_NO_FIT":
            must(record.get("sourceEligibility",{}).get("passed") is False and
                 record.get("actualModelFitCount")==0 and
                 not record.get("targetsByFold"),"false support hold/fit count")
            must(not any(f.endswith(".txt") for f in files),"saved weights cannot accompany no-fit hold")
            return {"schema":"travnr-e05-two-2025-fold-independent-audit-v1",
                "status":"SOURCE_SUPPORT_HOLD_NO_FIT_VERIFIED",
                "sourceRunId":SOURCE_RUN_ID,"sourceCommit":SOURCE_SHA,
                "actualNativeFits":0,"noPromotion":True,"liveCustomerHold":True,
                "scientificFinding":"Original source support failed before fit; no model quality claim."}
        must(record.get("status")=="MATCHED_2025_FORWARD_RESEARCH" and
             record.get("sourceEligibility",{}).get("passed") is True and
             record.get("actualModelFitCount")==20,"not a verified twenty-fit experiment")
        results=record.get("targetsByFold")
        must(isinstance(results,dict) and set(results)==set(FOLD_WINDOWS),
             "both chronological fold reports")
        expected_native=set()
        scorecard={}
        for fold_name,(last_fit,first_val,last_val,dates) in FOLD_WINDOWS.items():
            i=int(fold_name[-1])-1
            per_target=results[fold_name]
            must(isinstance(per_target,dict) and set(per_target)==set(TARGETS),
                 "two original targets per fold")
            scorecard[fold_name]={}
            for target in TARGETS:
                r=per_target[target]
                known=support[i]["targetSupport"][target]
                must(r.get("target")==target and r.get("fold")==i+1 and
                     r.get("actualModelFitCount")==5 and
                     r.get("trainKnownRows")==known["fit"]["known"] and
                     r.get("validationKnownRows")==known["validation"]["known"] and
                     r.get("validationScheduledRows")==support[i]["validationScheduled"],
                     "matched exact known/scheduled source role")
                must(r.get("selectionUsedJanuaryOr2026") is False and
                     r.get("developmentUsedForSelection") is False and
                     r.get("customerReady") is False and
                     r.get("sourceOutagesAreSimulated") is True and
                     r.get("promotionAllowed") is False,"target research-only boundaries")
                fits=r.get("fits")
                must(isinstance(fits,list) and len(fits)==5 and
                     set(x.get("candidate") for x in fits)==set(EXPERTS),
                     "five unique native experts per target/fold")
                for f in fits:
                    name=f["candidate"]
                    must(f.get("target")==target and f.get("fold")==i+1 and
                         f.get("fitRows")==known["fit"]["known"] and
                         integer(f.get("fitEvents"),100,f["fitRows"]-100) and
                         f.get("nativeReloadParity") is True and
                         real(f.get("fitSeconds")) and f["fitSeconds"]>0,
                         "original model fit and native parity")
                    must(isinstance(f.get("firstFitDate"),str) and
                         isinstance(f.get("lastFitDate"),str) and
                         isinstance(f.get("firstValidationDate"),str) and
                         isinstance(f.get("lastValidationDate"),str) and
                         "2025-01-01"<=f["firstFitDate"]<=f["lastFitDate"]<=last_fit and
                         first_val<=f["firstValidationDate"]<=f["lastValidationDate"]<=last_val and
                         f["lastFitDate"]<f["firstValidationDate"],
                         "future or same-window outcome trained into validation")
                    must(isinstance(f.get("features"),list) and
                         len(f["features"])==len(set(f["features"])) and
                         all(isinstance(k,str) and 0<len(k)<100 for k in f["features"]),
                         "native model input schema")
                    census=f.get("trainOutageCensus")
                    must(isinstance(census,dict) and set(census)==set(SCENARIOS) and
                         all(integer(census[k]) for k in SCENARIOS) and
                         sum(census.values())==f["fitRows"],"training dropout role conservation")
                    if name=="DROPOUT_FULL":
                        must(all(census[k]>0 for k in SCENARIOS),
                             "dropout source stress was not actually applied")
                    else:
                        must(census["NOMINAL"]==f["fitRows"] and
                             all(census[k]==0 for k in SCENARIOS[1:]),
                             "non-dropout candidate silently source-masked")
                    native=f"{fold_name}/{target}/{name}.txt"
                    expected_native.add(prefix+native)
                    weights=original(native)
                    must(len(weights)>100 and
                         re.fullmatch("[0-9a-f]{64}",str(f.get("modelSha256"))) is not None and
                         hashlib.sha256(weights).hexdigest()==f["modelSha256"],
                         "actual original native weight SHA256 mismatch")
                scenarios=r.get("byScenario")
                must(isinstance(scenarios,dict) and set(scenarios)==set(SCENARIOS),
                     "four original simulated source states")
                scorecard[fold_name][target]={}
                for scenario in SCENARIOS:
                    c=scenarios[scenario]
                    must(c.get("fixedExpert")==COMPATIBLE[scenario],
                         "source-eligible route was changed after outcome observation")
                    m=c.get("metrics")
                    must(isinstance(m,dict) and set(m)=={
                        "FIXED_SOURCE_COMPATIBLE","STANDARD_DROPOUT","CLEAN_FULL"},
                        "clean, dropout and fixed routing matched comparators")
                    for q in m.values():
                        must(q.get("rows")==known["validation"]["known"] and
                             q.get("positives")==known["validation"]["positive"] and
                             real(q.get("brier")) and 0<=q["brier"]<=1,
                             "reported Brier not matched to same known validation rows")
                    comparisons={
                        "pairedCompatibleMinusDropoutBrier":
                          m["FIXED_SOURCE_COMPATIBLE"]["brier"]-m["STANDARD_DROPOUT"]["brier"],
                        "pairedCompatibleMinusCleanBrier":
                          m["FIXED_SOURCE_COMPATIBLE"]["brier"]-m["CLEAN_FULL"]["brier"]}
                    intervals={}
                    for k,diff in comparisons.items():
                        ci=c.get(k)
                        must(isinstance(ci,dict) and ci.get("status")==
                             "PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE" and
                             ci.get("notProspective") is True and
                             ci.get("noPromotion") is True and
                             integer(ci.get("dateBlocks"),1,dates) and
                             ci.get("replicates")==320 and
                             real(ci.get("catboostMinusNodeBrierPoint")) and
                             abs(ci["catboostMinusNodeBrierPoint"]-diff)<1e-10,
                             "paired model Brier/date bootstrap receipt disagrees")
                        bounds=ci.get("interval95")
                        must(isinstance(bounds,list) and len(bounds)==2 and
                             all(real(x) for x in bounds) and bounds[0]<=bounds[1],
                             "invalid descriptive Brier interval")
                        intervals[k]=bounds
                    capacity=c.get("capacity")
                    must(isinstance(capacity,dict) and capacity.get("status")==
                         "RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY" and
                         capacity.get("denominator")=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS" and
                         capacity.get("selectedUsingLabels") is False and
                         capacity.get("unverifiedSourceClocks") is True and
                         capacity.get("noAutomaticModelPromotion") is True,"advisor queue not independently eligible")
                    caps=capacity.get("capacities")
                    must(isinstance(caps,dict) and set(caps)==set(BUDGETS),
                         "5/10/20 percent scheduled reviewer capacities")
                    ten=None
                    for budget in BUDGETS:
                        x=caps[budget]
                        must(x.get("scheduledFlights")==support[i]["validationScheduled"] and
                             integer(x.get("dailyDates"),1,dates) and
                             x.get("dailySlotsFromAllSchedules") is True and
                             x.get("knownPositiveEvents")==known["validation"]["positive"] and
                             x.get("unknownOutcomes")==x["scheduledFlights"]-known["validation"]["known"] and
                             real(x.get("expectedUniformRandomKnownCaptures")),
                             "all-scheduled labels, date and random reference conservation")
                        slots=x.get("reviewSlots")
                        must(integer(slots,1,x["scheduledFlights"]),"bounded reviewer slots")
                        mods=x.get("models")
                        must(isinstance(mods,dict) and set(mods)==set(m),
                             "same three predictors and reviewer slots")
                        # Do not shadow the outer ZIP handle 'z' while
                        # checking nested reviewer model dictionaries.
                        for model_name,model_counts in mods.items():
                            keys=("caughtKnownEvents","knownFalseReviews","unknownOutcomeReviews")
                            must(all(integer(model_counts.get(key),0,slots) for key in keys) and
                                 sum(model_counts[key] for key in keys)==slots and
                                 model_counts.get("missedKnownEvents")==x["knownPositiveEvents"]-model_counts["caughtKnownEvents"] and
                                 model_counts["caughtKnownEvents"]<=x["knownPositiveEvents"] and
                                 model_counts["unknownOutcomeReviews"]<=x["unknownOutcomes"],
                                 "false/missed/unknown reviewer-slot accounting")
                        if budget=="0.1":
                            ten={"slots":slots,
                                 "routedKnownCaught":mods["FIXED_SOURCE_COMPATIBLE"]["caughtKnownEvents"],
                                 "dropoutKnownCaught":mods["STANDARD_DROPOUT"]["caughtKnownEvents"],
                                 "unknownOutcomeReviewsRouted":
                                   mods["FIXED_SOURCE_COMPATIBLE"]["unknownOutcomeReviews"]}
                    scorecard[fold_name][target][scenario]={
                        "knownValidationRows":known["validation"]["known"],
                        "scheduledValidationRows":support[i]["validationScheduled"],
                        "fixedExpert":c["fixedExpert"],
                        "routedBrier":m["FIXED_SOURCE_COMPATIBLE"]["brier"],
                        "dropoutBrier":m["STANDARD_DROPOUT"]["brier"],
                        "routedMinusDropoutBrier":comparisons["pairedCompatibleMinusDropoutBrier"],
                        "descriptive95PairedDayInterval":
                            intervals["pairedCompatibleMinusDropoutBrier"],
                        "tenPctAllScheduledReview":ten}
        native_found={f for f in files if f.endswith(".txt")}
        must(native_found==expected_native,
             "unexpected/missing native saved weight files for twenty unique fits")
        return {"schema":"travnr-e05-two-2025-fold-independent-audit-v1",
            "status":"VERIFIED_TWENTY_2025_NATIVE_FITS_NO_PROMOTION",
            "sourceRunId":SOURCE_RUN_ID,"sourceCommit":SOURCE_SHA,
            "actualNativeFits":20,"historicalResearchScorecard":scorecard,
            "originalProviderReceiverClocksVerified":False,
            "independentProspectiveValidation":False,
            "customerReady":False,"canPromote":False,"liveCustomerHold":True,
            "warning":"Two historical forward 2025 folds on sampled source proxies, not actual customer-time source observations or independently accepted flight forecasts."}

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("zip",type=Path)
    p.add_argument("--out",required=True,type=Path)
    args=p.parse_args()
    result=inspect_archive(args.zip)
    args.out.write_text(json.dumps(result,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print("E05_FORWARD_TWO_FOLD_ARCHIVE_AUDIT",json.dumps({
        "status":result["status"],"actualNativeFits":result["actualNativeFits"],
        "sourceRunId":result["sourceRunId"],"customerReady":False,
        "historicalResearchScorecard":result.get("historicalResearchScorecard")},
        sort_keys=True,allow_nan=False))
