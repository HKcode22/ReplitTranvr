import unittest,numpy as np
from pilot_weekly_challenger_sweep import features,sweep,render,model_grade,select_by_validation_reviews,training_source_dropout
from pilot_weekly_multisource_challenger import HORIZONS
from pilot_weekly_source_outage import mask_original_source_families
class AlternativeModelMatchedSourceTests(unittest.TestCase):
 def test_source_ablation_is_not_future_label_and_isolates_faa_taf(self):
  record={'schedule':{'origin':'ATL'},
   'source':{'scheduleStatic':{'carrier':'DL','destination':'SFO',
   'distanceMiles':875,'scheduledLocalHour':12,'dayOfWeek':2,'month':4},
   'sourceFeatures':{'faa_gdp_signed_active_proxy':1,
      'faa_gdp_bounds_unknown':None,'taf_wind_knots':13,'taf_ceiling_ft_proxy':None}}}
  for mode,kept,dropped in [('STATIC',None,'src_faa_'),
   ('FAA_ONLY','src_faa_','src_taf_'),('TAF_ONLY','src_taf_','src_faa_'),
   ('FAA_TAF','src_taf_',None)]:
   out=features(record,mode)
   self.assertIn('origin=ATL',out)
   if kept:self.assertTrue(any(x.startswith(kept) for x in out))
   if dropped:self.assertFalse(any(x.startswith(dropped) for x in out))
  self.assertEqual(features(record,'FAA_ONLY')['src_faa_gdp_bounds_unknown_missing'],1)
 def test_unused_family_frozen_feature_maps_are_exact_even_with_null_missingness(self):
  record={'schedule':{'origin':'ORD','flightDate':'2026-04-06'},
   'source':{'scheduleStatic':{'carrier':'AA','destination':'SFO',
     'distanceMiles':1800,'scheduledLocalHour':9,'dayOfWeek':1,'month':4},
    'sourceFeatures':{**{'faa_'+str(i):(None if i%2 else float(i)) for i in range(21)},
      **{'taf_'+str(i):(None if i%2 else float(i)) for i in range(5)}}},
   'labels':{'cancel':0,'material':0,'dot':0}}
  for group,outage in [
      ('STATIC','FAA_UNAVAILABLE'),('STATIC','TAF_UNAVAILABLE'),
      ('STATIC','BOTH_UNAVAILABLE'),('FAA_ONLY','TAF_UNAVAILABLE'),
      ('TAF_ONLY','FAA_UNAVAILABLE')]:
   with self.subTest(group=group,outage=outage):
    modified=mask_original_source_families(record,outage)
    self.assertEqual(features(record,group),features(modified,group))
    self.assertEqual(record['source']['sourceFeatures']['faa_0'],0.0)
    self.assertEqual(record['source']['sourceFeatures']['taf_0'],0.0)
  for group,outage in [('FAA_ONLY','FAA_UNAVAILABLE'),
       ('TAF_ONLY','TAF_UNAVAILABLE'),('FAA_TAF','BOTH_UNAVAILABLE')]:
   with self.subTest(group=group,outage=outage):
    modified=mask_original_source_families(record,outage)
    self.assertNotEqual(features(record,group),features(modified,group))
 def test_actual_sklearn_and_lightgbm_fit_two_groups_with_no_promotion(self):
  dates=[f'2026-04-{day:02d}' for day in range(1,8)]
  s=[];groups={h:[] for h in HORIZONS}
  for day in dates:
   for i in range(38):
    ordinal=len(s);schedule={'flightDate':day,'origin':('ATL','STL','ORD')[i%3],
      'scheduledLocalMinute':600+i%13*5}
    s.append(schedule)
    row={'scheduleStatic':{'carrier':('AA','UA','DL')[i%3],
     'destination':('SFO','JFK')[i%2],'distanceMiles':700+i,
     'scheduledLocalHour':10,'dayOfWeek':i%7+1,'month':4},
     'sourceFeatures':{'faa_'+str(k):None if k%3 else float(i%2) for k in range(21)}|
       {'taf_'+str(k):None if k%2 else float(i%3) for k in range(5)}}
    label={'cancel':int(i%9==0),'material':int(i%4==0),
      'dot':int(i%3==0)}
    for h in HORIZONS:
     groups[h].append({'date':day,'ordinal':ordinal,'source':row,
       'schedule':schedule,'labels':label})
  manifest={'originalBtsSha256':'a'*64,'privateJoinedVectorSha256':'b'*64}
  original={'originalDistinctBtsReportRows':len(s),
    'originalJoinedPrivateSha256':'b'*64,
    'trainDates':dates[:4],'validationDate':dates[4],
    'historicalTestDates':dates[5:],
    'customerReady':False,'outcomes':{'360':{'cancel':{
       'trainKnownRows':152,'validationKnownRows':38,'testKnownRows':76,
       'candidates':[{'model':'STATIC_SCHEDULE_ONLY',
         'testUncalibrated':{'brier':.1,'rocAuc':.5,'averagePrecision':.1}}]}}}}
  report=sweep(s,groups,manifest,original,horizons=(360,),
    targets=('cancel',),featuresets=('STATIC','FAA_ONLY','TAF_ONLY','FAA_TAF'),
    algorithms=('LOGREG_L2','LGBM_REGULARIZED'))
  e=report['experiments']['360']['cancel']
  self.assertEqual(e['candidateCount'],8)
  d=e['trainingSourceDropoutResearchOnly']
  self.assertTrue(d['sameUniqueFitFlightCount'])
  self.assertEqual(sum(d['candidate']['trainingSourceDropoutCounts'].values()),152)
  self.assertEqual(set(d['comparisons']),{'ORIGINAL','FAA_UNAVAILABLE','TAF_UNAVAILABLE','BOTH_UNAVAILABLE'})
  self.assertTrue(all(x['dropoutReview']['reviewed']==8 for x in d['comparisons'].values()))
  self.assertFalse(d['customerReady'])
  self.assertFalse(report['customerReady'])
  self.assertEqual(e['candidates'][0]['fittedTrainRows'],152)
  self.assertTrue(all(c['evaluationKnownRows']==76 for c in e['candidates']))
  self.assertTrue(all(c['testRaw']['brier']<1 for c in e['candidates']))
  self.assertTrue(all(c['reviewCapacityOnAllScheduled']['10pct']['reviewed']==8 for c in e['candidates']))
  self.assertTrue(all(c['validationDayReview10pct']['reviewed']==4 for c in e['candidates']))
  self.assertEqual(e['validationReviewerSelectionResearchOnly']['customerReady'],False)
  self.assertFalse(e['validationReviewerSelectionResearchOnly']['selectionUsedEvaluationOutcomes'])
  self.assertIn('validation reviewer capacity',render(report))
  self.assertTrue(all(not c['commerciallyDeployable'] for c in e['candidates']))
  for c in e['candidates']:
   self.assertTrue(c['sourceOutageExperimentNoNewFits'])
   outages=c['sameFrozenModelPostFitSourceOutages']
   self.assertEqual(set(outages),{'FAA_UNAVAILABLE','TAF_UNAVAILABLE','BOTH_UNAVAILABLE'})
   for scenario,result in outages.items():
    self.assertEqual(result['sameHistoricalTestKnownRows'],76)
    self.assertEqual(result['sameHistoricalAllScheduledRows'],76)
    self.assertFalse(result['fitOrCalibrationRepeatedForOutage'])
    self.assertFalse(result['commerciallyDeployable'])
    self.assertEqual(result['outageTop10pctAllScheduled']['reviewed'],8)
    self.assertEqual(result['originalTop10pctAllScheduled']['reviewed'],8)
    no_op=(c['featureGroup']=='STATIC' or
       c['featureGroup']=='FAA_ONLY' and scenario=='TAF_UNAVAILABLE' or
       c['featureGroup']=='TAF_ONLY' and scenario=='FAA_UNAVAILABLE')
    self.assertEqual(result['originalFeatureFamilyWasNotUsed'],no_op)
    if no_op:
     self.assertEqual(result['outageMinusOriginalRawBrier'],0)
     self.assertEqual(result['fractionKnownTestScoresChanged'],0)
     self.assertEqual(result['deltaKnownCaughtAtSameDailyCapacity'],0)
     self.assertEqual(result['deltaKnownFalseReviewsAtSameDailyCapacity'],0)

  self.assertIn('NOT CUSTOMER READY',render(report))
 def test_review_policy_uses_only_validation_metrics_not_future_evaluation(self):
  # Stronger April 6-7 test ranking cannot influence a decision based
  # on known-label hits at April 5's fixed 10% review capacity.
  entries=[
   {'algorithm':'EXTRA_TREES','featureGroup':'STATIC','commerciallyDeployable':False,
    'validationRaw':{'brier':.2},'testRaw':{'brier':.0001},
    'reviewCapacityOnAllScheduled':{'10pct':{'knownDisruptionsCaught':999}},
    'validationDayReview10pct':{'knownDisruptionsCaught':1,'knownFalseReviews':9,
      'unknownOutcomeReviews':0,'reviewed':10}},
   {'algorithm':'LGBM_REGULARIZED','featureGroup':'FAA_TAF','commerciallyDeployable':False,
    'validationRaw':{'brier':.3},'testRaw':{'brier':.99},
    'reviewCapacityOnAllScheduled':{'10pct':{'knownDisruptionsCaught':0}},
    'validationDayReview10pct':{'knownDisruptionsCaught':3,'knownFalseReviews':7,
      'unknownOutcomeReviews':0,'reviewed':10}}]
  self.assertEqual(select_by_validation_reviews(entries)['algorithm'],'LGBM_REGULARIZED')
  entries[0]['testRaw']['brier']=0
  entries[0]['reviewCapacityOnAllScheduled']['10pct']['knownDisruptionsCaught']=100000
  self.assertEqual(select_by_validation_reviews(entries)['algorithm'],'LGBM_REGULARIZED')
  entries[1]['validationDayReview10pct']['unknownOutcomeReviews']=1
  with self.assertRaisesRegex(ValueError,'REFUSED'):select_by_validation_reviews(entries)
 def test_training_dropout_is_deterministic_label_blind_and_fit_only(self):
  rows=[{'date':'2026-04-01','ordinal':i,'schedule':{'origin':'ATL'},
   'labels':{'cancel':i%2},'source':{'scheduleStatic':{},'sourceFeatures':
    {**{'faa_'+str(k):float(k) for k in range(21)},**{'taf_'+str(k):float(k) for k in range(5)}}}}
   for i in range(80)]
  masked,c=training_source_dropout(rows)
  changed=[dict(r,labels={'cancel':1-r['labels']['cancel']}) for r in reversed(rows)]
  other,cc=training_source_dropout(changed)
  self.assertEqual(c,cc)
  self.assertEqual([r['source'] for r in masked],[r['source'] for r in reversed(other)])
  self.assertEqual(sum(c.values()),80)
  self.assertTrue(all(v>0 for v in c.values()))
  self.assertTrue(all(r['source']['sourceFeatures']['taf_0']==0 for r in rows))
  self.assertEqual([r['labels'] for r in masked],[r['labels'] for r in rows])
  with self.assertRaises(ValueError):training_source_dropout([dict(rows[0],date='2026-04-06')])
  with self.assertRaises(ValueError):training_source_dropout([rows[0],rows[0]])
 def test_strict_original_pairing_refusal(self):
  with self.assertRaisesRegex(ValueError,'Genuine original'):
   sweep([],{}, {},{'customerReady':False})
if __name__=='__main__':unittest.main()
