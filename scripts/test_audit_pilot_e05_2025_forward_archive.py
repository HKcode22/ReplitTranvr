import copy,hashlib,io,json,tempfile,unittest,zipfile
from pathlib import Path
from audit_pilot_e05_2025_forward_archive import (
    inspect_archive,SCHEMA,MONTHS,FOLDS,TARGETS,EXPERTS,SCENARIOS,
    COMPATIBLE,BUDGETS,NO_RELEASE,FOLD_WINDOWS)

class TwoFoldArchiveTests(unittest.TestCase):
 def archive(self,mutate=None,hold=False):
  blobs={}
  folds=[]
  allfolds={}
  for i,(fold,(fit_end,val_start,val_end,days)) in enumerate(FOLD_WINDOWS.items()):
   train=1500+i*500;scheduled=280+i*40
   support={"fold":i+1,"fitMonthEnd":FOLDS[i][0],
     "validationMonths":FOLDS[i][1:],
     "fitScheduled":train,"validationScheduled":scheduled,
     "fitFaaSourceSupport":True,"validationFaaSourceSupport":True,
     "fitOriginFaaKnown":800,"fitPeerFaaKnown":700,
     "validationOriginFaaKnown":170,"validationPeerFaaKnown":180,
     "targetSupport":{}}
   bytarget={}
   for target in TARGETS:
    knownfit={"known":train-200,"positive":250,"negative":train-450}
    knownval={"known":scheduled-20,"positive":110,"negative":scheduled-130}
    support["targetSupport"][target]={"fit":knownfit,"validation":knownval}
    fits=[]
    for c in EXPERTS:
     raw=(fold+" "+target+" "+c+" weight\n").encode()*18
     blobs[fold+"/"+target+"/"+c+".txt"]=raw
     census={"NOMINAL":knownfit["known"],"ORIGIN_UNAVAILABLE":0,
       "PEER_UNAVAILABLE":0,"ALL_FAA_UNAVAILABLE":0}
     if c=="DROPOUT_FULL":
      remaining=knownfit["known"]-3*100
      census={"NOMINAL":remaining,"ORIGIN_UNAVAILABLE":100,
        "PEER_UNAVAILABLE":100,"ALL_FAA_UNAVAILABLE":100}
     fits.append({"target":target,"fold":i+1,"candidate":c,
       "fitRows":knownfit["known"],"fitEvents":250,"firstFitDate":"2025-01-03",
       "lastFitDate":fit_end,"firstValidationDate":val_start,
       "lastValidationDate":val_end,"fitSeconds":1.2,
       "modelSha256":hashlib.sha256(raw).hexdigest(),"nativeReloadParity":True,
       "features":["origin","route","retained_origin_notices24"],
       "trainOutageCensus":census})
    scenarios={}
    for scenario in SCENARIOS:
     metrics={name:{"rows":knownval["known"],"positives":110,"brier":loss}
       for name,loss in (("FIXED_SOURCE_COMPATIBLE",.023),
          ("STANDARD_DROPOUT",.026),("CLEAN_FULL",.028))}
     caps={}
     for budget,slots in zip(BUDGETS,(20,40,70)):
      mods={name:{"caughtKnownEvents":8,"knownFalseReviews":slots-10,
        "unknownOutcomeReviews":2,"missedKnownEvents":102}
        for name in metrics}
      caps[budget]={"scheduledFlights":scheduled,"dailyDates":days,
        "dailySlotsFromAllSchedules":True,
        "knownPositiveEvents":110,"unknownOutcomes":20,
        "expectedUniformRandomKnownCaptures":1.4,
        "reviewSlots":slots,"models":mods}
     pairs={}
     for key,loss in (("pairedCompatibleMinusDropoutBrier",-.003),
           ("pairedCompatibleMinusCleanBrier",-.005)):
      pairs[key]={"status":"PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE",
        "notProspective":True,"noPromotion":True,
        "dateBlocks":days,"replicates":320,
        "catboostMinusNodeBrierPoint":loss,
        "interval95":[loss-.001,loss+.001]}
     scenarios[scenario]={"fixedExpert":COMPATIBLE[scenario],
       "metrics":metrics,**pairs,
       "capacity":{"status":"RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY",
        "denominator":"ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS",
        "selectedUsingLabels":False,"unverifiedSourceClocks":True,
        "noAutomaticModelPromotion":True,"capacities":caps}}
    bytarget[target]={"target":target,"fold":i+1,"actualModelFitCount":5,
      "trainKnownRows":knownfit["known"],"validationKnownRows":knownval["known"],
      "validationScheduledRows":scheduled,"fits":fits,"byScenario":scenarios,
      "selectionUsedJanuaryOr2026":False,"developmentUsedForSelection":False,
      "customerReady":False,"sourceOutagesAreSimulated":True,"promotionAllowed":False}
   folds.append(support);allfolds[fold]=bytarget
  # The native 2025 original exporter uses capped national sampling before
  # filtering hubs; each monthly receipt is independently part of the archive.
  monthly=[{"month":m,"selectedSixHubSchedules":200,
    "rawRows":120000,"sourceSha256":hashlib.sha256(m.encode()).hexdigest(),
    "privateCohortSha256":hashlib.sha256((m+"cohort").encode()).hexdigest(),
    "sourceSelectionUsesLabels":False,
    "populationIntegrity":{"sixHubEligibleCensusEstablished":False}}
    for m in MONTHS]
  # Fit: Jan-Jun 1200 / Jan-Aug 1600. Validation: Jul-Aug 400 / Sep-Oct 400.
  for i,fold in enumerate(folds):
   fold["fitScheduled"]=(6 if i==0 else 8)*200
   fold["validationScheduled"]=400
   fold["fitOriginFaaKnown"]=700
   fold["fitPeerFaaKnown"]=700
   fold["validationOriginFaaKnown"]=180
   fold["validationPeerFaaKnown"]=180
   for target in TARGETS:
    tr=fold["fitScheduled"];vl=fold["validationScheduled"]
    fold["targetSupport"][target]["fit"]={
       "known":tr-200,"positive":250,"negative":tr-450}
    fold["targetSupport"][target]["validation"]={
       "known":vl-20,"positive":110,"negative":vl-130}
    trpt=allfolds["fold"+str(i+1)][target]
    trpt["trainKnownRows"]=tr-200
    trpt["validationKnownRows"]=vl-20
    trpt["validationScheduledRows"]=vl
    for fit in trpt["fits"]:
     fit["fitRows"]=tr-200
     fit["trainOutageCensus"]={"NOMINAL":tr-200,
         "ORIGIN_UNAVAILABLE":0,"PEER_UNAVAILABLE":0,"ALL_FAA_UNAVAILABLE":0}
     if fit["candidate"]=="DROPOUT_FULL":
      fit["trainOutageCensus"]={"NOMINAL":tr-500,
        "ORIGIN_UNAVAILABLE":100,"PEER_UNAVAILABLE":100,"ALL_FAA_UNAVAILABLE":100}
    for sc in SCENARIOS:
     scenario=trpt["byScenario"][sc]
     for metric in scenario["metrics"].values():metric["rows"]=vl-20
     for cap in scenario["capacity"]["capacities"].values():
      cap["scheduledFlights"]=vl
      cap["unknownOutcomes"]=20
  root={"schema":SCHEMA,"status":"MATCHED_2025_FORWARD_RESEARCH",
    "sourceMonths":MONTHS,"fixedForwardFolds":FOLDS,
    "fixedCandidates":list(EXPERTS),"sourceScenarios":list(SCENARIOS),
    "sourcePopulationIsSampled":True,"sixHubEligibleCensusEstablished":False,
    "sourceMasksAreHypothetical":True,"actualModelFitCount":20,
    "cohortIdentitySha256":"a"*64,
    "originalBtsRowsScanned":120000*len(MONTHS),
    "sourceStatusByMonth":{m:{"ORIGIN:TEST":200,"PEER:TEST":200} for m in MONTHS},
    "sourceEligibility":{"passed":True,"minimumTargetClassPerFold":100,
     "minOriginalFamilySupportPerFoldAndRole":100,"folds":folds},
    "targetsByFold":allfolds}
  for field in NO_RELEASE:root[field]=False
  if hold:
   root["status"]="SOURCE_SUPPORT_HOLD_NO_FIT"
   root["actualModelFitCount"]=0
   root["sourceEligibility"]["passed"]=False
   root["sourceEligibility"]["folds"][0]["validationFaaSourceSupport"]=False
   root["sourceEligibility"]["folds"][0]["validationPeerFaaKnown"]=0
   root.pop("targetsByFold")
   blobs={}
  if mutate:mutate(root,blobs)
  fd=tempfile.TemporaryDirectory()
  path=Path(fd.name)/"source-artifact.zip"
  with zipfile.ZipFile(path,"w",zipfile.ZIP_DEFLATED) as z:
   z.writestr("e05-forward-2025/report.json",json.dumps(root))
   z.writestr("e05-forward-2025/bts-receipts.json",json.dumps({
      "expected":len(MONTHS),"completed":len(MONTHS),"records":monthly}))
   for name,payload in blobs.items():
    z.writestr("e05-forward-2025/"+name,payload)
  return fd,path
 def test_exact_two_forward_folds_native_weights_and_review_census(self):
  fd,path=self.archive()
  with fd:
   report=inspect_archive(path)
   self.assertEqual(report["actualNativeFits"],20)
   self.assertEqual(report["status"],"VERIFIED_TWENTY_2025_NATIVE_FITS_NO_PROMOTION")
   self.assertEqual(report["historicalResearchScorecard"]["fold2"]["material_60"]
       ["ORIGIN_UNAVAILABLE"]["fixedExpert"],"PEER_SPECIALIST")
   self.assertAlmostEqual(report["historicalResearchScorecard"]["fold1"]["cancellation"]
       ["NOMINAL"]["routedMinusDropoutBrier"],-.003)
   self.assertFalse(report["canPromote"])
 def test_pinned_source_support_no_fit_is_not_misreported_as_twenty_models(self):
  fd,path=self.archive(hold=True)
  with fd:
   report=inspect_archive(path)
   self.assertEqual(report["status"],"SOURCE_SUPPORT_HOLD_NO_FIT_VERIFIED")
   self.assertEqual(report["actualNativeFits"],0)
 def test_monthly_source_receipt_bound_to_exact_forward_fold_roster(self):
  def bad(root,blobs):
   root["sourceEligibility"]["folds"][0]["validationScheduled"]=401
  fd,path=self.archive(bad)
  with fd,self.assertRaisesRegex(ValueError,"monthly receipt/fold population conservation"):
   inspect_archive(path)
 def test_fabricated_no_fit_hold_despite_full_support_refused(self):
  def change(root,blobs):
   root["status"]="SOURCE_SUPPORT_HOLD_NO_FIT"
   root["actualModelFitCount"]=0
   root["sourceEligibility"]["passed"]=False
   root.pop("targetsByFold")
   blobs.clear()
  fd,path=self.archive(change)
  with fd,self.assertRaisesRegex(ValueError,"claimed no-fit HOLD"):inspect_archive(path)
 def test_corrupted_original_native_model_refused(self):
  def change(root,blobs):blobs["fold2/material_60/STATIC.txt"]=b"tampered native weight file"*16
  fd,path=self.archive(change)
  with fd,self.assertRaisesRegex(ValueError,"weight SHA256"):inspect_archive(path)
 def test_future_validation_label_in_training_refused(self):
  def change(root,blobs):
   root["targetsByFold"]["fold1"]["cancellation"]["fits"][0]["lastFitDate"]="2025-07-02"
  fd,path=self.archive(change)
  with fd,self.assertRaisesRegex(ValueError,"future or same-window"):inspect_archive(path)
 def test_forged_2026_or_customer_acceptance_refused(self):
  for field,value in (("sourceMonths",MONTHS+["2026-01"]),
      ("customerReady",True),("partnerApproved",True),("protectedMonthsOpened",True)):
   def change(root,blobs):root[field]=value
   fd,path=self.archive(change)
   with fd,self.subTest(field=field),self.assertRaises(ValueError):inspect_archive(path)
 def test_fabricated_brier_point_or_nonconserved_unknown_review_refused(self):
  for key in ("paired","review"):
   def change(root,blobs):
    s=root["targetsByFold"]["fold1"]["material_60"]["byScenario"]["ALL_FAA_UNAVAILABLE"]
    if key=="paired":s["pairedCompatibleMinusDropoutBrier"]["catboostMinusNodeBrierPoint"]=.09
    else:s["capacity"]["capacities"]["0.1"]["models"]["FIXED_SOURCE_COMPATIBLE"]["unknownOutcomeReviews"]=5
   fd,path=self.archive(change)
   with fd,self.subTest(key=key),self.assertRaisesRegex(ValueError,
       "paired model Brier|reviewer-slot accounting"):inspect_archive(path)
 def test_invented_expert_route_or_duplicate_native_refused(self):
  def change(root,blobs):
   root["targetsByFold"]["fold2"]["cancellation"]["byScenario"]["ORIGIN_UNAVAILABLE"]["fixedExpert"]="CLEAN_FULL"
  fd,path=self.archive(change)
  with fd,self.assertRaisesRegex(ValueError,"source-eligible route"):inspect_archive(path)
  fd,path=self.archive()
  with fd:
   raw=path.read_bytes()
   with zipfile.ZipFile(path,"a") as z:
    z.writestr("e05-forward-2025/fold1/cancellation/STATIC.txt",b"duplicate")
   with self.assertRaisesRegex(ValueError,"duplicate/oversize"):inspect_archive(path)
if __name__=="__main__":unittest.main()
