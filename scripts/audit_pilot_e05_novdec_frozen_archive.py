#!/usr/bin/env python3
"""Pinned original E05 Nov-Dec COMPLETE saved-report readback; never refit/select/promote."""
import argparse,hashlib,json,math,re,zipfile
from pathlib import Path

ORIGINAL_SHA="9c588e98f68c7bf4ef9137733644d70a3e3254e7"
ORIGINAL_RUN=52687266807
ORIGINAL_ARTIFACT=18214777154
RAW_SHA="f9318b709b72cc885632f14e5281739f63fe18abcce989283bbad907f0b618f6"
SCHEMA="travnr-e05-2025-novdec-frozen-forward-transfer-v1"
STATES=("NOMINAL","ORIGIN_UNAVAILABLE","PEER_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
ROUTES=dict(zip(STATES,("CLEAN_FULL","PEER_SPECIALIST","ORIGIN_SPECIALIST","STATIC")))
TARGETS=("cancellation","material_60")
MODELS=("FIXED_SOURCE_COMPATIBLE","STANDARD_DROPOUT","CLEAN_FULL")
FLAGS=("originalHistoricalReceiverClocksVerified","realProviderOutageRateMeasured",
 "faaPlansUsedAsFeatures","protectedMonthsOpened","january2026Opened",
 "febMarch2026Opened","independentProspectiveValidation","customerReady","promotionAllowed")

def require(ok,why):
 if not ok:raise ValueError("E05_NOVDEC_ARCHIVE_REFUSED: "+why)
def finite(x):return type(x) in (int,float) and math.isfinite(x)
def nat(x,lo=0,hi=1000000):return type(x) is int and lo<=x<=hi

def verify(path,expected_sha=RAW_SHA):
 with zipfile.ZipFile(path) as z:
  names=z.namelist()
  require(names==["report.json"] and z.getinfo("report.json").file_size<1000000,"unique bounded original report")
  raw=z.read("report.json")
  require(hashlib.sha256(raw).hexdigest()==expected_sha,"original immutable report SHA256")
  o=json.loads(raw)
 require(type(o) is dict and o.get("schema")==SCHEMA and
   o.get("status")=="EXPLORE_HISTORICAL_NOVDEC_TRANSFER_NO_NEW_FITS","complete original outcome")
 require(o.get("originalSourceRunId")==52683620977 and
   o.get("originalSourceCommit")=="b928afc65318057e635e84ac409e52c91aa7e2ba","original frozen trained weights")
 require(o.get("sourceMonths")==["2025-11","2025-12"] and
   o.get("originalNativeFold2WeightsRead")==10 and
   o.get("actualNewModelFitCount")==0,"source-only no-fit native count")
 for k in FLAGS:require(o.get(k) is False,"false public rights/GO "+k)
 for k in ("sourcePopulationIsSampled","novDecNeverTrainedInTheseFold2Weights","sourceRegimesAreHypothetical"):
  require(o.get(k) is True,"source/temporal interpretation "+k)
 for k in ("sixHubEligibleCensusEstablished","novDecGloballyUnexposedSealed"):
  require(o.get(k) is False,"false original all-six-hub/holdout claim "+k)
 n=o.get("scheduledRows")
 require(nat(n,100,100000) and finite(o.get("durationSeconds")) and o["durationSeconds"]>0,"original scheduled cohort")
 rec=o.get("originalBtsReceipts");states=o.get("originalSourceStatusByMonth")
 require(isinstance(rec,list) and len(rec)==2 and isinstance(states,dict) and
   set(states)=={"2025-11","2025-12"},"exact two eligible source months")
 total=0
 for month,r in zip(("2025-11","2025-12"),rec):
  require(r.get("month")==month and r.get("sourcePopulationIsSampled") is True and
    r.get("sourceSelectionUsesLabels") is False,"retrospective source selection")
  for k in ("sourceSha256","privateCohortSha256"):
   require(isinstance(r.get(k),str) and re.fullmatch("[a-f0-9]{64}",r[k]),"original BTS source digest")
  count=r.get("selectedSixHubSchedules");row=states[month]
  require(nat(count,100) and isinstance(row,dict) and
    all(nat(v,0,count) for v in row.values()) and
    sum(v for k,v in row.items() if k.startswith("ORIGIN:"))==count and
    sum(v for k,v in row.items() if k.startswith("PEER:"))==count,
    "original FAA proxy monthly source state conservation")
  total+=count
 require(total==n,"original BTS sampled source denominator")
 targets=o.get("targets");known=o.get("knownTargetSupport")
 require(isinstance(targets,dict) and isinstance(known,dict) and
   set(targets)==set(known)==set(TARGETS),"both original outcomes")
 card={}
 for target in TARGETS:
  sup=known[target]
  require(nat(sup.get("known"),100,n) and
   nat(sup.get("positive"),100,sup["known"]-100) and nat(sup.get("unknown")) and
   sup["known"]+sup["unknown"]==n,"known/unknown outcome denominator")
  obs=targets[target]
  require(isinstance(obs,dict) and set(obs)==set(STATES),"four same-population source regimes")
  card[target]={}
  for scenario in STATES:
   a=obs[scenario]
   require(a.get("fixedExpert")==ROUTES[scenario],"outcome-free source-compatible route")
   m=a.get("metrics")
   require(isinstance(m,dict) and set(m)==set(MODELS),"matched source comparators")
   for k in MODELS:
    v=m[k]
    require(v.get("rows")==sup["known"] and v.get("positives")==sup["positive"] and
      all(finite(v.get(x)) and 0<=v[x]<=1 for x in
        ("brier","rocAuc","averagePrecision","ece")),"same observed outcomes/proper ranking scores")
   delta=m["FIXED_SOURCE_COMPATIBLE"]["brier"]-m["STANDARD_DROPOUT"]["brier"]
   ci=a.get("pairedCompatibleMinusDropoutBrier")
   require(isinstance(ci,dict) and
     ci.get("status")=="PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE" and
     ci.get("dateBlocks")==61 and ci.get("replicates")==320 and
     ci.get("notProspective") is True and ci.get("noPromotion") is True and
     finite(ci.get("catboostMinusNodeBrierPoint")) and
     abs(ci["catboostMinusNodeBrierPoint"]-delta)<1e-10,"actual paired per-date Brier")
   interval=ci.get("interval95")
   require(isinstance(interval,list) and len(interval)==2 and
      all(finite(z) for z in interval) and interval[0]<=interval[1],"bounded descriptive interval")
   capacity=a.get("allScheduledCapacity")
   require(isinstance(capacity,dict) and
     capacity.get("status")=="RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY" and
     capacity.get("denominator")=="ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS" and
     capacity.get("selectedUsingLabels") is False and
     capacity.get("unverifiedSourceClocks") is True and
     capacity.get("noAutomaticModelPromotion") is True,"research-only all-scheduled review")
   slots=capacity.get("capacities")
   require(isinstance(slots,dict) and set(slots)=={"0.05","0.1","0.2"},
      "fixed scheduled reviewer capacities")
   ten=None
   for fraction,v in slots.items():
    require(v.get("scheduledFlights")==n and v.get("dailyDates")==61 and
       v.get("dailySlotsFromAllSchedules") is True and
       v.get("knownPositiveEvents")==sup["positive"] and
       v.get("unknownOutcomes")==sup["unknown"] and
       finite(v.get("expectedUniformRandomKnownCaptures")),
       "source/label review roster conservation")
    k=v.get("reviewSlots");models=v.get("models")
    require(nat(k,1,n) and isinstance(models,dict) and set(models)==set(MODELS),
      "same model ranking and bounded review slots")
    for name,counts in models.items():
     keys=("caughtKnownEvents","knownFalseReviews","unknownOutcomeReviews")
     require(all(nat(counts.get(key),0,k) for key in keys) and
      sum(counts[key] for key in keys)==k and
      counts.get("missedKnownEvents")==sup["positive"]-counts["caughtKnownEvents"] and
      counts["caughtKnownEvents"]<=sup["positive"] and
      counts["unknownOutcomeReviews"]<=sup["unknown"],
      "false/unknown/missed advisor review accounting")
    if fraction=="0.1":
     ten={"slots":k,
       "routedCaught":models["FIXED_SOURCE_COMPATIBLE"]["caughtKnownEvents"],
       "dropoutCaught":models["STANDARD_DROPOUT"]["caughtKnownEvents"],
       "routedUnknown":models["FIXED_SOURCE_COMPATIBLE"]["unknownOutcomeReviews"]}
   card[target][scenario]={"routedModel":ROUTES[scenario],
     "routedBrier":m["FIXED_SOURCE_COMPATIBLE"]["brier"],
     "dropoutBrier":m["STANDARD_DROPOUT"]["brier"],
     "routedMinusDropoutBrier":delta,"paired61Day95Descriptive":interval,
     "routedAUC":m["FIXED_SOURCE_COMPATIBLE"]["rocAuc"],
     "dropoutAUC":m["STANDARD_DROPOUT"]["rocAuc"],"tenPctReview":ten}
 require(known["cancellation"]["positive"]<=known["material_60"]["positive"],"nested target events")
 return {"schema":"travnr-e05-novdec-original-complete-archive-audit-v1",
   "status":"VERIFIED_COMPLETED_ORIGINAL_REPORT_FAILED_ONLY_AFTER_LAST_OUTPUT",
   "sourceRunId":ORIGINAL_RUN,"sourceCommit":ORIGINAL_SHA,
   "sourceArtifactId":ORIGINAL_ARTIFACT,"originalReportSha256":RAW_SHA,
   "scheduledRows":n,"nativeOriginalFold2WeightsRead":10,"newModelFits":0,
   "knownTargetSupport":known,"scorecard":card,
   "globallyUnexposedHoldout":False,"originalReceivedAtClocksVerified":False,
   "independentProspectiveValidation":False,"customerReady":False,
   "promotionAllowed":False,"liveCustomerHold":True}
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("--out",required=True,type=Path)
 args=p.parse_args();r=verify(args.archive)
 args.out.write_text(json.dumps(r,indent=2,sort_keys=True,allow_nan=False)+"\n")
 print("E05_NOVDEC_ORIGINAL_REPORT_INDEPENDENTLY_VERIFIED",json.dumps({
   "rows":r["scheduledRows"],"fits":0,"scorecard":r["scorecard"]},allow_nan=False))
