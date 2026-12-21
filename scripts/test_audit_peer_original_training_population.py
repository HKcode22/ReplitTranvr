import datetime as dt
import tempfile
import unittest
from pathlib import Path
from audit_peer_original_training_population import audit,bucket_date,count_dates
class OriginalTrainingPopulationSafety(unittest.TestCase):
 def test_exact_training_validation_and_blind_months_and_invalids(self):
    dates=[
      dt.date(2025,9,30),dt.date(2025,10,1),
      dt.datetime(2026,8,31,12,0),dt.date(2026,9,1),
      dt.date(2026,9,30),"2026-10-01","2026-10-31",
      dt.date(2026,11,1),None,"NaT"
    ]
    result=count_dates(dates)
    self.assertEqual(result,{"train":2,"calibration":2,"blind_october":2,
                             "outside_queue_window":2,"invalid":2})
    self.assertEqual(bucket_date("2026-01-01"),"train")
    self.assertEqual(bucket_date("2026-09-01"),"calibration")
 def test_missing_other_machine_is_not_deletion_or_fake_model_fit(self):
    with tempfile.TemporaryDirectory() as d:
      r=audit(Path(d)/"other-machine")
      self.assertFalse(r["originalTrainingWorkspacePresent"])
      self.assertTrue(r["missingFileHereDoesNotProveOriginalDataDeleted"])
      self.assertFalse(r["actualPerHeadFittedRowsOrLabelValidityProved"])
      self.assertEqual(r["horizons"],{})
      self.assertFalse(r["customerReady"])
 def test_existing_empty_workspace_absent_parquet_cannot_invent_counts(self):
    with tempfile.TemporaryDirectory() as d:
      r=audit(Path(d))
      self.assertTrue(r["originalTrainingWorkspacePresent"])
      self.assertTrue(all(x["status"]=="NOT_PRESENT_ON_THIS_MACHINE"
        for x in r["horizons"].values()))
      self.assertFalse(r["rawSourceRowsOrLabelsRead"])
      self.assertFalse(r["sourceFromSameExact2026FitRunVerified"])
 def test_real_column_only_parquet_reconstruction_scans_frozen_splits(self):
    try:
      import pyarrow as pa
      import pyarrow.parquet as pq
    except ImportError:
      self.skipTest("pyarrow not installed: main job installs it")
    with tempfile.TemporaryDirectory() as d:
      root=Path(d)
      for name in ["wx2_2h.parquet","wx2_6h.parquet","wx_24h.parquet"]:
        p=root/"feat"/name;p.parent.mkdir(exist_ok=True)
        # The synthetic test includes a protected Oct label in the file.
        # Source scanner must read only flight_date and never expose labels.
        pq.write_table(pa.table({
            "flight_date":[dt.date(2025,10,1),dt.date(2026,8,31),
                           dt.date(2026,9,2),dt.date(2026,10,10)],
            "label":[0,1,0,1],
            "flight_num":["SECRET0001","SECRET0002","SECRET0003","SECRET0004"]
        }),p)
      result=audit(root)
      self.assertFalse(result["rawSourceRowsOrLabelsRead"])
      self.assertFalse(result["actualPerHeadFittedRowsOrLabelValidityProved"])
      self.assertEqual(len(result["horizons"]),3)
      for x in result["horizons"].values():
        self.assertEqual(x["status"],"LOCAL_PARQUET_DATE_COLUMN_REPRODUCED")
        self.assertEqual(x["datePartitionCounts"]["train"],2)
        self.assertEqual(x["datePartitionCounts"]["calibration"],1)
        self.assertEqual(x["datePartitionCounts"]["blind_october"],1)
        self.assertEqual(x["maximumFittableCandidateRowsWithOriginalCap"],2)
        self.assertEqual(len(x["sourceParquetSha256"]),64)
      self.assertNotIn("SECRET0001",str(result))

if __name__=="__main__":unittest.main()
