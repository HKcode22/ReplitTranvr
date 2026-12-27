import unittest,tempfile
from pathlib import Path
import numpy as np,pandas as pd
from pilot_combined_plan_conflict_models import run_target,FAA,WX,FIELDS,DEST_COLUMNS,NAMES,PLAN_FIELDS,TARGET_COUNTS

class CombinedPlanConflictTests(unittest.TestCase):
 def test_matched_source_and_actual_miniature_fits(self):
    dates=np.repeat([f'{month}-{day:02d}' for month in ('2025-01','2026-01','2026-02','2026-03') for day in range(1,9)],16)
    n=len(dates);rng=np.random.default_rng(42)
    d=pd.DataFrame({'date':dates,'identity':[f'{i+1:064x}' for i in range(n)],
        'origin':'STL','carrier':'WN','cancellation':np.arange(n,dtype=float)%2,'material_60':np.arange(n,dtype=float)%2})
    base=pd.DataFrame({**{k:['A','B']*(n//2) for k in FIELDS},**{k:rng.normal(size=n) for k in (*FAA,*WX,*DEST_COLUMNS)}})
    corrected=base.copy();corrected.loc[corrected.index[::3],PLAN_FIELDS]=np.nan
    network=rng.normal(size=(n,len(NAMES)))
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        for target in TARGET_COUNTS:
            r=run_target(d,base,corrected,network,target,root/target)
            self.assertEqual(r['actualModelFitCount'],4)
            self.assertTrue(all(len(v['inputFeatures'])==TARGET_COUNTS[target] for v in r['models'].values()))
            self.assertEqual(len(r['pairedCorrectedMinusOriginalBrier']),6)
            self.assertTrue(all(not v['slopeCalibration']['developmentLabelsUsed'] for v in r['models'].values()))
            self.assertFalse(r['customerReady'])
        bad=corrected.copy();bad.iloc[0,10]=12345.
        with self.assertRaises(ValueError):run_target(d,base,bad,network,'cancellation',root/'bad')
        fabricated=corrected.copy();fabricated.loc[0,PLAN_FIELDS[0]]=12345.
        with self.assertRaises(ValueError):run_target(d,base,fabricated,network,'cancellation',root/'fabricated')
if __name__=='__main__':unittest.main()
