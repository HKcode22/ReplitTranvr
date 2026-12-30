import io,json,hashlib,tempfile,unittest,zipfile
from pathlib import Path
from audit_pilot_e05_strong_dropout_archive import inspect_zip,ROLES,TARGETS,CANDIDATES,SCENARIOS,MONTHS
class StrongArchiveTests(unittest.TestCase):
 def fixture(self,mutate=None):
  fits={};target_reports={}
  for target in TARGETS:
   fs=[]
   for c in CANDIDATES:
    payload=(c+' test native booster\n')*20
    fits[(target,c)]=payload.encode()
    census={'NOMINAL':ROLES['train'],'ORIGIN_UNAVAILABLE':0,'PEER_UNAVAILABLE':0,'ALL_FAA_UNAVAILABLE':0}
    if c=='STRESS_DROPOUT_FULL':census={'NOMINAL':70000,'ORIGIN_UNAVAILABLE':37000,'PEER_UNAVAILABLE':37000,'ALL_FAA_UNAVAILABLE':170050}
    fs.append({'target':target,'candidate':c,'nativeReloadParity':True,'fitRows':314050,
      'fitEvents':300,'fitSeconds':1.2,'modelSha256':hashlib.sha256(fits[target,c]).hexdigest(),'trainOutageCensus':census})
   scenarios={}
   for scenario in SCENARIOS:
    ref=0.025
    mm={k:{'rows':51878,'positives':1000,'brier':ref+(0.001 if k=='STRESS_DROPOUT_FULL_GLOBAL' else 0)}
       for k in ('CLEAN_FULL_GLOBAL','DROPOUT_FULL_GLOBAL','STRESS_DROPOUT_FULL_GLOBAL',
                 'FIXED_SOURCE_COMPATIBLE','STATIC')}
    mods={k:{'caughtKnownEvents':3,'knownFalseReviews':7,'unknownOutcomeReviews':0}
       for k in ('DROPOUT_FULL_GLOBAL','STRESS_DROPOUT_FULL_GLOBAL')}
    caps={k:{'scheduledFlights':51878,'dailyDates':59,'dailySlotsFromAllSchedules':True,
      'reviewSlots':10,'models':mods} for k in ('0.05','0.1','0.2')}
    scenarios[scenario]={'metrics':mm,'pairedStrongMinusStandardGlobalBrier':{
      'status':'PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE',
      'dateBlocks':59,'replicates':320,'catboostMinusNodeBrierPoint':0.001,
      'interval95':[0.0002,0.0018],'notProspective':True,'noPromotion':True},
      'allScheduledCapacity':{'status':'RETROSPECTIVE_ALL_SCHEDULED_REVIEW_NOT_CUSTOMER_READY',
       'selectedUsingLabels':False,'noAutomaticModelPromotion':True,'capacities':caps}}
   target_reports[target]={'target':target,'actualModelFitCount':6,'fits':fs,
    'knownRowsByRole':ROLES,'scenarios':scenarios}
  root={'schema':'travnr-pilot-e05-full-year-faa-robustness-v2','status':'MATCHED_HISTORICAL_RESEARCH',
   'sourceMonths':list(MONTHS),'actualModelFitCount':12,'strongDropoutTrainOnly':True,
   'simulatedSourceOutages':True,'strongOutageBucketWeights':{
     'NOMINAL':.25,'ORIGIN_UNAVAILABLE':.125,'PEER_UNAVAILABLE':.125,'ALL_FAA_UNAVAILABLE':.5},
   'cohortIdentitySha256':'a'*64,'sourceCoverage':{
     k:{'scheduled':v,'originKnown':100,'peerKnown':100} for k,v in ROLES.items()},'targets':target_reports}
  for flag in ('protectedMonthsOpened','independentHoldoutEvaluated','developmentUsedForSelection',
    'customerReady','promotionAllowed','historicalReceiverReceiptVerified','outageAssignmentUsesLabels',
    'faaPlansUsedAsFeatures','stressDropoutRealOutageFrequencyMeasured',
    'stressDropoutDevelopmentUsedForModelSelection'):root[flag]=False
  if mutate:mutate(root,fits)
  stream=io.BytesIO()
  with zipfile.ZipFile(stream,'w',compression=zipfile.ZIP_DEFLATED) as z:
   z.writestr('report.json',json.dumps(root))
   for (t,c),data in fits.items():z.writestr(t+'/'+c+'.txt',data)
  fd=tempfile.TemporaryDirectory()
  path=Path(fd.name)/'original.zip';path.write_bytes(stream.getvalue())
  return fd,path
 def test_conserved_source_native_and_paired_reference(self):
  folder,path=self.fixture()
  with folder:
   r=inspect_zip(path)
   self.assertEqual(r['modelFitsTotal'],12)
   self.assertAlmostEqual(r['historicalScorecard']['material_60']['NOMINAL']['strongMinusStandardBrier'],.001)
   self.assertFalse(r['customerReady'])
 def test_tampered_weight_fails_closed(self):
  def tweak(r,f):f['material_60','STRESS_DROPOUT_FULL']=b'wrong original model bytes'*20
  folder,path=self.fixture(tweak)
  with folder,self.assertRaisesRegex(ValueError,'native model bytes'):inspect_zip(path)
 def test_fabricated_brier_paired_interval_fails_closed(self):
  def tweak(r,f):r['targets']['cancellation']['scenarios']['NOMINAL']['pairedStrongMinusStandardGlobalBrier']['catboostMinusNodeBrierPoint']=-.1
  folder,path=self.fixture(tweak)
  with folder,self.assertRaisesRegex(ValueError,'Brier/paired comparison'):inspect_zip(path)
 def test_release_relabel_fails_closed(self):
  def tweak(r,f):r['customerReady']=True
  folder,path=self.fixture(tweak)
  with folder,self.assertRaisesRegex(ValueError,'customerReady'):inspect_zip(path)
 def test_nonconserved_review_budget_fails_closed(self):
  def tweak(r,f):r['targets']['cancellation']['scenarios']['NOMINAL']['allScheduledCapacity']['capacities']['0.1']['models']['STRESS_DROPOUT_FULL_GLOBAL']['caughtKnownEvents']=9
  folder,path=self.fixture(tweak)
  with folder,self.assertRaisesRegex(ValueError,'unconserved advisor capacity'):inspect_zip(path)
if __name__=='__main__':unittest.main()
