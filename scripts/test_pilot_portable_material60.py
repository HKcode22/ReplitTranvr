import unittest,copy,tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from pilot_portable_material60 import (
    FIELDS,SCHEDULE_COLS,SCHEDULE_NAMES,freeze_reference,validate_reference,apply_reference,
    validate_rows,load_bundle,digest,score)
from pilot_train_reference_features import schedule_features

class PortableMaterial(unittest.TestCase):
    def rows(self):
        return pd.DataFrame([
          ['AA','ORD','LAX','ORD-LAX','1','3','8','2','3'],
          ['UA','ORD','LAX','ORD-LAX','4','2','8','2','3'],
          ['AA','ORD','STL','ORD-STL','1','3','12','3','1'],
          ['AA','ORD','LAX','ORD-LAX','1','4','8','2','3'],
          ['AA','DEN','ATL','DEN-ATL','2','0','8','2','3'],
        ],columns=FIELDS,index=[1,4,7,8,9])
    def test_exact_frozen_reference_parity(self):
        x=self.rows()
        s=x.assign(date=['2025-01-01','2025-04-01','2025-01-08','2026-01-01','2026-02-01'])[list(SCHEDULE_COLS)]
        ref=validate_reference(freeze_reference(s))
        self.assertEqual(ref['trainScheduleRows'],3)
        actual=apply_reference(ref,x)[list(SCHEDULE_NAMES)]
        np.testing.assert_allclose(actual.to_numpy(),schedule_features(s).to_numpy(),rtol=0,atol=0,equal_nan=True)
        pd.testing.assert_frame_equal(actual,apply_reference(ref,x.iloc[::-1])[list(SCHEDULE_NAMES)].loc[x.index])
        self.assertEqual(actual.loc[9,'ref_log_count_origin'],0)
        self.assertTrue(np.isnan(actual.loc[9,'ref_route_origin_share']))
        bad=copy.deepcopy(ref);bad['groups']['origin']['["ORD"]']=2
        with self.assertRaises(ValueError):validate_reference(bad)
        bad=copy.deepcopy(ref);bad['laterReferenceRowsUsed']=True
        with self.assertRaises(ValueError):validate_reference(bad)
        with self.assertRaises(ValueError):freeze_reference(s.assign(label=0))
    def test_anonymous_inputs_and_tampered_manifest_rejected(self):
        x=self.rows()
        with self.assertRaises(ValueError):validate_rows(x.assign(traveler='private'))
        with self.assertRaises(ValueError):validate_rows(x.assign(route='bad'))
        with self.assertRaises(ValueError):validate_rows(x.assign(hourbin='1'))
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);(p/'manifest.json').write_bytes(b'{}')
            with self.assertRaisesRegex(ValueError,'Manifest SHA mismatch'):load_bundle(p,'0'*64)
            with self.assertRaises(ValueError):load_bundle(p,digest(b'{}'))
            with self.assertRaises(ValueError):score(p,'0'*64,[dict(x.iloc[0])|{'private':'no'}])
if __name__=='__main__':unittest.main()
