import unittest,numpy as np
from pilot_weekly_challenger_sweep import features,sweep,render,model_grade
from pilot_weekly_multisource_challenger import HORIZONS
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
    targets=('cancel',),featuresets=('STATIC','FAA_TAF'),
    algorithms=('LOGREG_L2','LGBM_REGULARIZED'))
  e=report['experiments']['360']['cancel']
  self.assertEqual(e['candidateCount'],4)
  self.assertFalse(report['customerReady'])
  self.assertEqual(e['candidates'][0]['fittedTrainRows'],152)
  self.assertTrue(all(c['evaluationKnownRows']==76 for c in e['candidates']))
  self.assertTrue(all(c['testRaw']['brier']<1 for c in e['candidates']))
  self.assertTrue(all(c['reviewCapacityOnAllScheduled']['10pct']['reviewed']==8 for c in e['candidates']))
  self.assertTrue(all(not c['commerciallyDeployable'] for c in e['candidates']))
  self.assertIn('NOT CUSTOMER READY',render(report))
 def test_strict_original_pairing_refusal(self):
  with self.assertRaisesRegex(ValueError,'Genuine original'):
   sweep([],{}, {},{'customerReady':False})
if __name__=='__main__':unittest.main()
