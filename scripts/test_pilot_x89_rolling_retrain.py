import tempfile,unittest
from pathlib import Path
from unittest import mock
import numpy as np,pandas as pd
import pilot_x89_rolling_retrain as x89,pilot_x88_clean_tuning as x88
def synth():
    rng=np.random.default_rng(0);dates=[d.strftime("%Y-%m-%d") for d in pd.date_range("2025-01-01","2025-12-31")];n=len(dates)*40
    m=pd.DataFrame({"date":np.repeat(dates,40),"identity":[str(i) for i in range(n)],"a":rng.random(n),"extra":rng.random(n)})
    for k in x89.FIELDS:m[k]=rng.choice(["x","y"],n)
    for t in x89.TARGETS:m[t]=(rng.random(n)<.1+.2*m.extra).astype(float)
    return m,{"STATIC":list(x89.FIELDS),"FAA":["a"],"WEATHER":[]}
class Tests(unittest.TestCase):
    def test_a_test_month_never_trains_or_maps_itself(self):
        for month in x89.MONTHS[6:]:
            fit,cal=x89.plan(month);self.assertTrue(max(fit)<cal<month)
    def test_rolling_and_clean_tuning_run(self):
        m,g=synth()
        with mock.patch.dict(x89.be.CAT_PARAMS,iterations=8,depth=3,learning_rate=.1),tempfile.TemporaryDirectory() as t:
            r=x89.study(m,g,["extra"],"cancellation",Path(t))
            c=x88.study(m,g,"cancellation",Path(t),{"CAT_BASE":(x88.be.fit_cat,{}),"CAT_D4":(x88.be.fit_cat,dict(depth=4))})
        self.assertIn("slope",r["calibrationAndSubgroups"]["TEST"]["rolling"]);self.assertFalse(c["usesLaterLabelsToChoose"])
        early,late=x88.april_halves(x88.be.Ctx(m,g,"cancellation"))
        self.assertLess(m.date[early].max(),m.date[late].min());self.assertLess(m.date[late].max(),"2025-05-01")
if __name__=="__main__":unittest.main()
