import unittest,tempfile,hashlib,json
from pathlib import Path
import numpy as np
from catboost import CatBoostClassifier
from frozen_schedule_bundle import freeze_bundle,materialize
from score_frozen_research import score,read_verified_bundle
from test_schedule_bank_features import cohort
from compare_large_priority import FIELDS
class ScorerTests(unittest.TestCase):
 def fixture(self):
  train=cohort().iloc[:3].copy()
  ref=train.copy()
  ref['date']=['2024-01-01','2024-02-01','2024-03-01']
  ref['month']=['1','2','3'];ref['dow']=['1','4','5']
  ref['material_60']=[0,1,0]
  manifest={'status':'PILOT_EXPANDED_2024_SEASON_MATERIAL_CANCEL_RESEARCH_ONLY',
   'holdoutExported':False,'protectedApril2024Excluded':True,
   'julyOctober2026Excluded':True,'codeSha':'test',
   'sources':[{'month':str(x),'sha256':'0'*64} for x in range(25)]}
  frozen=freeze_bundle(ref,train,'material_60',manifest)
  xs=[];ys=[]
  for i,y in enumerate((0,1,0)):
   schedule=train.iloc[i][['date',*FIELDS]].to_dict()
   xs.append(materialize(frozen,schedule,'history'))
   ys.append(y)
  import pandas as pd
  model=CatBoostClassifier(iterations=8,depth=2,learning_rate=.07,
   thread_count=1,verbose=False,allow_writing_files=False)
  model.fit(pd.concat(xs,ignore_index=True),ys,cat_features=list(FIELDS))
  return frozen,train,model
 def test_reconstructed_historical_probability_matches_actual_cbm(self):
  frozen,train,model=self.fixture()
  with tempfile.TemporaryDirectory() as d:
   path=Path(d)/'frozen.cbm';model.save_model(str(path))
   sha=hashlib.sha256(path.read_bytes()).hexdigest()
   f=train.iloc[0][['date',*FIELDS]].to_dict()
   out=score(frozen,path,sha,f,'history')
   x=materialize(frozen,f,'history')
   self.assertAlmostEqual(out['riskProbability'],float(model.predict_proba(x)[:,1][0]))
   self.assertFalse(out['customerReady'])
   self.assertFalse(out['asOfQualified'])
   self.assertFalse(out['alertAuthorized'])
   with self.assertRaises(ValueError):score(frozen,path,'0'*64,f,'history')
   with self.assertRaises(ValueError):score({**frozen,'customerReady':True},path,sha,f,'history')
   with self.assertRaises(ValueError):score(frozen,path,sha,{**f,'pnr':'REDACT'},'history')
   with self.assertRaises(ValueError):score(frozen,path,sha,{**f,'date':'2026-09-01'},'history')
   bundlePath=Path(d)/'frozen.json'
   bundlePath.write_text(json.dumps(frozen,sort_keys=True,separators=(',',':'))+'\n')
   bundleSha=hashlib.sha256(bundlePath.read_bytes()).hexdigest()
   self.assertEqual(read_verified_bundle(bundlePath,bundleSha),frozen)
   with self.assertRaises(ValueError):read_verified_bundle(bundlePath,'0'*64)
   bundlePath.write_text(json.dumps({**frozen,'prior':.98})+'\n')
   with self.assertRaises(ValueError):read_verified_bundle(bundlePath,bundleSha)
   bundlePath.write_text('{"schema":"one","schema":"two"}')
   changedSha=hashlib.sha256(bundlePath.read_bytes()).hexdigest()
   with self.assertRaises(ValueError):read_verified_bundle(bundlePath,changedSha)
 def test_unknown_route_abstains_not_a_low_probability(self):
  frozen,train,model=self.fixture()
  with tempfile.TemporaryDirectory() as d:
   path=Path(d)/'frozen.cbm';model.save_model(str(path))
   f=train.iloc[0][['date',*FIELDS]].to_dict()
   f['dest']='MIA';f['route']='STL-MIA'
   result=score(frozen,path,hashlib.sha256(path.read_bytes()).hexdigest(),f,'history')
   self.assertEqual(result['status'],'RESEARCH_ONLY_INSUFFICIENT_SCHEDULE_SUPPORT')
   self.assertIsNone(result['riskProbability'])
if __name__=='__main__':unittest.main()
