import json,tempfile,unittest
from pathlib import Path
from pilot_weekly_multisource_challenger import experiment,render,feats,safe_metric,workload,HORIZONS
class MatchedResearchLightGBMTests(unittest.TestCase):
 def test_matched_april_date_split_two_targets_four_horizons_and_baseline(self):
  dates=[f'2026-04-{i:02d}' for i in range(1,8)]
  schedules=[];groups={h:[] for h in HORIZONS}
  for day in dates:
   for i in range(65):
    n=len(schedules);sched={'flightDate':day,'origin':('ATL','ORD','STL')[i%3],
      'scheduledLocalMinute':540+(i%10)*60}
    schedules.append(sched)
    for h in HORIZONS:
     labels={'cancel':int(i%11==0),'material':int(i%11==0 or i%7==0),
       'dot':int(i%3==0)}
     source={'scheduleStatic':{'carrier':('AA','UA','DL')[i%3],
         'destination':'SFO','distanceMiles':200+i,'scheduledLocalHour':9+i%10,
         'dayOfWeek':1,'month':4},
       'sourceFeatures':{'feature_'+str(k):i%3 if k%2==0 else None for k in range(26)}}
     groups[h].append({'date':day,'ordinal':n,'schedule':sched,
      'source':source,'labels':labels})
  report=experiment(schedules,groups,{
   'originalBtsSha256':'a'*64,'privateJoinedVectorSha256':'b'*64})
  self.assertEqual(report['originalDistinctBtsReportRows'],455)
  self.assertEqual(report['trainDates'],dates[:4])
  self.assertEqual(report['historicalTestDates'],dates[5:])
  self.assertFalse(report['customerReady'])
  for h in HORIZONS:
   for target in ('cancel','material'):
    a=report['outcomes'][str(h)][target]
    self.assertEqual(a['status'],'EXPLORATORY_MODELS_FITTED_SOURCE_ONLY')
    self.assertEqual(a['trainKnownRows'],260)
    self.assertEqual(a['testKnownRows'],130)
    self.assertEqual(len(a['candidates']),2)
    self.assertTrue(0<=a['candidates'][0]['testUncalibrated']['brier']<=1)
    self.assertTrue(a['candidates'][1]['inputColumns']>a['candidates'][0]['inputColumns'])
    self.assertEqual(a['candidates'][1]['sourceFeatureClockProof'],
      'HISTORICAL_ISSUED_PROXY_ONLY_NOT_ORIGINAL_RECEIPT')
    for cand in a['candidates']:
     self.assertEqual([x['reviewCapacityFractionOfAllScheduled'] for x in cand['testAllScheduledDailyReviewBudget']],[.05,.1,.2])
     reviews=cand['testAllScheduledDailyReviewBudget'][1]
     self.assertEqual(reviews['reviewed'],14)
     self.assertEqual(reviews['reviewed'],reviews['knownDisruptionsCaught']+reviews['knownFalseReviews']+reviews['unknownOutcomeReviews'])
     self.assertFalse(reviews['incumbentFlightAwareOrTravelPlexStatusFeedCompared'])
  self.assertIn('NOT customer ready',render(report))
  self.assertIn('Advisor daily review workload',render(report))
 def test_missing_data_and_invalid_probabilities_not_turned_into_negative_outcomes(self):
  s={'origin':'STL'};row={'scheduleStatic':{'carrier':None,'destination':None,
    'distanceMiles':None,'scheduledLocalHour':9,'dayOfWeek':4,'month':4},
    'sourceFeatures':{'a':None,'b':1}}
  x=feats(s,row,True)
  self.assertEqual(x['src_a_missing'],1);self.assertEqual(x['src_a_value'],0)
  self.assertEqual(x['src_b_missing'],0)
  self.assertEqual(x['carrier=UNKNOWN'],1)
  self.assertEqual(safe_metric([0,1],[.1,.8])['events'],1)
  with self.assertRaisesRegex(ValueError,'finite probability'):
   safe_metric([0,1],[0.5,float('nan')])
  sample=[{'date':'2026-04-06','ordinal':i,'labels':{'material':None if i==0 else int(i==1)}} for i in range(20)]
  w=workload(sample,[1-i/21 for i in range(20)],{'2026-04-06':20},
   ('2026-04-06',),'material',.10)
  self.assertEqual(w['reviewed'],2)
  self.assertEqual(w['unknownOutcomeReviews'],1)
  self.assertEqual(w['knownDisruptionsCaught'],1)
  self.assertEqual(w['knownFalseReviews'],0)
  with self.assertRaisesRegex(ValueError,'review-ranking probability'):
   workload(sample,[float('nan')]*20,{'2026-04-06':20},('2026-04-06',),'material',.1)
if __name__=='__main__':unittest.main()
