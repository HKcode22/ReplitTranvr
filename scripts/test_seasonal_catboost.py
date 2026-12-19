import unittest
from pathlib import Path
from compare_seasonal_catboost import validate_seasonal,research_rows

class PreCutoffSeasons(unittest.TestCase):
 def test_no_future_or_april_month_may_be_declared_training(self):
  months=['2023-02','2023-05','2023-08','2023-11']
  a={'status':'FOUR_PRE_CUTOFF_2023_SEASONS_DEVELOPMENT_ONLY',
     'trainingOnly':True,'april2024OutcomesRead':False,'customerReady':False,
     'original2024CohortUntouched':True,'sampleFraction':.25,'reservoirCap':100000,
     'selectedSchedules':80000,'predeclaredMonths':months,
     'monthCounts':{m:20000 for m in months},
     'sourceAudit':{'sourceOutcomeAudit':{
      'byServiceMonth':{m:{} for m in months},'protectedHoldoutOutcomesAudited':False}},
     'sourceSha256':[{'filename':'bts_'+m.replace('-','_')+'.csv'} for m in months]}
  self.assertEqual(validate_seasonal(a),tuple(months))
  a['predeclaredMonths'][0]='2024-04'
  with self.assertRaisesRegex(ValueError,'unapproved older-source'):
   validate_seasonal(a)
 def test_original_and_extra_month_window_required(self):
  # Invalid split does not require any actual source files to reject.
  from tempfile import TemporaryDirectory
  import json
  with TemporaryDirectory() as root:
   path=Path(root)/'bad.jsonl'
   path.write_text(json.dumps({'date':'2024-04-05','split':'seasonal_train'})+'\n')
   with self.assertRaisesRegex(ValueError,'leakage from future month'):
    research_rows(path,'seasonal_train')
if __name__=='__main__':unittest.main()
