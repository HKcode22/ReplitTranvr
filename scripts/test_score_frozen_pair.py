import unittest,hashlib,tempfile
from pathlib import Path
import pandas as pd
from catboost import CatBoostClassifier
from score_frozen_pair import join_predictions,score_pair
from test_score_frozen_research import ScorerTests
from frozen_schedule_bundle import materialize
from compare_large_priority import FIELDS

def result(head,p,unsupported=False):
 return {'head':head,
  'riskProbability':None if unsupported else p,
  'status':('RESEARCH_ONLY_INSUFFICIENT_SCHEDULE_SUPPORT' if unsupported
            else 'RESEARCH_ONLY_RETROSPECTIVE_SCHEDULE_PROXY'),
  'customerReady':False,'asOfQualified':False,
  'alertAuthorized':False,'actionAuthorized':False}

class PairedResearchTests(unittest.TestCase):
 def test_coherence_and_abstention_are_not_silent_probability_adjustments(self):
  out=join_predictions(result('cancellation',.12),result('material_60',.26))
  self.assertTrue(out['outcomeFamilyConsistent'])
  self.assertAlmostEqual(out['materialMinusCancellationProbability'],.14)
  self.assertIsNone(out['conditionalOperatedDelay60Probability'])
  self.assertFalse(out['customerReady'])
  bad=join_predictions(result('cancellation',.43),result('material_60',.22))
  self.assertEqual(bad['status'],'RESEARCH_ONLY_TWO_HEADS_INCONSISTENT_ABSTAIN_COMBINED')
  self.assertFalse(bad['outcomeFamilyConsistent'])
  self.assertEqual(bad['cancellationProbability'],.43)
  self.assertEqual(bad['directCancellationOr60MinuteDepartureDelayProbability'],.22)
  self.assertTrue(bad['compositeProbabilityNeverClampedOrInvented'])
  neither=join_predictions(result('cancellation',None,True),result('material_60',None,True))
  self.assertIsNone(neither['materialMinusCancellationProbability'])
  self.assertIsNone(neither['outcomeFamilyConsistent'])
  with self.assertRaises(ValueError):
   join_predictions(result('cancellation',.2),result('material_60',None,True))
  with self.assertRaises(ValueError):
   join_predictions(result('material_60',.2),result('material_60',.3))
  with self.assertRaises(ValueError):
   join_predictions({**result('cancellation',.2),'customerReady':True},result('material_60',.3))
  with self.assertRaises(ValueError):
   join_predictions(result('cancellation',float('nan')),result('material_60',.3))
 def test_true_cbm_two_head_scoring_and_frozen_source_cohort_pair(self):
  bundle,train,model=ScorerTests().fixture()
  cb={**bundle,'head':'cancellation'}
  with tempfile.TemporaryDirectory() as d:
   directory=Path(d)
   material=directory/'material.cbm';model.save_model(str(material))
   x=pd.concat([
    materialize(cb,train.iloc[i][['date',*FIELDS]].to_dict(),'history')
    for i in range(3)],ignore_index=True)
   cancel_model=CatBoostClassifier(iterations=8,depth=2,learning_rate=.08,
    thread_count=1,verbose=False,allow_writing_files=False)
   cancel_model.fit(x,[1,0,0],cat_features=list(FIELDS))
   cancel=directory/'cancel.cbm';cancel_model.save_model(str(cancel))
   s=train.iloc[0][['date',*FIELDS]].to_dict()
   out=score_pair(cb,cancel,hashlib.sha256(cancel.read_bytes()).hexdigest(),
    bundle,material,hashlib.sha256(material.read_bytes()).hexdigest(),s,'history')
   self.assertEqual(out['schema'],'travnr-pilot-retrospective-paired-risk-v1')
   self.assertFalse(out['customerReady'])
   self.assertFalse(out['alertAuthorized'])
   self.assertIsNotNone(out['cancellationProbability'])
   with self.assertRaises(ValueError):
    score_pair({**cb,'sourceCodeSha':'forged'},cancel,
     hashlib.sha256(cancel.read_bytes()).hexdigest(),
     bundle,material,hashlib.sha256(material.read_bytes()).hexdigest(),s,'history')
   with self.assertRaises(ValueError):
    score_pair(cb,cancel,'0'*64,bundle,material,
     hashlib.sha256(material.read_bytes()).hexdigest(),s,'history')
if __name__=='__main__':unittest.main()
