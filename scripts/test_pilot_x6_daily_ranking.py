import unittest
import numpy as np,pandas as pd
from pilot_x6_daily_ranking import grouped_fit_rows,fit_monotone,apply_map,scores
class RankingTests(unittest.TestCase):
    def test_contiguous_order_and_fit_only(self):
        d=pd.DataFrame({"date":["2025-02-01","2025-01-01","2025-01-01","2025-07-01"],"identity":["b","c","a","d"]})
        ix,g,days=grouped_fit_rows(d,np.array([True,True,True,False]))
        self.assertEqual(ix.tolist(),[2,1,0]);self.assertEqual(g.tolist(),[2,1])
        with self.assertRaises(ValueError):grouped_fit_rows(d,np.ones(4,dtype=bool))
    def test_calibration_monotone_and_role(self):
        p=np.linspace(-3,3,400);y=np.array([0]*200+[1]*200);dates=np.array(["2025-05-01"]*400)
        m=fit_monotone(p,y,dates);q=apply_map(p,m)
        self.assertTrue(np.all(np.diff(q)>0));self.assertTrue(np.all((q>=0)&(q<=1)))
        dates[0]="2025-07-01"
        with self.assertRaises(ValueError):fit_monotone(p,y,dates)
        with self.assertRaises(ValueError):apply_map(p,{**m,"slope":-1})
    def test_every_ranker_scores_and_reloads_natively(self):
        # Regression for the first X6 CI failure: CatBoostRanker.predict rejects prediction_type.
        import tempfile,os
        from catboost import CatBoostRanker,CatBoostClassifier,Pool
        from lightgbm import LGBMRanker,LGBMClassifier,Booster
        rng=np.random.default_rng(1);n=400
        X=pd.DataFrame({"a":rng.normal(size=n),"c":rng.choice(["x","y","z"],n)});y=(X.a+rng.normal(size=n)>1).astype(int).to_numpy();g=np.repeat(np.arange(20),20)
        with tempfile.TemporaryDirectory() as t:
            r=CatBoostRanker(loss_function="YetiRank",iterations=10,verbose=0,thread_count=2);r.fit(Pool(X,y,group_id=g,cat_features=["c"]))
            r.save_model(os.path.join(t,"r.cbm"));nr=CatBoostRanker();nr.load_model(os.path.join(t,"r.cbm"))
            self.assertTrue(np.allclose(scores(r,X,True,True),scores(nr,X,True,True),atol=1e-9))
            c=CatBoostClassifier(iterations=10,verbose=0,thread_count=2);c.fit(X,y,cat_features=["c"])
            self.assertEqual(scores(c,X,True,False).shape,(n,))
            Xl=X.assign(c=X.c.astype("category"))
            lr=LGBMRanker(n_estimators=5,verbose=-1);lr.fit(Xl,y,group=[20]*20)
            lr.booster_.save_model(os.path.join(t,"l.txt"))
            self.assertTrue(np.allclose(scores(lr,Xl,False,True),scores(Booster(model_file=os.path.join(t,"l.txt")),Xl,False,True),atol=1e-9))
            lc=LGBMClassifier(n_estimators=5,verbose=-1);lc.fit(Xl,y)
            self.assertEqual(scores(lc,Xl,False,False).shape,(n,))
if __name__=="__main__":unittest.main()
