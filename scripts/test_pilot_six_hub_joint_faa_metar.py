import unittest
import numpy as np
import pandas as pd
from pilot_six_hub_joint_faa_metar import (
 qualify,check_arrays,frame,mask_source_family,training_source_dropout,source_dropout_label,DROPOUT_SCENARIOS,HEADS,GROUPS,FAA,WX)
from compare_family_catboost import FIELDS
class JointSources(unittest.TestCase):
 def setup_data(self):
  m=dict(status='SIX_HUB_ORIGINAL_BTS_SCHEDULE_OUTCOME_BLIND_RESEARCH_ONLY',
   noProtectedJulOct2026Dates=True,codeSha='sourcehead',
   originalFlightCohortSha256='a'*64,
   parts=dict(train=2,calibration=1,comparison=1))
  f=dict(schema='travnr-pilot-six-hub-original-faa-pre-model-source-audit-v1',
   sourceOriginalBtsSha256='a'*64,sourceFeatureNames=list(FAA),
   horizonsMinutes=[360,120],sourceOriginalBtsEligibleFlights=4,
   noIndividualFlightSourceVectorsUploaded=True,
   originalHistoricalReceiverTimestampVerified=False,customerReady=False,
   sourceSignedRecordCountBySplitAndHorizon={
    h:{role:{'UNKNOWN':n} for role,n in m['parts'].items()}
     for h in ('360','120')})
  w=dict(schema='travnr-pilot-six-hub-iem-metar-original-source-audit-v1',
   sourceShaOfJoinedOriginalBts='a'*64,codeSha='sourcehead',
   sourceFeatures=list(WX),horizonsMinutes=[360,120],
   originalObservedAirportMonths=60,knownBtsFlightPopulation=4,
   noOutputFlightIdentitiesOrRawWeatherRecords=True,
   realOriginalProviderObservedIssuedTimeReceiptVerified=False,
   customerReady=False,coverage={h:dict(roles={
    role:{'MATCHED_ARCHIVE_OBSERVATION_PROXY':n}
    for role,n in m['parts'].items()}) for h in ('360','120')})
  return m,f,w
 def test_same_original_population_and_unknown_receiver_not_fake(self):
  m,f,w=self.setup_data()
  self.assertEqual(qualify(m,f,w),'a'*64)
  with self.assertRaisesRegex(ValueError,'SHA mismatch'):
   qualify(m,{**f,'sourceOriginalBtsSha256':'b'*64},w)
  with self.assertRaisesRegex(ValueError,'live'):
   qualify(m,f,{**w,'realOriginalProviderObservedIssuedTimeReceiptVerified':True})
 def test_real_four_source_variants_keep_nans_and_no_inf(self):
  self.assertEqual(HEADS,('cancellation','material_60'))
  self.assertEqual(GROUPS,('STATIC','FAA','METAR','JOINT'))
  f=np.full((4,12),np.nan,dtype=np.float32)
  w=np.full((4,18),np.nan,dtype=np.float32)
  self.assertTrue(check_arrays({'360':f,'120':f},{'360':w,'120':w},4))
  with self.assertRaisesRegex(ValueError,'source row and numeric missingness'):
   check_arrays({'360':f,'120':f},{'360':w,'120':w[:,:17]},4)
  s=pd.DataFrame([{k:'AA' for k in FIELDS} for _ in range(4)])
  for group,n in [('STATIC',9),('FAA',21),('METAR',27),('JOINT',39)]:
   x=frame(s,f,w,group)
   self.assertEqual(len(x.columns),n)
   if group=='JOINT':
    self.assertTrue(np.isnan(x['faa_active_valid_gs_proxy'].iloc[0]))
    self.assertTrue(np.isnan(x['wx_tmpf'].iloc[0]))
 def test_source_outage_masks_only_selected_family_without_mutating_original(self):
  base=pd.DataFrame([{k:'AA' for k in FIELDS} for _ in range(4)])
  x=frame(base,np.ones((4,12)),np.ones((4,18))*2,'JOINT')
  for family,missing,remaining in [('FAA',list(FAA),list(WX)),('METAR',list(WX),list(FAA)),('BOTH',list(FAA)+list(WX),[])]:
   z=mask_source_family(x,family)
   self.assertTrue(z[missing].isna().all().all())
   self.assertTrue(z[remaining].notna().all().all())
   pd.testing.assert_frame_equal(z[list(FIELDS)],base)
   self.assertFalse(x[list(FAA)+list(WX)].isna().any().any())
  with self.assertRaisesRegex(ValueError,'Unknown outage'):
   mask_source_family(x,'ADB')
 def test_source_availability_dropout_is_outcome_blind_and_train_only(self):
  x=frame(pd.DataFrame([{k:'AA' for k in FIELDS} for _ in range(250)]),
   np.ones((250,12),dtype=np.float32),
   np.ones((250,18),dtype=np.float32)*2,'JOINT')
  identities=np.array(['FLIGHT_ID_'+str(i) for i in range(250)])
  trainmask=np.array([i%5!=0 for i in range(250)],dtype=bool)
  a,counts=training_source_dropout(x,trainmask,identities,120)
  self.assertEqual(sum(counts.values()),200)
  self.assertEqual(set(counts),set(DROPOUT_SCENARIOS))
  self.assertTrue(all(z>0 for z in counts.values()))
  pd.testing.assert_frame_equal(x,x.copy())
  pd.testing.assert_frame_equal(a.loc[~trainmask],x.loc[~trainmask])
  pd.testing.assert_frame_equal(a[list(FIELDS)],x[list(FIELDS)])
  for i in np.flatnonzero(trainmask):
   role=source_dropout_label(identities[i],120)
   if role in ('FAA','BOTH'):self.assertTrue(a.loc[i,list(FAA)].isna().all())
   else:self.assertTrue(a.loc[i,list(FAA)].notna().all())
   if role in ('METAR','BOTH'):self.assertTrue(a.loc[i,list(WX)].isna().all())
   else:self.assertTrue(a.loc[i,list(WX)].notna().all())
 def test_dropout_state_depends_only_on_identity_horizon_not_target_or_row_order(self):
  ids=['flight'+str(i) for i in range(100)]
  self.assertEqual([source_dropout_label(i,120) for i in ids],
   [source_dropout_label(i,120) for i in list(reversed(ids))][::-1])
  self.assertNotEqual([source_dropout_label(i,120) for i in ids],
   [source_dropout_label(i,360) for i in ids])
  for invalid in ('',None):
   with self.assertRaisesRegex(ValueError,'Nonempty immutable'):
    source_dropout_label(invalid,120)
  with self.assertRaisesRegex(ValueError,'studied source horizons'):
   source_dropout_label('flight',24)
  x=frame(pd.DataFrame([{k:'AA' for k in FIELDS} for _ in range(4)]),
   np.ones((4,12)),np.ones((4,18)),'JOINT')
  with self.assertRaisesRegex(ValueError,'role masks'):
   training_source_dropout(x,np.ones(3,dtype=bool),np.array(ids[:4]),120)
if __name__=='__main__':unittest.main()
