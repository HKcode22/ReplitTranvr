import hashlib,json,tempfile,unittest,zipfile
from pathlib import Path
from audit_pilot_e05_novdec_frozen_archive import verify,SCHEMA,STATES,ROUTES,TARGETS,MODELS,FLAGS
class NovDecReportTests(unittest.TestCase):
 def fixture(self,change=None):
  o={"schema":SCHEMA,"status":"EXPLORE_HISTORICAL_NOVDEC_TRANSFER_NO_NEW_FITS",
    "originalSourceRunId":52683620977,"originalSourceCommit":"b928afc65318057e635e84ac409e52c91aa7e2ba",
    "sourceMonths":["2025-11","2025-12"],"actualNewModelFitCount":0,"originalNativeFold2WeightsRead":10,
    "sourcePopulationIsSampled":True,"novDecNeverTrainedInTheseFold2Weights":True,"sourceRegimesAreHypothetical":True,
    "sixHubEligibleCensusEstablished":False,"novDecGloballyUnexposedSealed":False,
    "scheduledRows":500,"durationSeconds":2.0,"originalBtsReceipts":[],
    "originalSourceStatusByMonth":{},"knownTargetSupport":{},"targets":{}}
  for k in FLAGS:o[k]=False
  for m in ("2025-11","2025-12"):
   o["originalBtsReceipts"].append({"month":m,"sourceSha256":"a"*64,
      "privateCohortSha256":"b"*64,"selectedSixHubSchedules":250,
      "sourcePopulationIsSampled":True,"sourceSelectionUsesLabels":False})
   o["originalSourceStatusByMonth"][m]={"ORIGIN:GOOD":250,"PEER:GOOD":250}
  for t in TARGETS:
   positive=120 if t=="cancellation" else 150
   o["knownTargetSupport"][t]={"known":500,"positive":positive,"unknown":0}
   o["targets"][t]={}
   for s in STATES:
    metrics={n:{"rows":500,"positives":positive,"brier":q,
       "rocAuc":.7,"averagePrecision":.2,"ece":.03} for n,q in
       (("FIXED_SOURCE_COMPATIBLE",.19),("STANDARD_DROPOUT",.2),("CLEAN_FULL",.21))}
    capacities={}
    for f,slots in (("0.05",25),("0.1",50),("0.2",100)):
     capacities[f]={"scheduledFlights":500,"dailyDates":61,"reviewSlots":slots,
       "dailySlotsFromAllSchedules":True,"knownPositiveEvents":positive,
       "unknownOutcomes":0,"expectedUniformRandomKnownCaptures":2.,
       "models":{m:{"caughtKnownEvents":10,"knownFalseReviews":slots-10,
          "unknownOutcomeReviews":0,"missedKnownEvents":positive-10} for m in MODELS}}
    o["targets"][t][s]={"fixedExpert":ROUTES[s],"metrics":metrics,
     "pairedCompatibleMinusDropoutBrier":{"status":"PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE",
       "dateBlocks":61,"replicates":320,"notProspective":True,"noPromotion":True,
       "catboostMinusNodeBrierPoint":-.01,"interval95":[-.03,.01]},
     "allScheduledCapacity":{"status":"RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY",
       "denominator":"ALL_SCHEDULED_INCLUDING_UNKNOWN_LABELS",
       "selectedUsingLabels":False,"unverifiedSourceClocks":True,
       "noAutomaticModelPromotion":True,"capacities":capacities}}
  if change:change(o)
  b=json.dumps(o).encode();digest=hashlib.sha256(b).hexdigest()
  temp=tempfile.TemporaryDirectory();path=Path(temp.name)/"source.zip"
  with zipfile.ZipFile(path,"w",compression=zipfile.ZIP_DEFLATED) as z:z.writestr("report.json",b)
  return temp,path,digest
 def test_original_conservation_scientific_scope(self):
  d,p,h=self.fixture()
  with d:
   r=verify(p,h)
   self.assertEqual(r["newModelFits"],0)
   self.assertEqual(r["scheduledRows"],500)
   self.assertFalse(r["promotionAllowed"])
 def test_hash_mismatch_refused(self):
  d,p,h=self.fixture()
  with d,self.assertRaisesRegex(ValueError,"SHA256"):verify(p,"f"*64)
 def test_forged_months_model_fits_and_source_rights_refused(self):
  for key,value in (("sourceMonths",["2025-12"]),("actualNewModelFitCount",1),
    ("customerReady",True),("protectedMonthsOpened",True),("novDecGloballyUnexposedSealed",True)):
   def change(r):r[key]=value
   d,p,h=self.fixture(change)
   with d,self.subTest(key=key),self.assertRaises(ValueError):verify(p,h)
 def test_monthly_source_census_and_unapproved_router_refused(self):
  for change in (
    lambda o:o["originalSourceStatusByMonth"]["2025-11"].update({"ORIGIN:GOOD":1}),
    lambda o:o["originalBtsReceipts"][0].update({"selectedSixHubSchedules":999}),
    lambda o:o["targets"]["material_60"]["ORIGIN_UNAVAILABLE"].update({"fixedExpert":"STATIC"})):
   d,p,h=self.fixture(change)
   with d,self.assertRaises(ValueError):verify(p,h)
 def test_fabricated_loss_and_known_unknown_reviews_refused(self):
  for change in (
    lambda o:o["targets"]["cancellation"]["NOMINAL"]["pairedCompatibleMinusDropoutBrier"].update({"catboostMinusNodeBrierPoint":.5}),
    lambda o:o["targets"]["material_60"]["NOMINAL"]["allScheduledCapacity"]["capacities"]["0.1"]["models"]["STANDARD_DROPOUT"].update({"unknownOutcomeReviews":19})):
   d,p,h=self.fixture(change)
   with d,self.assertRaises(ValueError):verify(p,h)
if __name__=="__main__":unittest.main()
