import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x14_weather_ablation_audit as x14
def synth(per_day=70,seed=4):
    rng=np.random.default_rng(seed);rows=[];hubs=list(x14.HUBS)
    for m in range(1,13):
        for day in (3,8,13,18,23,27,28):
            for i in range(per_day):
                hub=hubs[i%6];rows.append(dict(split="train",date=f"2025-{m:02d}-{day:02d}",identity="%064x"%(len(rows)*7919+1),carrier=["AA","DL","UA"][i%3],origin=hub,dest=hubs[(i+1)%6],
                    route=hub+"-"+hubs[(i+1)%6],month=str(m),dow=str(day%7),hour=str(int(rng.integers(5,23))),hourbin=str(int(rng.integers(4))),distancebin=str(i%3),localMinute=600))
    d=pd.DataFrame(rows);n=len(d)
    f=pd.DataFrame(rng.normal(size=(n,len(x14.FAA_COLS))),columns=list(x14.FAA_COLS));w=pd.DataFrame(rng.normal(size=(n,len(x14.WX_COLS)))+5,columns=list(x14.WX_COLS))
    z=.9*f.iloc[:,0].to_numpy()+.9*(w.iloc[:,0].to_numpy()-5)+.25*(d.hour.astype(int).to_numpy()-14)-1.0+rng.normal(size=n)*.5
    d["cancellation"]=(rng.random(n)<1/(1+np.exp(-z))).astype(float);d["material_60"]=np.maximum(d.cancellation,(rng.random(n)<.1).astype(float))
    return d,f,w
class X14Tests(unittest.TestCase):
    def test_masks_remove_only_their_group(self):
        d,f,w=synth(6);x=x14.feature_sets(d,f,w)["JOINT"]
        q=x14.apply_mask(x,"FAA_DOWN");self.assertTrue(q[list(x14.FAA_COLS)].isna().all().all());self.assertFalse(q[list(x14.WX_COLS)].isna().any().any())
        q=x14.apply_mask(x,"BOTH_DOWN");self.assertTrue(q[list(x14.WX_COLS)].isna().all().all());self.assertEqual(q.origin.tolist(),x.origin.tolist())
        with self.assertRaises(ValueError):x14.apply_mask(x,"OTHER")
    def test_psi_and_audit_flag_problems(self):
        a=np.random.default_rng(1).normal(size=2000)
        self.assertLess(x14.psi(a,a),.01);self.assertGreater(x14.psi(a,a+2),.25);self.assertGreater(x14.psi(a,np.where(a>0,np.nan,a)),.25)
        d,f,w=synth(6);f.iloc[:,1]=1.;d.loc[d.index[1],"identity"]=d.identity.iloc[0]
        r=x14.data_audit(d,f,w);self.assertEqual(r["duplicateIdentities"],1);self.assertIn(f.columns[1],r["constantColumns"]);self.assertEqual(len(r["months"]),12)
    def test_end_to_end_train_leakage_and_verdict(self):
        d,f,w=synth()
        with mock.patch.dict(x14.CAT_PARAMS,iterations=40,depth=4,learning_rate=.1),mock.patch.dict(x14.PARAMS,n_estimators=40,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r={k:x14.train_target(d,f,w,k,Path(t)/k) for k in x14.TARGETS}
        v=r["cancellation"]
        self.assertEqual(len(v["fits"]),8);self.assertTrue(all(q["lastFitDate"]<="2025-04-30" for q in v["fits"]))
        self.assertTrue(v["leakage"]["shuffledLabelPass"],v["leakage"])
        p=v["periods"]["LATER"];self.assertLess(p["metrics"]["CATBOOST_JOINT"]["brier"],p["metrics"]["PREVALENCE"]["brier"])
        self.assertLess(p["paired"]["CATBOOST_JOINT-minus-CATBOOST_FAA"]["brier"]["interval95"][1],0)  # synthetic weather signal is detected
        self.assertIn("weatherAddsValueSupported",x14.verdict(r))
if __name__=="__main__":unittest.main()
