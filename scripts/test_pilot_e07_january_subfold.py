import unittest
import numpy as np
from pilot_e07_january_subfold import january_chronological_diagnostic

class JanuarySubfoldTests(unittest.TestCase):
    def cohort(self):
        d=np.repeat([f'2026-01-{n:02d}' for n in range(1,32)],50)
        p=np.linspace(.05,.7,len(d))
        y=(np.arange(len(d))%5==0).astype(int)
        return p,y,d

    def test_strict_earlier_train_later_validation_and_four_fit_design(self):
        p,y,d=self.cohort()
        out=january_chronological_diagnostic(p,y,d)
        self.assertEqual(out['trainRows'],1000)
        self.assertEqual(out['validationRows'],550)
        self.assertEqual(out['validationDayCount'],11)
        self.assertEqual(out['trainEvents'],200)
        self.assertEqual(out['validationEvents'],110)
        self.assertEqual(out['newCalibrationOptimizerFits'],2)
        self.assertEqual(set(out['metrics']),{'EARLY_GLOBAL','PLATT_LOGIT','BETA_MONOTONE'})
        self.assertFalse(out['modelPromotionAllowed'])
        self.assertFalse(out['independentBlindValidation'])
        self.assertFalse(out['labelPublicationClocksQualified'])
        for family,fit in out['calibrationFits'].items():
            self.assertEqual(fit['fitRows'],1000)
            self.assertEqual(fit['fitMonth'],'2026-01')
            self.assertFalse(fit['developmentLabelsUsed'])
            self.assertTrue(out['pairedCandidateMinusEarlyGlobal'][family]['noPromotion'])
        self.assertTrue(all(np.isfinite(x['brier']) for x in out['metrics'].values()))

    def test_refuses_february_sealed_month_and_missing_valid_dates(self):
        p,y,d=self.cohort()
        for bad in ['2026-02-01','2024-04-01','2026-01-32','2026-01-00']:
            modified=d.copy();modified[-1]=bad
            with self.assertRaises(ValueError):january_chronological_diagnostic(p,y,modified)
        with self.assertRaises(ValueError):january_chronological_diagnostic(p[:-1],y,d)
        with self.assertRaises(ValueError):january_chronological_diagnostic(np.full(len(p),np.nan),y,d)

    def test_requires_real_early_and_late_class_support_and_seven_dates(self):
        p,y,d=self.cohort()
        zero=january_chronological_diagnostic(p,np.zeros_like(y),d)
        self.assertEqual(zero['status'],'RETROSPECTIVE_JANUARY_SUBFOLD_SUPPORT_HOLD')
        self.assertEqual(zero['newCalibrationOptimizerFits'],0)
        self.assertIsNone(zero['metrics'])
        self.assertIn('EARLY_JANUARY_MIN_CLASS_100_NOT_MET',zero['holdReasons'])
        late=y.copy();late[d>='2026-01-21']=0
        v=january_chronological_diagnostic(p,late,d)
        self.assertIn('LATE_JANUARY_MIN_CLASS_20_NOT_MET',v['holdReasons'])
        self.assertEqual(v['newCalibrationOptimizerFits'],0)
        d2=d.copy();d2[d2>='2026-01-21']='2026-01-21'
        v=january_chronological_diagnostic(p,y,d2)
        self.assertIn('LATE_JANUARY_FEWER_THAN_SEVEN_DATES',v['holdReasons'])
        d3=d.copy();d3[d3<='2026-01-20']='2026-01-21'
        v=january_chronological_diagnostic(p,y,d3)
        self.assertIn('EARLY_JANUARY_MIN_CLASS_100_NOT_MET',v['holdReasons'])
        self.assertEqual(v['newCalibrationOptimizerFits'],0)

if __name__=='__main__':unittest.main()
