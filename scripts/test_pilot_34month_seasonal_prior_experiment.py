"""Falsification tests: historical labels can never enter training-only seasonal prior."""
import unittest
from copy import deepcopy
from pilot_34month_seasonal_prior_experiment import audit,render,month_estimate,brier,ALPHAS,rate

def fixture():
    all_months=[f'{year}-{month:02d}' for year in (2024,2025) for month in range(1,13)] + [f'2026-{month:02d}' for month in range(1,11)]
    r=dict(schema='travnr-pilot-34-month-schedule-only-two-priority-heads-v1',
      status='ALL_34_MONTHS_SOURCE_SCANNED_800K_SAMPLED_TWO_TARGETS_RESEARCH_ONLY',
      originalMonthlyFiles=34,sourceRowsActuallyParsed=20002715,sampledAfterDedup=800000,
      hashDimensions=8192,julyOctober2026HoldoutOutcomesRead=False,
      trulyNewFutureHoldoutEvaluated=False,
      holdoutOutcomeColumnsExcludedBeforeRowNormalization=True,
      customerReady=False,modelPromotionAllowed=False,dynamicPredictionTimeSourcesUsed=False,
      actualOriginalPublishedScheduleVersionVerified=False,
      originalSourceShaByMonth={m:'f'*64 for m in all_months},headMetrics={})
    for head,multiple in [('cancellation',1),('material_60',3)]:
        train={f'{y}-{m:02d}':{'rows':1000,'events':(10+m+ (y-2024)*3)*multiple}
            for y in (2024,2025) for m in range(1,13)}
        va={f'2026-{m:02d}':{'rows':100,'events':(3+m)*multiple}
            for m in range(1,7)}
        trainp=rate(train)
        const=brier(va,lambda _:trainp)
        r['headMetrics'][head]=dict(
          monthlyKnownCounts=dict(train=train,validation=va),
          trainRows=24000,trainEvents=sum(z['events'] for z in train.values()),
          validationRows=600,validationEvents=sum(z['events'] for z in va.values()),
          holdoutScheduleRowsWithoutReadbackOfOutcomes=97032,
          eligibleForLiveCustomerServing=False,
          trainPrevalenceConstantBaseline={'validationBrier':const},
          validation={'rows':600,'positives':sum(z['events'] for z in va.values()),
             'brier':const-.001})
    return r

class OriginalMonthlyCalendarProofTests(unittest.TestCase):
    def test_two_distinct_realistic_head_denominators_and_true_brier(self):
        r=audit(fixture());self.assertEqual(set(r['results']),{'cancellation','material_60'})
        self.assertEqual(r['originalSourceMonthShaCount'],34)
        self.assertTrue(r['originalJulOctoberHoldoutOutcomesStillSealed'])
        self.assertEqual(r['results']['cancellation']['original2026ValidationRows'],600)
        self.assertIn('calendar prior',render(r).lower())
        self.assertFalse(r['automaticModelPromotion'])
    def test_original_source_role_and_future_outcome_seal_fail_closed(self):
        for name,bad in [('sourceRowsActuallyParsed',19999),
                         ('holdoutOutcomeColumnsExcludedBeforeRowNormalization',False),
                         ('julyOctober2026HoldoutOutcomesRead',True),
                         ('modelPromotionAllowed',True),
                         ('actualOriginalPublishedScheduleVersionVerified',True),
                         ('customerReady',True)]:
            r=fixture();r[name]=bad
            with self.assertRaisesRegex(ValueError,'PILOT_34MONTH_SEASONAL_REFUSED'):audit(r)
    def test_only_exact_34_month_immutable_source_inventory_accepted(self):
        r=fixture();del r['originalSourceShaByMonth']['2026-10']
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
        r=fixture();r['headMetrics']['cancellation']['monthlyKnownCounts']['validation']['2026-07']={'rows':100,'events':3}
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
    def test_impossible_or_different_monthly_numerators_refused(self):
        r=fixture();r['headMetrics']['cancellation']['monthlyKnownCounts']['train']['2024-01']['events']=2000
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
        r=fixture();r['headMetrics']['material_60']['validationEvents']+=1
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
    def test_changing_2026_labels_cannot_change_train_only_alpha_or_frozen_month_prior(self):
        r=fixture();original=audit(r)
        changed=deepcopy(r)
        for h in ('cancellation','material_60'):
            va=changed['headMetrics'][h]['monthlyKnownCounts']['validation']
            for row in va.values():row['events']=min(row['rows'],row['events']+7)
            changed['headMetrics'][h]['validationEvents']=sum(z['events'] for z in va.values())
            p=rate(changed['headMetrics'][h]['monthlyKnownCounts']['train'])
            changed['headMetrics'][h]['trainPrevalenceConstantBaseline']['validationBrier']=brier(va,lambda _:p)
            changed['headMetrics'][h]['validation']['positives']=changed['headMetrics'][h]['validationEvents']
        variant=audit(changed)
        for h in ('cancellation','material_60'):
            a=original['results'][h];b=variant['results'][h]
            self.assertEqual(a['selectedPriorPseudoCountFrom2024To2025Only'],b['selectedPriorPseudoCountFrom2024To2025Only'])
            self.assertEqual([x['forecastFromPrior2024And2025Only'] for x in a['monthDiagnosis']],
                             [x['forecastFromPrior2024And2025Only'] for x in b['monthDiagnosis']])
            self.assertNotEqual(a['frozen2026MonthPriorBrier'],b['frozen2026MonthPriorBrier'])
    def test_exact_month_aggregate_squared_loss_and_no_hindsight_tuning(self):
        counts={'2025-01':{'rows':100,'events':20},'2025-02':{'rows':100,'events':0}}
        expected=(20*(1-.25)**2 + 80*(.25)**2 + 100*(.5)**2)/200
        self.assertAlmostEqual(brier(counts,lambda m:.25 if m=='2025-01' else .5),expected)
        with self.assertRaisesRegex(ValueError,'REFUSED'):
            brier(counts,lambda _:float('nan'))
        self.assertEqual(len(ALPHAS),8)
    def test_comparator_population_tamper_refused(self):
        r=fixture();r['headMetrics']['cancellation']['trainPrevalenceConstantBaseline']['validationBrier']=0.4
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)
        r=fixture();r['headMetrics']['material_60']['validation']['positives']-=1
        with self.assertRaisesRegex(ValueError,'REFUSED'):audit(r)

if __name__=='__main__':unittest.main()
