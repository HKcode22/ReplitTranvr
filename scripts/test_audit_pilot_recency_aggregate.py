"""Fictional source-free corruption tests for the pinned recency aggregate."""
import copy
import unittest
from audit_pilot_recency_aggregate import audit


def example(modes=('UNIFORM', 'HALF_LIFE_45D', 'HALF_LIFE_90D', 'HALF_LIFE_180D')):
    code_sha = 'a' * 40
    def metrics(rows, positives, brier):
        return dict(rows=rows, positives=positives, brier=brier,
                    rocAuc=.6, averagePrecision=.55, ece=.01)
    periods = {
        'history': dict(scheduled=4, known=4, unknown=0, events=1),
        'train': dict(scheduled=4, known=4, unknown=0, events=2),
        'calibration': dict(scheduled=4, known=4, unknown=0, events=1),
        'comparison': dict(scheduled=4, known=4, unknown=0, events=2),
    }
    months = {'2026-04': dict(scheduled=2, known=2, unknown=0, events=1),
              '2026-05': dict(scheduled=1, known=1, unknown=0, events=0),
              '2026-06': dict(scheduled=1, known=1, unknown=0, events=1)}
    values = {'UNIFORM': .2, 'HALF_LIFE_45D': .195,
              'HALF_LIFE_90D': .19, 'HALF_LIFE_180D': .18}
    fit_values = {mode: values[mode] for mode in modes}
    fits = {}
    for mode, value in fit_values.items():
        fits[mode] = dict(weightAudit=dict(uniqueFitRows=4, fitEvents=2,
             effectiveSampleSizeKish=4, weightMean=1,
             monthlyWeightShares={f'2025-{i:02d}': 1/12 for i in range(1,13)}),
             fitSecondsMeasured=.2,
             validationRawBeforeIntercept=metrics(4, 1, .25),
             comparisonRaw=metrics(4, 2, value),
             comparisonCalibrated=metrics(4, 2, value),
             comparisonMonthlyCalibrated={mo: metrics(v['known'],v['events'],value)
                 for mo,v in months.items()})
    review = {'capacities': {rate:dict(fraction=float(rate),scheduledFlights=4,
                knownPositiveEvents=2,unknownOutcomes=0,reviewSlots=3,
                models={mode:dict(caughtKnownEvents=1,missedKnownEvents=1,
                  knownFalseReviews=2,unknownOutcomeReviews=0) for mode in fits})
             for rate in ('0.05','0.1','0.2')}}
    head = dict(models=fits,frozenReferenceRows=4,allComparisonSchedules=4,
        unknownComparisonLabels=0,knownRows=dict(train=4,calibration=4,comparison=4),
        events=dict(train=2,calibration=1,comparison=2),featureColumns=list(range(23)),
        allScheduledDailyReview=review,
        weightedMinusUniformPairedDayBootstrap={
            mode:dict(catboostMinusNodeBrierPoint=value-fit_values['UNIFORM'],
                 notProspective=True,noPromotion=True)
            for mode,value in fit_values.items() if mode!='UNIFORM'})
    report = dict(schema='travnr-pilot-21month-fixed-recency-weighting-v1',
        source=dict(codeSha=code_sha,months=list(range(21)),holdoutExported=False),
        sourceManifestSha256='src',fitCount=len(('cancellation','material_60'))*len(modes),
        policies={mode:{'UNIFORM':None,'HALF_LIFE_45D':45,
                        'HALF_LIFE_90D':90,'HALF_LIFE_180D':180}[mode] for mode in modes},
        heads={h:copy.deepcopy(head) for h in ('cancellation','material_60')},
        customerReady=False,modelPromotionAllowed=False,holdoutOutcomesRead=False,
        evaluationUsedForSelection=False,candidateWeightsUploaded=False,
        originalAsOfReceiptsVerified=False)
    census = dict(schema='travnr-recency-independent-label-census-v1',
        reportSha256='report', sourceManifestSha256='src',
        customerReady=False,modelPromotionAllowed=False,
        partitions={h:copy.deepcopy(periods) for h in ('cancellation','material_60')},
        monthly={h:copy.deepcopy(months) for h in ('cancellation','material_60')})
    return report, census


class RecencyAggregateAuditTests(unittest.TestCase):
    def run_audit(self, report, census):
        return audit(report, census, 'report','census','a'*40)

    def test_fictional_matching_aggregate(self):
        r,c=example()
        audited=self.run_audit(r,c)
        self.assertEqual(audited['status'],'PINNED_AGGREGATE_CONSISTENT_NOT_LIVE')
        self.assertIn('HALF_LIFE_45D',audited['heads']['cancellation']['fits'])

    def test_legacy_six_fit_three_policy_aggregate_remains_auditable(self):
        r,c=example(('UNIFORM','HALF_LIFE_90D','HALF_LIFE_180D'))
        audited=self.run_audit(r,c)
        self.assertEqual(set(audited['heads']['material_60']['fits']),
                         {'UNIFORM','HALF_LIFE_90D','HALF_LIFE_180D'})

    def test_policy_values_and_fit_count_are_bound_to_the_fixed_protocol(self):
        for change in [
            lambda r,c:r['policies'].update(HALF_LIFE_45D=90),
            lambda r,c:r.update(fitCount=6),
            lambda r,c:r['policies'].update(UNIFORM=0)]:
            r,c=example();change(r,c)
            with self.assertRaisesRegex(ValueError,'PILOT_RECENCY_AUDIT_REFUSED'):
                self.run_audit(r,c)

    def test_tampered_train_event_or_monthly_denominator(self):
        for change in [
            lambda r,c:c['partitions']['material_60']['train'].update(events=3),
            lambda r,c:c['monthly']['cancellation']['2026-04'].update(known=3),
            lambda r,c:r['heads']['cancellation']['models']['UNIFORM']['comparisonCalibrated'].update(positives=99)]:
            r,c=example();change(r,c)
            with self.assertRaisesRegex(ValueError,'PILOT_RECENCY_AUDIT_REFUSED'):
                self.run_audit(r,c)

    def test_forged_captures_or_study_rights(self):
        for change in [
            lambda r,c:r['heads']['cancellation']['allScheduledDailyReview']['capacities']['0.1']['models']['UNIFORM'].update(caughtKnownEvents=3),
            lambda r,c:r.update(modelPromotionAllowed=True),
            lambda r,c:c.update(reportSha256='wrong')]:
            r,c=example();change(r,c)
            with self.assertRaisesRegex(ValueError,'PILOT_RECENCY_AUDIT_REFUSED'):
                self.run_audit(r,c)

    def test_paired_delta_cannot_disagree_with_brier(self):
        r,c=example()
        r['heads']['material_60']['models']['HALF_LIFE_90D']['comparisonCalibrated']['brier']=.15
        with self.assertRaisesRegex(ValueError,'PILOT_RECENCY_AUDIT_REFUSED'):
            self.run_audit(r,c)


if __name__ == '__main__':
    unittest.main()
