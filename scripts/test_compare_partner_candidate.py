import unittest
from copy import deepcopy
from compare_partner_candidate import compare
def sample():
 a={'schema':'travnr-pilot-partner-static-predictions-v1',
   'status':'UNVERIFIED_PARTNER_HANDOFF_RESEARCH_ONLY',
   'head':'material_60','sourceFingerprint':'a'*64,
   'modelRecords':[{'role':i,'sha256':h*64,'trainedThrough':'2025-12-31',
      'sourceScope':'BTS_REPORTED_STATIC_FINAL_SCHEDULES_ONLY',
      'asOfVerified':False,'sourceRightsVerified':False}
      for i,h in [('baseline','b'),('partner','c')]],
   'cohort':{'start':'2026-04-01','end':'2026-06-30','previouslyExposed':True,
       'holdoutUsed':False},'rows':[]}
 for i in range(80):
  y=int(i%8==0)
  a['rows'].append({'identity':format(i+1,'064x'),
   'date':f'2026-04-{i%20+1:02d}','label':y,
   'baseline':.12,'partner':.7 if y else .04})
 return a
class PartnerModelHandoff(unittest.TestCase):
 def test_same_source_two_models_named_target_no_promotion(self):
  r=compare(sample())
  self.assertEqual(r['status'],'PAIRED_RETROSPECTIVE_PARTNER_ABLATION_NO_PROMOTION')
  self.assertEqual(r['denominators']['pairedObserved'],80)
  self.assertEqual(r['measured']['partner']['rows'],80)
  self.assertLess(r['measured']['partnerMinusBaselineRawBrier'],0)
  self.assertGreater(r['measured']['partner']['rocAuc'],.9)
  self.assertFalse(r['independentOriginalSourceReadback'])
  self.assertFalse(r['modelPromotionAllowed'])
  self.assertFalse(r['genuineIssuedTMinusTwoModel'])
 def test_no_invented_missing_outcomes_and_scores(self):
  x=sample();x['rows'][0]['label']=None;x['rows'][1]['partner']=None
  r=compare(x)
  self.assertEqual(r['denominators']['unknownLabels'],1)
  self.assertEqual(r['denominators']['missingPartnerScores'],1)
  self.assertEqual(r['denominators']['pairedObserved'],78)
  self.assertEqual(r['denominators']['pairedMissingLabels'],1)
 def test_refuse_unmatched_identity_outside_cohort_source_claims_or_private_fields(self):
  base=sample()
  for edit in [
   lambda v:v['modelRecords'][1].__setitem__('trainedThrough','2026-04-01'),
   lambda v:v['modelRecords'][1].__setitem__('asOfVerified',True),
   lambda v:v['modelRecords'][1].__setitem__('sourceRightsVerified',True),
   lambda v:v['rows'][0].__setitem__('pnr','FAKE'),
   lambda v:v['rows'][0].__setitem__('date','2026-09-01'),
   lambda v:v['rows'][0].__setitem__('label',-1),
   lambda v:v['rows'].append(dict(v['rows'][0])),
   lambda v:v['cohort'].__setitem__('holdoutUsed',True)
  ]:
   bad=deepcopy(base);edit(bad)
   with self.assertRaises(ValueError):compare(bad)
 def test_empty_partner_comparison_refuses_accuracy(self):
  r=compare({**sample(),'rows':[]})
  self.assertIsNone(r['measured'])
  self.assertEqual(r['denominators']['rows'],0)
if __name__=='__main__':unittest.main()
