import unittest
import numpy as np,pandas as pd
from pilot_e10_cpu_mlp import sample_mask,preprocessor,FIELDS,NUM
class E10Tests(unittest.TestCase):
    def test_sample_uses_only_training_identity(self):
        d=pd.DataFrame({'date':['2025-01-01','2025-06-01','2025-12-01','2026-01-01','2026-03-01'],'split':['train']*3+['calibration','development'],'identity':list('abcde'),'cancellation':[0,1,0,1,0]})
        a=sample_mask(d,2);self.assertEqual(int(a.sum()),2);self.assertFalse(a[3:].any())
        self.assertTrue(np.array_equal(a,sample_mask(d.assign(cancellation=1-d.cancellation),2)))
        with self.assertRaises(ValueError):sample_mask(d.assign(identity='a'),2)
    def test_preprocessing_handles_unknown_category_and_missing_numeric(self):
        d=pd.DataFrame({**{k:['A','B','A'] for k in FIELDS},**{k:[1.,np.nan,2.] for k in NUM}})
        p=preprocessor().fit(d);x=p.transform(d.assign(**{FIELDS[0]:'UNSEEN'}))
        self.assertEqual(x.shape[0],3);self.assertTrue(np.isfinite(x.toarray() if hasattr(x,'toarray') else x).all())
if __name__=='__main__':unittest.main()
