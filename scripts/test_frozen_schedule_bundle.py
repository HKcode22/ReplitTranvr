import unittest
import numpy as np
import pandas as pd
from frozen_schedule_bundle import freeze_bundle,materialize,write_bundle
from compare_large_priority import rate_features,FIELDS
from schedule_bank_features import train_only_schedule_bank
from schedule_network_features import train_only_schedule_network
from schedule_holiday_features import lookup
from test_schedule_bank_features import cohort
class FrozenBundleTests(unittest.TestCase):
 def test_exact_single_schedule_parity_and_label_mutation_invariance(self):
  source=cohort();train=source.iloc[:3].copy()
  ref=source.iloc[:3].copy()
  ref['date']=['2024-01-01','2024-02-01','2024-03-01']
  ref['month']=['1','2','3'];ref['dow']=['1','4','5'];ref['material_60']=[0,1,0]
  manifest={'status':'PILOT_EXPANDED_2024_SEASON_MATERIAL_CANCEL_RESEARCH_ONLY',
   'holdoutExported':False,'protectedApril2024Excluded':True,
   'julyOctober2026Excluded':True,'codeSha':'abc','sources':[]}
  b=freeze_bundle(ref,train,'material_60',manifest)
  target=source.iloc[[3]].copy()
  hist,_=rate_features(ref,target,'material_60')
  bank=train_only_schedule_bank(train,target)
  network=train_only_schedule_network(train,target)
  holiday=lookup(target)
  expected=pd.concat([hist,bank,network,holiday],axis=1)
  actual=materialize(b,target.iloc[0][['date',*FIELDS]].to_dict(),'holiday')
  self.assertEqual(list(actual.columns),list(expected.columns))
  for k in FIELDS:self.assertEqual(actual.loc[0,k],expected.iloc[0][k])
  np.testing.assert_allclose(actual.loc[0,expected.columns[len(FIELDS):]].to_numpy(dtype=float),
   expected.iloc[0][expected.columns[len(FIELDS):]].to_numpy(dtype=float),atol=1e-6,rtol=1e-6)
  self.assertEqual(len(materialize(b,target.iloc[0][['date',*FIELDS]].to_dict(),'history').columns),23)
  self.assertEqual(len(materialize(b,target.iloc[0][['date',*FIELDS]].to_dict(),'bank').columns),39)
  self.assertEqual(len(materialize(b,target.iloc[0][['date',*FIELDS]].to_dict(),'network').columns),50)
  # Outcome label mutation cannot affect original-history or train-only schedule counts.
  altered=train.assign(cancelled=1,material_60=0,actualTail='X')
  frozen=freeze_bundle(ref.assign(Cancelled=1),altered,'material_60',manifest)
  self.assertEqual(b['bank'],frozen['bank'])
  self.assertEqual(b['referenceRows'],3)
  self.assertEqual(b['trainSchedules'],3)
  self.assertAlmostEqual(b['prior'],1/3)
  # A change to the earlier reference target must not contaminate the
  # training-only frequency network, but must alter historical risk tables.
  changed_ref=ref.copy();changed_ref.loc[0,'material_60']=1
  altered_ref=freeze_bundle(changed_ref,train,'material_60',manifest)
  self.assertEqual(b['bank'],altered_ref['bank'])
  self.assertEqual(b['networkCounts'],altered_ref['networkCounts'])
  self.assertNotEqual(b['prior'],altered_ref['prior'])
  self.assertEqual(b['networkCounts'],frozen['networkCounts'])
 def test_release_and_source_forgery_are_rejected(self):
  f=cohort();train=f.iloc[:3]
  ref=train.copy();ref['date']=['2024-01-01','2024-02-01','2024-03-01']
  ref['month']=['1','2','3'];ref['dow']=['1','4','5'];ref['cancellation']=[0,1,0]
  manifest={'status':'PILOT_EXPANDED_2024_SEASON_MATERIAL_CANCEL_RESEARCH_ONLY',
   'holdoutExported':False,'protectedApril2024Excluded':True,
   'julyOctober2026Excluded':True,'codeSha':'abc','sources':[]}
  b=freeze_bundle(ref,train,'cancellation',manifest)
  schedule=f.iloc[3][['date',*FIELDS]].to_dict()
  with self.assertRaises(ValueError):materialize({**b,'customerReady':True},schedule,'history')
  with self.assertRaises(ValueError):materialize(b,{**schedule,'outcome':1},'history')
  with self.assertRaises(ValueError):materialize(b,{**schedule,'date':'2026-07-01'},'history')
  with self.assertRaises(ValueError):freeze_bundle(ref,train,'cancellation',
   {**manifest,'holdoutExported':True})
if __name__=='__main__':unittest.main()
