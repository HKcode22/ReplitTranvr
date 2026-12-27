import csv,tempfile,unittest
from pathlib import Path
from pilot_combined_target_evaluation import labels,evaluate,digest
class TargetEvaluation(unittest.TestCase):
 def test_missing_never_negative(self):
    self.assertEqual(labels({}),dict(cancellation=None,material_60=None,dot=None,departure_15=None))
    self.assertEqual(labels({'Cancelled':'1.00'})['material_60'],1)
    self.assertIsNone(labels({'Cancelled':'0.00','DepDelay':''})['material_60'])
    self.assertEqual(labels({'Cancelled':'0','DepDelay':'60'})['material_60'],1)
    self.assertIsNone(labels({'Cancelled':'0','ArrDel15':'0'})['dot'])
    self.assertEqual(labels({'Diverted':'1'})['dot'],1)
 def fixture(self,root):
    o=root/'out.csv';p=root/'p.csv';q=root/'q.csv'
    o.write_text('key,date,Cancelled,Diverted,ArrDel15,DepDelay\na,2026-02-01,1,,,\nb,2026-02-01,0,0,0,0\nc,2026-02-01,,,,\nd,2026-02-01,1,,,\ne,2026-02-01,0,0,0,0\ne,2026-02-01,1,,,\n')
    p.write_text('key,p\na,0.8\nb,0.1\nc,0.9\n')
    q.write_text('key,p\na,0.7\nb,0.2\nc,0.95\nd,0.8\n')
    m={'target':'cancellation','horizonMinutes':120,'fitThrough':'2025-12-31','calibrationThrough':'2026-01-31','predictionSha256':digest(p),'trainingPrevalence':.02}
    return o,p,q,m
 def test_coverage_unknown_duplicates_and_same_target(self):
    with tempfile.TemporaryDirectory() as t:
        o,p,q,m=self.fixture(Path(t))
        r=evaluate(o,{'A':(p,m),'B':(q,{**m,'predictionSha256':digest(q)})},'cancellation',120,'2026-02-01','2026-02-01')
        self.assertEqual(r['eligibleSchedules'],4);self.assertEqual(r['commonScoredSchedules'],3)
        self.assertEqual(r['eligibleUnknownOutcomes'],1);self.assertEqual(r['knownEventsOutsideCommonSupport'],1)
        self.assertEqual(r['outcomeCensus']['quarantinedRows'],2)
        self.assertEqual(r['models']['A']['matchedKnownGrade']['knownRows'],2)
        cap=r['commonScoredAdvisorCapacity']['capacities']['0.1']['models']['A']
        self.assertEqual(cap['unknownOutcomeReviews'],1)
 def test_full_roster_budget_reports_abstention_and_coverage(self):
    with tempfile.TemporaryDirectory() as t:
        o,p,q,m=self.fixture(Path(t))
        # 20 additional known negatives without predictions; no fabricated scores.
        with o.open('a') as f:
            for i in range(20):f.write(f'x{i},2026-02-01,0,0,0,0\n')
        r=evaluate(o,{'A':(p,m),'B':(q,{**m,'predictionSha256':digest(q)})},'cancellation',120,'2026-02-01','2026-02-01')
        matched=r['commonScoredAdvisorCapacity']
        self.assertEqual(matched['cohort'],'INDEPENDENCE_NOT_ESTABLISHED_BY_THIS_EVALUATOR')
        self.assertEqual(matched['denominator'],'COMMON_SCORED_SCHEDULES_INCLUDING_UNKNOWN_LABELS')
        self.assertEqual(matched['capacities']['0.1']['reviewSlots'],1)
        cap=r['fullRosterAdvisorCapacity']['capacities']['0.2']
        self.assertEqual(cap['eligibleSchedules'],24)
        self.assertEqual(cap['dailyCapacitySlots'],5)
        self.assertEqual(cap['models']['A']['actualReviews'],3)
        self.assertEqual(cap['models']['A']['unusedReviewSlots'],2)
        self.assertEqual(cap['models']['A']['missedKnownEvents'],1)
        self.assertEqual(cap['models']['A']['unknownOutcomeReviews'],1)
        self.assertEqual(cap['models']['B']['caughtKnownEvents'],2)
        for model in cap['models'].values():
            self.assertEqual(model['actualReviews']+model['unusedReviewSlots'],5)
            self.assertEqual(model['caughtKnownEvents']+model['knownFalseReviews']+model['unknownOutcomeReviews'],model['actualReviews'])
 def test_cross_target_ranking_not_probability(self):
    with tempfile.TemporaryDirectory() as t:
        o,p,q,m=self.fixture(Path(t));m['target']='dot'
        with self.assertRaises(ValueError):evaluate(o,{'A':(p,m)},'cancellation',120,'2026-02-01','2026-02-01')
        r=evaluate(o,{'A':(p,m)},'cancellation',120,'2026-02-01','2026-02-01',True)
        self.assertEqual(r['models']['A']['gradeMode'],'CROSS_TARGET_RANK_ONLY')
        self.assertIsNone(r['models']['A']['matchedKnownGrade']['probabilityMetrics'])
 def test_overlap_hash_and_horizon(self):
    with tempfile.TemporaryDirectory() as t:
        o,p,q,m=self.fixture(Path(t))
        for patch in ({'fitThrough':'2026-02-01'},{'calibrationThrough':'2026-02-01'},{'horizonMinutes':360},{'predictionSha256':'0'*64}):
            with self.assertRaises(ValueError):evaluate(o,{'A':(p,{**m,**patch})},'cancellation',120,'2026-02-01','2026-02-01')
if __name__=='__main__':unittest.main()
