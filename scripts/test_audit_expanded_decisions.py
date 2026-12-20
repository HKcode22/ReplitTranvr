import math,unittest
from audit_expanded_decisions import summarize,as_markdown,ARMS,CHOICES
def fixture():
 r={'status':'PILOT_EXPANDED_2024_TRAIN_SEASON_MATCHED_RESEARCH_NO_PROMOTION',
  'originalRun':50572726947,'originalCbmsShaVerified':True,
  'customerReady':False,'promotionAllowed':False,'holdoutEvaluated':False,
  'asOfQualified':False,'april2024Protected':True,'julyOctober2026Excluded':True,
  'oldTrainRows':1142856,'expandedTrainRows':1523808,
  'source':{'holdoutExported':False,'sources':[{}]*25},'heads':{}}
 for head in ('cancellation','material_60'):
  h={'developmentRows':285714,'developmentEvents':10000,
   'trainRows':1523808,'trainEvents':100000,
   'reviewBudget':{'rates':{'0.1':{'eligible_rows':285714,
     'material_outcomes':10000,'reviews':28528,'rankers':{}}}},
   'frozenEarlyCalibrationMethodSelections':{}}
  for idx,((name,m,k,ci),choice) in enumerate(zip(ARMS,CHOICES)):
   h[m]={'rows':285714,'positives':10000,
    'brier':(.08 if head=='cancellation' else .03)-idx*.0001,
    'rocAuc':.66,'averagePrecision':.15,'ece':.01,'logLoss':.27}
   v=2000+idx*50
   h['reviewBudget']['rates']['0.1']['rankers'][k]={
    'captured':v,'missed':10000-v,'false_reviews':28528-v,
    'precision':v/28528,'recall':v/10000}
   if ci:h[ci]={'dateBlocks':91,'notProspective':True,
    'interval95':[-.0002,-.00001]}
   h['frozenEarlyCalibrationMethodSelections'][choice]={
    'selectedWithoutAprJuneOutcomes':True,'developmentOutcomesUsedForMethodChoice':False,
    'customerReady':False,'methodSelectedByMarchBrier':'RAW',
    'exposedDevelopmentSelected':{'rows':285714,'brier':.08}}
  r['heads'][head]=h
 return r
class ScorecardTests(unittest.TestCase):
 def test_true_two_head_five_arm_no_deployment_and_review_consistency(self):
  a=summarize(fixture())
  self.assertFalse(a['modelSelectionAllowed'])
  self.assertEqual(set(a['heads']),{'cancellation','material_60'})
  self.assertEqual(len(a['heads']['cancellation']['candidates']),5)
  self.assertIn('NO customer release',as_markdown(a))
  self.assertIn('Shared expanded-fit prevalence constant',as_markdown(a))
  self.assertTrue(all(c['researchOnlyNotSelected'] for c in a['heads']['material_60']['candidates']))
  h=a['heads']['material_60'];p=100000/1523808;n=285714;ev=10000
  expected=(ev*(1-p)**2+(n-ev)*p**2)/n
  self.assertAlmostEqual(h['sharedExpandedTrainConstantBrier'],expected)
  self.assertAlmostEqual(h['sharedExpandedTrainConstantLogLoss'],
   -(ev*math.log(p)+(n-ev)*math.log1p(-p))/n)
  self.assertTrue(h['candidates'][0]['belowSharedTrainConstantBrier'])
  self.assertFalse(a['heads']['cancellation']['candidates'][0]['belowSharedTrainConstantBrier'])
  self.assertAlmostEqual(h['candidates'][0]['brierMinusSharedTrainConstant'],.03-expected)
 def test_refuse_false_readiness_coverage_tampering_and_leaky_early_choice(self):
  a=fixture();a['customerReady']=True
  with self.assertRaises(ValueError):summarize(a)
  a=fixture();a['source']['sources']=[{}]*24
  with self.assertRaises(ValueError):summarize(a)
  a=fixture();a['heads']['material_60']['oldRaw']['positives']=1
  with self.assertRaises(ValueError):summarize(a)
  a=fixture();a['heads']['material_60']['reviewBudget']['rates']['0.1']['rankers']['expanded_raw']['missed']=0
  with self.assertRaises(ValueError):summarize(a)
  a=fixture();a['heads']['cancellation']['frozenEarlyCalibrationMethodSelections']['expanded_schedule_bank']['developmentOutcomesUsedForMethodChoice']=True
  with self.assertRaises(ValueError):summarize(a)
  a=fixture();a['heads']['cancellation']['pairedDateUncertainty']['interval95']=[float('nan'),0]
  with self.assertRaises(ValueError):summarize(a)
  for invalid in (0,1523809,True):
   a=fixture();a['heads']['cancellation']['trainRows']=invalid
   with self.assertRaises(ValueError):summarize(a)
  a=fixture();a['heads']['material_60']['trainEvents']=a['heads']['material_60']['trainRows']
  with self.assertRaises(ValueError):summarize(a)
if __name__=='__main__':unittest.main()
