import unittest,tempfile,json
from pathlib import Path
import numpy as np,pandas as pd
from pilot_combined_destination_network_models import run_target,FAA,WX,FIELDS,DEST_COLUMNS,NAMES,VARIANTS
from priority_calibration import fit_slope,apply_slope

class CombinedDestinationNetworkTests(unittest.TestCase):
 def test_slope_does_not_use_development_labels_and_preserves_order(self):
    p=np.linspace(.02,.98,128);y=(np.arange(128)%3==0).astype(int)
    a=fit_slope(p,y);self.assertFalse(a['developmentLabelsUsed'])
    self.assertTrue(np.all(np.diff(apply_slope(p,a))>0))
    with self.assertRaises(ValueError):fit_slope(p,np.ones(128))
 def test_four_actual_fits_calibration_and_fixed_budget(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2})
    d.loc[d.date.eq('2026-02-01').idxmax(),'cancellation']=np.nan
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},
      **{k:rng.normal(size=n) for k in (*FAA,*WX,*DEST_COLUMNS)}})
    network=rng.normal(size=(n,len(NAMES)));network[::2,2:]=np.nan
    with tempfile.TemporaryDirectory() as tmp:
        out=Path(tmp)/'target';r=run_target(d,base,network,'cancellation',out)
        self.assertEqual(r['actualModelFitCount'],4);self.assertEqual(len(r['fixedEnsembles']),4)
        self.assertEqual(r['knownRowsByRole']['development'],255)
        self.assertEqual(len(r['pairedSlopeMinusInterceptBrier']),6)
        for k,m in r['models'].items():
            self.assertEqual(len(m['inputFeatures']),57 if k.endswith(VARIANTS[0]) else 69)
            self.assertFalse(m['slopeCalibration']['developmentLabelsUsed'])
        for cap in r['allScheduledAdvisorCapacity']['capacities'].values():
            self.assertEqual(cap['scheduledFlights'],256)
            for m in cap['models'].values():
                self.assertEqual(m['caughtKnownEvents']+m['knownFalseReviews']+m['unknownOutcomeReviews'],cap['reviewSlots'])
        self.assertEqual(json.loads((out/'partial-fit-receipts.json').read_text())['actualCompletedFitCount'],4)
        self.assertFalse(r['customerReady'])
if __name__=='__main__':unittest.main()
