"""Synthetic end-to-end smoke test of X9/X10 train(): exercises fit, native reload, masks, maps, routing, capacity, paired CI.
Synthetic data only; proves plumbing, says nothing about model quality."""
import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x9_routed_ranker as x9,pilot_x10_catboost_grid as x10
from pilot_e05_full_year_faa_robustness import FIELDS,FAA,NET_FAA
from pilot_six_hub_methistory import HUBS
def synth(seed=3,per_day=200):
    rng=np.random.default_rng(seed);rows=[];hubs=list(HUBS)
    for m in range(1,9):
        for day in (3,10,17,24):
            for i in range(per_day):
                dt=f"2025-{m:02d}-{day:02d}";hub=hubs[i%len(hubs)]
                rows.append(dict(date=dt,identity=("%064x"%(len(rows)*7919+1)),split="train",carrier=["AA","DL","UA"][i%3],origin=hub,dest=hubs[(i+1)%len(hubs)],
                    route=hub+"-"+hubs[(i+1)%len(hubs)],month=m,dow=day%7,hour=int(rng.integers(5,23)),hourbin=str(int(rng.integers(0,4))),distancebin=str(i%3)))
    d=pd.DataFrame(rows);F=rng.normal(size=(len(d),len(FAA)+len(NET_FAA)));x=pd.concat([d[list(FIELDS)].copy(),pd.DataFrame(F,columns=list(FAA)+list(NET_FAA))],axis=1)
    for k in ("month","dow","hour"):x[k]=x[k].astype(str)
    z=.9*F[:,0]+.7*F[:,6]+.25*(d.hour.to_numpy()-14)-.6+rng.normal(size=len(d))*.5
    d["cancellation"]=(rng.random(len(d))<1/(1+np.exp(-z))).astype(float);d["material_60"]=np.maximum(d.cancellation,(rng.random(len(d))<.1).astype(float))
    d.loc[rng.random(len(d))<.05,["cancellation","material_60"]]=np.nan
    d["localMinute"]=0;return d,x
class E2E(unittest.TestCase):
    def test_x9_and_x10_plumbing(self):
        d,x=synth()
        cp=dict(x9.CAT_PARAMS,iterations=80,depth=4,learning_rate=.1)
        with mock.patch.dict(x9.CAT_PARAMS,cp),mock.patch.object(x10,"GRID",{"DEFAULT_D6_LR035":(3,.1,15),"D4_LR035":(4,.1,15),"D8_LR035":(5,.1,15),"D6_LR070":(3,.2,15),"D4_LR070":(4,.2,15),"D6_LR035_I600":(3,.1,30)}):
            with tempfile.TemporaryDirectory() as t:
                o=Path(t);r=x9.train(d,x,"cancellation",o)
                self.assertEqual(len(r["fits"]),3);self.assertEqual(set(r["routing"]),set(x9.SCENARIOS))
                for st,q in r["routing"].items():self.assertIn(q["routeS1"],("BINARY","RANK"));self.assertIsInstance(q["seedsAgree"],bool)
                self.assertTrue(all(f["nativeReloadParity"] for f in r["fits"]));self.assertEqual(sum(len(f["maps"]) for f in r["fits"]),12)
                self.assertTrue(all(not m["evaluationLabelsUsed"] for f in r["fits"] for m in f["maps"].values()))
                self.assertTrue(all(f["lastFitDate"]<="2025-03-31" for f in r["fits"]))
                for q in r["scenarios"].values():self.assertIn("ROUTED_S1",q["metrics"]);self.assertFalse(q["allScheduledCapacity"]["selectedUsingLabels"])
            with tempfile.TemporaryDirectory() as t:
                r=x10.train(d,x,"material_60",Path(t))
                self.assertEqual(len(r["fits"]),6);self.assertIn(r["chosen"],x10.GRID)
                self.assertTrue(all(f["lastFitDate"]<="2025-03-31" for f in r["fits"]))
                for q in r["scenarios"].values():self.assertEqual(len(q["metrics"]),6)
if __name__=="__main__":unittest.main()
