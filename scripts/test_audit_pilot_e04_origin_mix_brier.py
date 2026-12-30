#!/usr/bin/env python3
"""Pinned source population model-performance shift: adversarial no-network tests."""
import copy,math,unittest
from audit_pilot_e04_origin_mix_brier import (
  summarize,origin_weights,reweight_target,need,TARGETS,MODELS)
from audit_pilot_e04_sample_transport import HUBS,MONTHS

SAMPLE=[10000,9000,8000,7000,9000,8878]
ORIGINAL=[50000,50000,35000,34000,45000,30425]
EVENTS={'cancellation':[200,200,200,200,200,124],
        'material_60':[1000,950,950,900,900,884]}

def fixture():
    cells=[{'month':month,'role':'train' if month.startswith('2025-') else 'calibration',
           'origin':hub,'retained':100,'originalEligible':500}
           for month in MONTHS[:-2] for hub in HUBS]
    for month in MONTHS[-2:]:
        for i,hub in enumerate(HUBS):
            r=SAMPLE[i]//2
            n=ORIGINAL[i]//2
            if month==MONTHS[-1]:
                r+=SAMPLE[i]%2;n+=ORIGINAL[i]%2
            cells.append({'month':month,'role':'development','origin':hub,
                          'retained':r,'originalEligible':n})
    transport={
      'status':'E04_BTS_HISTORICAL_SOURCE_SAMPLE_TRANSPORT_DESCRIPTIVE_ONLY',
      'originMonthStrata':90,'source':'ORIGINAL_BTS_SIX_ORIGIN_SCHEDULE_IDENTITIES_ONLY',
      'perStratum':cells,
      'weightsAppliedToModel':False,'asIssuedScheduleVerified':False,
      'sourceReceiptClockVerified':False,'originalOutcomeGeneralizationEstablished':False,
      'independentProspectiveValidation':False,'customerReady':False,'promotionAllowed':False}
    reports={}
    for target in TARGETS:
        groups={}
        for i,hub in enumerate(HUBS):
            groups[hub]={'known':SAMPLE[i],'events':EVENTS[target][i],
              'status':'DESCRIPTIVE','metrics':{
                name:{'brier':.06+i*.01+j*.002} for j,name in enumerate(MODELS)}}
        scores={name:{'calibrated':{
           'rows':51878,'positives':sum(EVENTS[target]),
           'brier':math.fsum(SAMPLE[i]/51878*groups[hub]['metrics'][name]['brier']
                             for i,hub in enumerate(HUBS))}
             } for name in MODELS}
        reports[target]={'target':target,'actualModelFitCount':4,
          'customerReady':False,'promotionAllowed':False,
          'metrics':scores,'errorSlices':{'origin':groups}}
    return transport,reports

class OriginMixDiagnosticTests(unittest.TestCase):
    def test_independent_full_source_mix_and_matched_loss(self):
        transport,reports=fixture()
        out=summarize(transport,reports)
        self.assertEqual(out['sourceMonths'],list(MONTHS))
        self.assertEqual(out['selectedDevelopmentRows'],51878)
        self.assertEqual(out['originalSourceDevelopmentRows'],244425)
        self.assertEqual(out['newModelFits'],0)
        self.assertFalse(out['promotionAllowed'])
        self.assertFalse(out['independentBlindValidation'])
        self.assertFalse(out['withinOriginSelectionExchangeabilityProven'])
        self.assertEqual(set(out['originShares']),set(HUBS))
        self.assertAlmostEqual(sum(x['originalSourceShare']
                              for x in out['originShares'].values()),1)
        self.assertAlmostEqual(sum(x['sampleShare']
                              for x in out['originShares'].values()),1)
        for target in TARGETS:
            v=out['targets'][target]
            self.assertEqual(v['knownEvents'],sum(EVENTS[target]))
            self.assertEqual(set(v['originMixCandidateBrier']),set(MODELS))
            for model in MODELS:
                x=v['originMixCandidateBrier'][model]
                self.assertGreaterEqual(x['sampleBrier'],0.)
                self.assertGreaterEqual(x['originalOriginMixBrierProxy'],0.)
                self.assertFalse(v['modelPromotionAllowed'])
            self.assertEqual(set(v['pairedToStatic']),set(MODELS)-{'STATIC'})

    def test_model_loss_count_must_match_original_source_sample(self):
        trans,reports=fixture()
        bad=copy.deepcopy(reports)
        bad['cancellation']['errorSlices']['origin'][HUBS[0]]['known']-=1
        with self.assertRaisesRegex(ValueError,'outcome/support census'):
            summarize(trans,bad)
        bad=copy.deepcopy(reports)
        bad['cancellation']['errorSlices']['origin'][HUBS[0]]['events']=0
        with self.assertRaisesRegex(ValueError,'outcome/support census'):
            summarize(trans,bad)
        bad=copy.deepcopy(reports)
        bad['cancellation']['metrics']['STATIC']['calibrated']['brier']+=.01
        with self.assertRaisesRegex(ValueError,'does not reconstruct'):
            summarize(trans,bad)
        bad=copy.deepcopy(reports)
        bad['material_60']['errorSlices']['origin'][HUBS[1]]['metrics']['FAA']['brier']=float('nan')
        with self.assertRaisesRegex(ValueError,'Brier invalid'):
            summarize(trans,bad)

    def test_population_denominators_and_privilege_refused(self):
        trans,reports=fixture()
        for change in [
            lambda t:t.update(originalOutcomeGeneralizationEstablished=True),
            lambda t:t.update(sourceReceiptClockVerified=True),
            lambda t:t.update(weightsAppliedToModel=True),
            lambda t:t.update(originMonthStrata=89),
            lambda t:t['perStratum'][-1].update(originalEligible=0),
            lambda t:t['perStratum'][-1].update(retained=999999)]:
            copy_t=copy.deepcopy(trans);change(copy_t)
            with self.assertRaisesRegex(ValueError,'E04_ORIGIN_LOSS_TRANSPORT_HOLD'):
                summarize(copy_t,reports)
        copy_t=copy.deepcopy(trans)
        copy_t['perStratum'][-1]['origin']='OTHER'
        with self.assertRaises(ValueError):origin_weights(copy_t)

    def test_missing_target_and_false_promotion(self):
        trans,reports=fixture()
        with self.assertRaisesRegex(ValueError,'independent binary'):
            summarize(trans,{'cancellation':reports['cancellation']})
        for k in ('customerReady','promotionAllowed'):
            bad=copy.deepcopy(reports);bad['material_60'][k]=True
            with self.assertRaisesRegex(ValueError,'target/hub model'):
                summarize(trans,bad)
        bad=copy.deepcopy(reports)
        del bad['material_60']['metrics']['FAA']
        with self.assertRaisesRegex(ValueError,'variants changed'):
            summarize(trans,bad)
        with self.assertRaisesRegex(ValueError,'E04_ORIGIN_LOSS_TRANSPORT_HOLD'):
            need(False,'test explicit refusal')

if __name__=='__main__':unittest.main()
