import unittest,json,tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_source_evolution_models import enhanced,roles,encode,fixed_mean,fit_candidate,DELTAS,CROSSES,FIELDS,FAA,WX
class TestSourceEvolution(unittest.TestCase):
 def vectors(self):
    return pd.DataFrame({**{k:['A','B'] for k in FIELDS},
      **{k:[2.,np.nan] for k in (*FAA,*WX)}})
 def test_change_is_earlier_to_current_and_unknown_stays_unknown(self):
    now=self.vectors();earlier=self.vectors()
    earlier.loc[0,DELTAS[0]]=1.
    out=enhanced(now,earlier)
    self.assertEqual(out.shape[1],53)
    self.assertEqual(out.loc[0,'change_T6_to_T2_'+DELTAS[0]],1.)
    self.assertTrue(np.isnan(out.loc[1,'change_T6_to_T2_'+DELTAS[0]]))
    self.assertTrue(np.isnan(out.loc[1,'interaction_'+CROSSES[0][0]+'__'+CROSSES[0][1]]))
    self.assertEqual(now.shape[1],39)
 def test_reordered_identity_index_refused(self):
    now=self.vectors()
    with self.assertRaises(ValueError):enhanced(now,now.iloc[::-1])
 def test_roles_exclude_q2_protected_and_unknown(self):
    d=pd.DataFrame({'date':['2025-01-01','2026-01-01','2026-02-01','2026-03-01','2026-04-01','2026-07-01'],'cancellation':[1,0,1,np.nan,1,1]})
    mask,known=roles(d,'cancellation')
    self.assertEqual(mask['development'].tolist(),[False,False,True,True,False,False])
    self.assertEqual(known['development'].tolist(),[False,False,True,False,False,False])
 def test_training_category_only(self):
    x=self.vectors()
    enc=encode(x,np.array([True,False]))
    self.assertTrue(pd.isna(enc.loc[1,FIELDS[0]]))
 def test_fixed_ensemble_is_not_tuned_to_labels(self):
    np.testing.assert_allclose(fixed_mean([.1,.8],[.3,.2]),[.2,.5])
    with self.assertRaises(ValueError):fixed_mean([.1],[.2,.3])
    with self.assertRaises(ValueError):fixed_mean([np.nan],[.2])
 def test_actual_both_model_apis_and_serialization_before_network(self):
    # Tiny generated fixture ONLY for exercising fit/score/JSON; no scientific result.
    n=360
    dates=['2025-01-01']*120+['2026-01-01']*120+['2026-02-01']*120
    d=pd.DataFrame({'date':dates,'origin':['STL']*n,'carrier':['WN']*n,'cancellation':np.arange(n)%2})
    x=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
       **{k:np.arange(n,dtype=float)%11 for k in (*FAA,*WX)}})
    mask,known=roles(d,'cancellation')
    with tempfile.TemporaryDirectory() as tmp:
        for alg in ('LightGBM','CatBoost'):
            r,p=fit_candidate(x,d,'cancellation',alg,mask,known,Path(tmp))
            self.assertEqual(len(p),120)
            self.assertEqual(r['fitRows'],120)
            self.assertEqual(len(r['modelSha256RunnerOnly']),64)
            json.dumps(r,allow_nan=False)
if __name__=='__main__':unittest.main()
